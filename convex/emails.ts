import { Resend, type EmailId, type EmailStatus } from '@convex-dev/resend';
import { ConvexError, v } from 'convex/values';
import { components, internal } from './_generated/api';
import {
  internalMutation,
  mutation,
  query,
  type MutationCtx,
  type QueryCtx,
} from './_generated/server';
import type { Doc, Id } from './_generated/dataModel';
import { requireAdmin } from './admin';
import { confirmationTemplate, receivedTemplate } from './emailTemplate';
import { registrationEmailFields } from './schema';
import { prepareRegistrationEmail } from '../src/registrationEmail';
import { eventEdition } from '../src/zones';

function findSettings(
  ctx: QueryCtx,
  edition: number,
  kind: Doc<'events'>['kind'],
) {
  return ctx.db
    .query('registrationEmailSettings')
    .withIndex('by_edition_kind', (q) =>
      q.eq('edition', edition).eq('kind', kind),
    )
    .unique();
}

export const listSettings = query({
  args: {},
  handler: async (ctx) => {
    await requireAdmin(ctx);
    const settings = await ctx.db.query('registrationEmailSettings').collect();
    return settings.map(({ edition, kind, payment, contacts }) => ({
      edition,
      kind,
      payment,
      contacts,
    }));
  },
});

export const saveSettings = mutation({
  args: { settings: v.object(registrationEmailFields) },
  handler: async (ctx, { settings }) => {
    await requireAdmin(ctx);
    let value;
    try {
      value = prepareRegistrationEmail(settings);
    } catch (error) {
      throw new ConvexError((error as Error).message);
    }
    const existing = await findSettings(ctx, value.edition, value.kind);
    if (existing) await ctx.db.replace(existing._id, value);
    else await ctx.db.insert('registrationEmailSettings', value);
  },
});

// Read configuration per invocation so fixing deployment variables also fixes retries.
export function resendClient() {
  return new Resend(components.resend, {
    testMode: process.env.EMAIL_TEST_MODE !== 'false',
  });
}

function findEmails(ctx: QueryCtx, registrationId: Id<'registrations'>) {
  return ctx.db
    .query('confirmationEmails')
    .withIndex('by_registration', (q) => q.eq('registrationId', registrationId))
    .collect();
}

// Inscriptions that wait for approval get a short notice; accepted ones get the
// form email with the activity, payment and contact details. Accepting a
// pending inscription later queues that form email (`approved`).
export async function queueConfirmation(
  ctx: MutationCtx,
  event: Doc<'events'>,
  registration: Doc<'registrations'>,
  approved = false,
) {
  const kind =
    registration.status === 'pending'
      ? ('received' as const)
      : ('confirmation' as const);
  if (
    kind === 'confirmation' &&
    (await findEmails(ctx, registration._id)).some(
      (email) => email.kind === 'confirmation',
    )
  )
    return;
  const settings =
    kind === 'confirmation'
      ? await findSettings(ctx, eventEdition(event), event.kind)
      : null;
  const id = await ctx.db.insert('confirmationEmails', {
    registrationId: registration._id,
    kind,
    to: registration.email,
    ...(kind === 'received'
      ? receivedTemplate(event, registration)
      : confirmationTemplate(
          event,
          registration,
          settings ?? undefined,
          approved,
        )),
    state: 'pending',
    attempts: 0,
  });
  // The durable intent and scheduler entry commit with the inscription. Provider
  // configuration and network failures occur in a separate transaction.
  await ctx.scheduler.runAfter(0, internal.emails.enqueue, { id });
}

export const enqueue = internalMutation({
  args: { id: v.id('confirmationEmails') },
  handler: async (ctx, { id }): Promise<void> => {
    const email = await ctx.db.get(id);
    if (!email || email.state !== 'pending' || email.componentEmailId) return;
    if (!(await ctx.db.get(email.registrationId))) return;
    const attempts = email.attempts + 1;
    try {
      const from = process.env.EMAIL_FROM?.trim();
      if (!from || !process.env.RESEND_API_KEY?.trim())
        throw new Error('Configurá EMAIL_FROM y RESEND_API_KEY en Convex.');
      const replyTo = process.env.EMAIL_REPLY_TO?.trim();
      const componentEmailId = await resendClient().sendEmail(ctx, {
        from,
        to: email.to,
        subject: email.subject,
        html: email.html,
        text: email.text,
        ...(replyTo ? { replyTo: [replyTo] } : {}),
        idempotencyKey: `registration-confirmation:${id}:${attempts}`,
      });
      await ctx.db.patch(id, {
        state: 'queued',
        attempts,
        componentEmailId,
        error: undefined,
      });
    } catch (error) {
      await ctx.db.patch(id, {
        state: 'failed',
        attempts,
        error:
          error instanceof Error
            ? error.message
            : 'No pudimos encolar el correo.',
      });
    }
  },
});

function safeToRetry(status: EmailStatus) {
  if (status.status !== 'failed' || status.complained || status.bounced)
    return false;
  // A provider failure webhook or an explicit API rejection confirms non-delivery.
  // Exhausted network retries can have an uncertain outcome: do not enqueue a
  // second email with a new provider key in that case.
  return (
    status.failed ||
    /^Resend API error: (400|401|403|404|422)\b/.test(status.errorMessage ?? '')
  );
}

// Emails of an inscription in the order they were queued. Legacy inscriptions
// were never queued and return an empty list.
export const status = query({
  args: { registrationId: v.id('registrations') },
  handler: async (ctx, { registrationId }) => {
    await requireAdmin(ctx);
    const emails = await findEmails(ctx, registrationId);
    return await Promise.all(emails.map((email) => emailStatus(ctx, email)));
  },
});

async function emailStatus(ctx: QueryCtx, email: Doc<'confirmationEmails'>) {
  const delivery = email.componentEmailId
    ? await resendClient().status(ctx, email.componentEmailId as EmailId)
    : null;
  return {
    id: email._id,
    kind: email.kind ?? null,
    subject: email.subject,
    state:
      delivery?.status ??
      (email.componentEmailId ? ('unknown' as const) : email.state),
    error: delivery?.errorMessage ?? email.error ?? null,
    attempts: email.attempts,
    canRetry: email.componentEmailId
      ? delivery !== null && safeToRetry(delivery)
      : email.state === 'failed',
    complained: delivery?.complained ?? false,
  };
}

export const retry = mutation({
  args: { id: v.id('confirmationEmails') },
  handler: async (ctx, { id }): Promise<void> => {
    await requireAdmin(ctx);
    const email = await ctx.db.get(id);
    if (!email || !(await ctx.db.get(email.registrationId)))
      throw new ConvexError('No encontramos el correo de la inscripción.');
    if (email.componentEmailId) {
      const delivery = await resendClient().status(
        ctx,
        email.componentEmailId as EmailId,
      );
      if (!delivery || !safeToRetry(delivery))
        throw new ConvexError(
          'No se puede reintentar este correo sin riesgo de duplicar el envío.',
        );
    } else if (email.state !== 'failed') {
      return; // Concurrent retry requests collapse to the already scheduled work.
    }
    await ctx.db.patch(email._id, {
      state: 'pending',
      componentEmailId: undefined,
      error: undefined,
    });
    await ctx.scheduler.runAfter(0, internal.emails.enqueue, { id: email._id });
  },
});

export async function removeConfirmation(
  ctx: MutationCtx,
  registrationId: Id<'registrations'>,
) {
  for (const email of await findEmails(ctx, registrationId)) {
    if (email.componentEmailId) {
      const delivery = await resendClient().status(
        ctx,
        email.componentEmailId as EmailId,
      );
      if (delivery?.status === 'waiting' || delivery?.status === 'queued')
        await resendClient().cancelEmail(
          ctx,
          email.componentEmailId as EmailId,
        );
    }
    await ctx.db.delete(email._id);
  }
}
