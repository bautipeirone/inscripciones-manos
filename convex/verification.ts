import { getAuthUserId, retrieveAccount } from '@convex-dev/auth/server';
import { ConvexError, v } from 'convex/values';
import {
  checkRateLimit,
  rateLimit,
  type RateLimitConfig,
} from 'convex-helpers/server/rateLimit';
import { internal } from './_generated/api';
import {
  action,
  internalAction,
  internalMutation,
  internalQuery,
  mutation,
  type MutationCtx,
  type QueryCtx,
} from './_generated/server';
import type { Doc, Id } from './_generated/dataModel';
import { resendClient } from './emails';
import { verificationTemplate } from './emailTemplate';
import {
  normalizeEmail,
  validateEmail,
  type VerificationResult,
} from '../src/domain';

// Verification is informative: it never blocks signing in, inscriptions or
// profile changes, because anyone can sign up for an activity without an
// account. It proves the account address to the team, and it is required
// before an account switches to a new address.

export const VERIFICATION_HOURS = 24;
const MINUTE = 60_000;
// One email a minute and five an hour per account, sign-up included.
const sendLimits: [string, RateLimitConfig][] = [
  [
    'verificationEmailMinute',
    { kind: 'token bucket', rate: 1, period: MINUTE },
  ],
  [
    'verificationEmailHour',
    { kind: 'token bucket', rate: 5, period: 60 * MINUTE },
  ],
];

export const emailConfigured = () =>
  !!(
    process.env.SITE_URL?.trim() &&
    process.env.EMAIL_FROM?.trim() &&
    process.env.RESEND_API_KEY?.trim()
  );

const isVerified = (user: Doc<'users'>) =>
  user.emailVerificationTime !== undefined;

const pendingFor = (ctx: QueryCtx, userId: Id<'users'>) =>
  ctx.db
    .query('emailVerifications')
    .withIndex('by_user', (q) => q.eq('userId', userId))
    .collect();

const passwordAccount = (ctx: QueryCtx, userId: Id<'users'>) =>
  ctx.db
    .query('authAccounts')
    .withIndex('userIdAndProvider', (q) =>
      q.eq('userId', userId).eq('provider', 'password'),
    )
    .unique();

async function takenByOther(ctx: QueryCtx, email: string, userId: Id<'users'>) {
  const account = await ctx.db
    .query('authAccounts')
    .withIndex('providerAndAccountId', (q) =>
      q.eq('provider', 'password').eq('providerAccountId', email),
    )
    .unique();
  return !!account && account.userId !== userId;
}

// What the account page shows. A pending change stays listed after its link
// expires, so the participant can ask for a new one.
export async function verificationStatus(ctx: QueryCtx, user: Doc<'users'>) {
  const change = (await pendingFor(ctx, user._id)).find(
    (row) => row.kind === 'change',
  );
  return {
    emailVerified: isVerified(user),
    pendingEmail: change?.email ?? null,
  };
}

const waitLabel = (ms: number) => {
  const minutes = Math.max(1, Math.ceil(ms / MINUTE));
  return minutes === 1 ? '1 minuto' : `${minutes} minutos`;
};

// Consumes a send from every limit, or none when one of them is exhausted.
async function claimSend(ctx: MutationCtx, userId: Id<'users'>) {
  for (const [name, config] of sendLimits) {
    const { ok, retryAt } = await checkRateLimit(ctx, {
      name,
      key: userId,
      config,
    });
    if (!ok) return Math.max(1, (retryAt ?? 0) - Date.now());
  }
  for (const [name, config] of sendLimits)
    await rateLimit(ctx, { name, key: userId, config });
  return 0;
}

async function claimSendOrThrow(ctx: MutationCtx, userId: Id<'users'>) {
  const wait = await claimSend(ctx, userId);
  if (wait)
    throw new ConvexError(
      `Ya te enviamos un correo hace poco. Esperá ${waitLabel(wait)} para pedir otro.`,
    );
}

// Replaces earlier links of the same kind, so only the latest email works.
// The token is created in an action, outside the deterministic mutation.
async function startVerification(
  ctx: MutationCtx,
  userId: Id<'users'>,
  email: string,
  kind: Doc<'emailVerifications'>['kind'],
) {
  for (const row of await pendingFor(ctx, userId))
    if (row.kind === kind) await ctx.db.delete(row._id);
  const id = await ctx.db.insert('emailVerifications', {
    userId,
    email,
    kind,
  });
  await ctx.scheduler.runAfter(0, internal.verification.send, { id });
}

async function sha256(value: string) {
  const digest = await crypto.subtle.digest(
    'SHA-256',
    new TextEncoder().encode(value),
  );
  return Array.from(new Uint8Array(digest), (byte) =>
    byte.toString(16).padStart(2, '0'),
  ).join('');
}

// Called by the sign-up flow once the account exists.
export const afterSignUp = internalMutation({
  args: { email: v.string() },
  handler: async (ctx, { email }) => {
    if (!emailConfigured()) return;
    const account = await ctx.db
      .query('authAccounts')
      .withIndex('providerAndAccountId', (q) =>
        q.eq('provider', 'password').eq('providerAccountId', email),
      )
      .unique();
    const user = account && (await ctx.db.get(account.userId));
    if (!user || isVerified(user) || user.email !== email) return;
    if (await claimSend(ctx, user._id)) return;
    await startVerification(ctx, user._id, email, 'verify');
  },
});

export const send = internalAction({
  args: { id: v.id('emailVerifications') },
  handler: async (ctx, { id }): Promise<void> => {
    const bytes = crypto.getRandomValues(new Uint8Array(32));
    const token = btoa(String.fromCharCode(...bytes))
      .replace(/\+/g, '-')
      .replace(/\//g, '_')
      .replace(/=+$/, '');
    await ctx.runMutation(internal.verification.store, {
      id,
      token,
      tokenHash: await sha256(token),
    });
  },
});

// Stores only the token hash; the token itself travels in the email.
export const store = internalMutation({
  args: {
    id: v.id('emailVerifications'),
    token: v.string(),
    tokenHash: v.string(),
  },
  handler: async (ctx, { id, token, tokenHash }) => {
    const row = await ctx.db.get(id);
    if (!row || row.tokenHash) return;
    const user = await ctx.db.get(row.userId);
    if (
      !user ||
      (row.kind === 'verify' && (user.email !== row.email || isVerified(user)))
    ) {
      await ctx.db.delete(id);
      return;
    }
    const site = process.env.SITE_URL?.trim().replace(/\/+$/, '');
    const from = process.env.EMAIL_FROM?.trim();
    if (!site || !from)
      throw new Error('Configurá SITE_URL y EMAIL_FROM en Convex.');
    await ctx.db.patch(id, {
      tokenHash,
      expiresAt: Date.now() + VERIFICATION_HOURS * 60 * MINUTE,
    });
    const profile = await ctx.db
      .query('profiles')
      .withIndex('by_user', (q) => q.eq('userId', user._id))
      .unique();
    const replyTo = process.env.EMAIL_REPLY_TO?.trim();
    await resendClient().sendEmail(ctx, {
      from,
      to: row.email,
      ...verificationTemplate({
        name: profile?.name ?? user.name ?? '',
        link: `${site}/account/verify?token=${token}`,
        change: row.kind === 'change',
        hours: VERIFICATION_HOURS,
      }),
      ...(replyTo ? { replyTo: [replyTo] } : {}),
    });
  },
});

// Sends a new link for the pending address change, or else for the account
// address while it is unverified.
export const resend = mutation({
  args: {},
  handler: async (ctx): Promise<{ email: string }> => {
    const userId = await getAuthUserId(ctx);
    const user = userId && (await ctx.db.get(userId));
    if (!user) throw new ConvexError('Ingresá a tu cuenta.');
    if (!emailConfigured())
      throw new ConvexError(
        'El envío de correos no está disponible en este momento.',
      );
    const change = (await pendingFor(ctx, user._id)).find(
      (row) => row.kind === 'change',
    );
    const target = change
      ? { email: change.email, kind: 'change' as const }
      : !isVerified(user) && user.email
        ? { email: user.email, kind: 'verify' as const }
        : null;
    if (!target) throw new ConvexError('Tu email ya está verificado.');
    await claimSendOrThrow(ctx, user._id);
    await startVerification(ctx, user._id, target.email, target.kind);
    return { email: target.email };
  },
});

export const accountEmail = internalQuery({
  args: { userId: v.id('users') },
  handler: async (ctx, { userId }) =>
    (await passwordAccount(ctx, userId))?.providerAccountId ?? null,
});

// The account keeps its current address until the new one is verified.
export const requestEmailChange = action({
  args: { email: v.string(), password: v.string() },
  handler: async (ctx, args): Promise<void> => {
    const userId = await getAuthUserId(ctx);
    if (!userId) throw new ConvexError('Ingresá a tu cuenta.');
    const email = normalizeEmail(args.email);
    try {
      validateEmail(email);
    } catch (error) {
      throw new ConvexError((error as Error).message);
    }
    if (!emailConfigured())
      throw new ConvexError(
        'El cambio de email no está disponible en este momento.',
      );
    const current = await ctx.runQuery(internal.verification.accountEmail, {
      userId,
    });
    if (!current) throw new ConvexError('Ingresá a tu cuenta.');
    if (current === email)
      throw new ConvexError('Ese ya es el email de tu cuenta.');
    // Someone using an unattended session cannot move the account elsewhere.
    let owner: Id<'users'> | undefined;
    try {
      owner = (
        await retrieveAccount(ctx, {
          provider: 'password',
          account: { id: current, secret: args.password },
        })
      ).user._id;
    } catch (error) {
      throw new ConvexError(
        error instanceof Error && error.message === 'TooManyFailedAttempts'
          ? 'Hiciste demasiados intentos. Probá de nuevo más tarde.'
          : 'La contraseña no es correcta.',
      );
    }
    if (owner !== userId) throw new ConvexError('Ingresá a tu cuenta.');
    await ctx.runMutation(internal.verification.startChange, {
      userId,
      email,
    });
  },
});

export const startChange = internalMutation({
  args: { userId: v.id('users'), email: v.string() },
  handler: async (ctx, { userId, email }) => {
    if (await takenByOther(ctx, email, userId))
      throw new ConvexError('Ya hay una cuenta con ese email.');
    await claimSendOrThrow(ctx, userId);
    await startVerification(ctx, userId, email, 'change');
  },
});

export const cancelEmailChange = mutation({
  args: {},
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) throw new ConvexError('Ingresá a tu cuenta.');
    for (const row of await pendingFor(ctx, userId))
      if (row.kind === 'change') await ctx.db.delete(row._id);
  },
});

// Links work without a session, so they can be opened on another device.
export const confirm = action({
  args: { token: v.string() },
  handler: async (ctx, { token }): Promise<VerificationResult> => {
    if (!/^[A-Za-z0-9_-]{43}$/.test(token)) return { status: 'invalid' };
    return await ctx.runMutation(internal.verification.redeem, {
      tokenHash: await sha256(token),
    });
  },
});

export const redeem = internalMutation({
  args: { tokenHash: v.string() },
  handler: async (ctx, { tokenHash }): Promise<VerificationResult> => {
    const row = await ctx.db
      .query('emailVerifications')
      .withIndex('by_token', (q) => q.eq('tokenHash', tokenHash))
      .unique();
    if (!row?.expiresAt) return { status: 'invalid' };
    // Expired rows stay until a new email replaces them, so a pending change
    // remains visible.
    if (row.expiresAt <= Date.now()) return { status: 'expired' };
    const user = await ctx.db.get(row.userId);
    const account = user && (await passwordAccount(ctx, user._id));
    if (
      !user ||
      !account ||
      (row.kind === 'verify' && user.email !== row.email)
    ) {
      await ctx.db.delete(row._id);
      return { status: 'invalid' };
    }
    const change = row.kind === 'change';
    if (change && (await takenByOther(ctx, row.email, user._id))) {
      await ctx.db.delete(row._id);
      return { status: 'taken' };
    }
    await ctx.db.patch(account._id, {
      providerAccountId: row.email,
      emailVerified: row.email,
    });
    await ctx.db.patch(user._id, {
      email: row.email,
      emailVerificationTime: Date.now(),
    });
    if (change) {
      // A contact email that mirrored the old login follows it.
      const profile = await ctx.db
        .query('profiles')
        .withIndex('by_user', (q) => q.eq('userId', user._id))
        .unique();
      if (profile && profile.email === user.email)
        await ctx.db.patch(profile._id, { email: row.email });
      // Recovery codes were issued for the previous address.
      for (const code of await ctx.db
        .query('authVerificationCodes')
        .withIndex('accountId', (q) => q.eq('accountId', account._id))
        .collect())
        await ctx.db.delete(code._id);
    }
    for (const pending of await pendingFor(ctx, user._id))
      if (change || pending.kind === 'verify') await ctx.db.delete(pending._id);
    return { status: 'verified', email: row.email, change };
  },
});
