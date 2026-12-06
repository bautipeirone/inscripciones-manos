import { Email } from '@convex-dev/auth/providers/Email';
import { Password } from '@convex-dev/auth/providers/Password';
import { convexAuth, type SignInAction } from '@convex-dev/auth/server';
import type { FunctionArgs, FunctionReturnType } from 'convex/server';
import { ConvexError, v } from 'convex/values';
import { rateLimit } from 'convex-helpers/server/rateLimit';
import { internal } from './_generated/api';
import {
  action,
  internalAction,
  internalMutation,
  type ActionCtx,
} from './_generated/server';
import { resendClient } from './emails';
import { emailConfigured } from './verification';
import {
  normalizeEmail,
  validateEmail,
  validatePassword,
  validateProfile,
} from '../src/domain';

const resetMinutes = 15;
const passwordResetEmail = Email({
  id: 'password-reset-email',
  maxAge: resetMinutes * 60,
  async generateVerificationToken() {
    // Use rejection sampling to generate a uniformly distributed eight-digit code.
    const random = new Uint32Array(1);
    do {
      crypto.getRandomValues(random);
    } while (random[0] >= 4_200_000_000);
    return String(random[0] % 100_000_000).padStart(8, '0');
  },
  // Convex Auth passes the action context as the second argument.
  async sendVerificationRequest({ identifier, token }, ctx?: ActionCtx) {
    const from = process.env.EMAIL_FROM?.trim();
    if (!ctx || !from)
      throw new Error('Password recovery email is not configured.');
    const replyTo = process.env.EMAIL_REPLY_TO?.trim();
    await resendClient().sendEmail(ctx, {
      from,
      to: identifier,
      subject: 'Recuperá tu contraseña | Proyecto Manos a la Obra',
      text: [
        `Tu código para cambiar la contraseña es ${token}.`,
        `Ingresalo en la Plataforma de Inscripciones dentro de los próximos ${resetMinutes} minutos. El código se puede usar una sola vez.`,
        'Si no pediste cambiar tu contraseña, podés ignorar este correo.',
      ].join('\n\n'),
      ...(replyTo ? { replyTo: [replyTo] } : {}),
    });
  },
});

const {
  auth,
  signIn: convexSignIn,
  signOut,
  store,
  isAuthenticated,
} = convexAuth({
  providers: [
    Password({
      reset: passwordResetEmail,
      profile(params): Record<string, string> & { email: string } {
        if (typeof params.email !== 'string')
          throw new ConvexError('Ingresá tu email.');
        const email = normalizeEmail(params.email);
        if (params.flow !== 'signUp') return { email };
        // Public sign-up creates participant accounts only. Admin access is
        // granted separately, through the internal provisioning action.
        const name = typeof params.name === 'string' ? params.name.trim() : '';
        try {
          validateProfile({ name, email, phone: '' });
        } catch (e) {
          throw new ConvexError((e as Error).message);
        }
        return { email, name };
      },
      validatePasswordRequirements(password) {
        try {
          validatePassword(password);
        } catch (e) {
          throw new ConvexError((e as Error).message);
        }
      },
    }),
  ],
  session: { totalDurationMs: 7 * 24 * 60 * 60 * 1000 },
});
export { auth, signOut, store, isAuthenticated };

type SignInResult = FunctionReturnType<SignInAction>;
// Convex registers the original handler on the action object. Keep this
// delegation in one place so both flows use the same auth configuration.
const runConvexSignIn = (
  convexSignIn as typeof convexSignIn & {
    _handler: (
      ctx: ActionCtx,
      args: FunctionArgs<SignInAction>,
    ) => Promise<SignInResult>;
  }
)._handler;
const invalidResetCode =
  'El código no es válido o venció. Revisalo o pedí uno nuevo.';

// Keep the native auth endpoint contract while handling reset requests
// asynchronously so the response is independent of the account lookup.
export const signIn = action({
  args: {
    provider: v.optional(v.string()),
    params: v.optional(v.any()),
    verifier: v.optional(v.string()),
    refreshToken: v.optional(v.string()),
    calledBy: v.optional(v.string()),
  },
  handler: async (ctx, args): Promise<SignInResult> => {
    const flow = args.params?.flow;
    if (args.provider === 'password' && flow === 'signUp') {
      const result = await runConvexSignIn(ctx, args);
      // Only reached when the account was created. Sending never blocks it.
      await ctx.runMutation(internal.verification.afterSignUp, {
        email: normalizeEmail(String(args.params.email)),
      });
      return result;
    }
    if (
      args.provider !== 'password' ||
      (flow !== 'reset' && flow !== 'reset-verification')
    )
      return await runConvexSignIn(ctx, args);

    const email =
      typeof args.params.email === 'string'
        ? normalizeEmail(args.params.email)
        : '';
    try {
      validateEmail(email);
    } catch (error) {
      throw new ConvexError((error as Error).message);
    }
    if (flow === 'reset') {
      if (!emailConfigured())
        throw new ConvexError(
          'La recuperación por correo no está disponible en este momento.',
        );
      await ctx.scheduler.runAfter(0, internal.auth.sendResetCode, { email });
      return { started: true };
    }

    const { code, newPassword } = args.params;
    if (typeof code !== 'string' || !/^[0-9]{8}$/.test(code))
      throw new ConvexError(invalidResetCode);
    if (typeof newPassword !== 'string')
      throw new ConvexError('Ingresá tu nueva contraseña.');
    try {
      validatePassword(newPassword);
    } catch (error) {
      throw new ConvexError((error as Error).message);
    }
    try {
      return await runConvexSignIn(ctx, {
        provider: 'password',
        params: { flow, email, code, newPassword },
      });
    } catch {
      throw new ConvexError(invalidResetCode);
    }
  },
});

export const sendResetCode = internalAction({
  args: { email: v.string() },
  handler: async (ctx, { email }): Promise<void> => {
    if (await ctx.runMutation(internal.auth.claimResetRequest, { email })) {
      await runConvexSignIn(ctx, {
        provider: 'password',
        params: { flow: 'reset', email },
      });
    }
  },
});

export const claimResetRequest = internalMutation({
  args: { email: v.string() },
  handler: async (ctx, { email }) => {
    const account = await ctx.db
      .query('authAccounts')
      .withIndex('providerAndAccountId', (q) =>
        q.eq('provider', 'password').eq('providerAccountId', email),
      )
      .unique();
    if (!account) return false;
    const { ok } = await rateLimit(ctx, {
      name: 'passwordResetEmail',
      key: account._id,
      config: { kind: 'token bucket', rate: 1, period: 60_000 },
    });
    return ok;
  },
});
