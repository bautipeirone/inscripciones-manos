import {
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  test,
  vi,
} from 'vitest';
import { convexTest, type TestConvex } from 'convex-test';
import resendTest from '@convex-dev/resend/test';
import rateLimiterTest from '@convex-dev/rate-limiter/test';
import workpoolTest from '@convex-dev/workpool/test';
import schema from '../convex/schema';
import { api } from '../convex/_generated/api';
import { participant } from './fixtures';

const modules = import.meta.glob('../convex/**/*.ts');
// Emails go through the Resend component's batching queue.
vi.setConfig({ testTimeout: 30_000 });
const date = Date.parse('2026-10-01T12:00:00-03:00');
const site = 'https://inscripciones.example.com';
const password = 'una-clave-segura';
const email = 'ana@example.com';
const invalid = { status: 'invalid' };

type SentEmail = { to: string[]; subject: string; text: string; html: string };
const sentEmails = (): SentEmail[] =>
  vi
    .mocked(fetch)
    .mock.calls.flatMap(([, options]) => JSON.parse(String(options?.body)));

beforeAll(async () => {
  // Convex Auth signs session tokens; tests use a throwaway key.
  const { privateKey } = await crypto.subtle.generateKey(
    {
      name: 'RSASSA-PKCS1-v1_5',
      modulusLength: 2048,
      publicExponent: new Uint8Array([1, 0, 1]),
      hash: 'SHA-256',
    },
    true,
    ['sign', 'verify'],
  );
  const key = new Uint8Array(
    await crypto.subtle.exportKey('pkcs8', privateKey),
  );
  process.env.JWT_PRIVATE_KEY = `-----BEGIN PRIVATE KEY-----\n${btoa(String.fromCharCode(...key))}\n-----END PRIVATE KEY-----`;
  process.env.CONVEX_SITE_URL = 'https://test.convex.site';
});

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(date);
  vi.stubEnv('SITE_URL', `${site}/`);
  vi.stubEnv('RESEND_API_KEY', 're_test');
  vi.stubEnv('EMAIL_FROM', 'Manos <inscripciones@example.com>');
  vi.stubEnv('EMAIL_TEST_MODE', 'false');
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => Response.json({ data: [{ id: crypto.randomUUID() }] })),
  );
});
afterEach(() => {
  vi.clearAllTimers();
  vi.useRealTimers();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

function setup() {
  const t = convexTest(schema, modules);
  resendTest.register(t);
  rateLimiterTest.register(t, 'resend/rateLimiter');
  workpoolTest.register(t, 'resend/emailWorkpool');
  workpoolTest.register(t, 'resend/callbackWorkpool');
  const auth = (params: Record<string, string>) =>
    t.action(api.auth.signIn, { provider: 'password', params });
  // Waits for the nth verification email to an address and returns its token.
  const link = async (to: string, index = 0) => {
    const messages = () =>
      sentEmails().filter(
        (m) => m.to[0] === to && m.text.includes('/account/verify?token='),
      );
    await vi.waitFor(() => expect(messages().length).toBe(index + 1), {
      timeout: 5_000,
    });
    const message = messages()[index];
    expect(message.html).toContain(`${site}/account/verify?token=`);
    return message.text.match(
      new RegExp(`${site}/account/verify\\?token=([A-Za-z0-9_-]{43})`),
    )![1];
  };
  const confirm = (token: string) =>
    t.action(api.verification.confirm, { token });
  return { t, auth, link, confirm };
}

async function signUp(
  t: TestConvex<typeof schema>,
  address = email,
  name = 'Ana Pérez',
) {
  await t.action(api.auth.signIn, {
    provider: 'password',
    params: { email: address, password, name, flow: 'signUp' },
  });
  const userId = await t.run(
    async (ctx) =>
      (await ctx.db
        .query('users')
        .withIndex('email', (q) => q.eq('email', address))
        .unique())!._id,
  );
  return t.withIdentity({ subject: `${userId}|session` });
}

describe('account email verification', () => {
  test('sign-up sends a single-use link that verifies the account address', async () => {
    const { t, link, confirm } = setup();
    const ana = await signUp(t);
    expect(await ana.query(api.participants.viewer, {})).toMatchObject({
      email,
      emailVerified: false,
      pendingEmail: null,
    });
    const token = await link(email);
    const [message] = sentEmails();
    expect(message.subject).toContain('Verificá tu email');
    expect(message.text).toContain('Hola, Ana Pérez.');
    expect(message.text).toContain('24 horas');
    // Only a hash of the token is stored.
    const rows = await t.run((ctx) =>
      ctx.db.query('emailVerifications').collect(),
    );
    expect(JSON.stringify(rows)).not.toContain(token);

    // The link works without a session, e.g. on another device.
    await expect(confirm(token)).resolves.toEqual({
      status: 'verified',
      email,
      change: false,
    });
    expect(await ana.query(api.participants.viewer, {})).toMatchObject({
      emailVerified: true,
    });
    await expect(confirm(token)).resolves.toEqual(invalid);
    await expect(ana.mutation(api.verification.resend, {})).rejects.toThrow(
      'Tu email ya está verificado',
    );
  });

  test('malformed and unknown links are rejected', async () => {
    const { t, confirm } = setup();
    await signUp(t);
    await expect(confirm('')).resolves.toEqual(invalid);
    await expect(confirm('abc')).resolves.toEqual(invalid);
    await expect(confirm('A'.repeat(43))).resolves.toEqual(invalid);
    await expect(confirm(`${'A'.repeat(42)}!`)).resolves.toEqual(invalid);
  });

  test('links expire and a new email replaces earlier links', async () => {
    const { t, link, confirm } = setup();
    const ana = await signUp(t);
    const expired = await link(email);
    vi.setSystemTime(Date.now() + 25 * 60 * 60_000);
    await expect(confirm(expired)).resolves.toEqual({ status: 'expired' });
    expect(await ana.query(api.participants.viewer, {})).toMatchObject({
      emailVerified: false,
    });

    await expect(ana.mutation(api.verification.resend, {})).resolves.toEqual({
      email,
    });
    const first = await link(email, 1);
    vi.setSystemTime(Date.now() + 2 * 60_000);
    await ana.mutation(api.verification.resend, {});
    const latest = await link(email, 2);
    await expect(confirm(expired)).resolves.toEqual(invalid);
    await expect(confirm(first)).resolves.toEqual(invalid);
    await expect(confirm(latest)).resolves.toMatchObject({
      status: 'verified',
    });
  });

  test('resending is limited per account and requires a session', async () => {
    const { t, link } = setup();
    const ana = await signUp(t);
    await link(email);
    await expect(t.mutation(api.verification.resend, {})).rejects.toThrow(
      'Ingresá a tu cuenta',
    );
    // The sign-up email counts towards the limits.
    await expect(ana.mutation(api.verification.resend, {})).rejects.toThrow(
      'Esperá 1 minuto',
    );
    for (let sent = 1; sent < 5; sent++) {
      vi.setSystemTime(Date.now() + 61_000);
      await ana.mutation(api.verification.resend, {});
      await link(email, sent);
    }
    vi.setSystemTime(Date.now() + 61_000);
    await expect(ana.mutation(api.verification.resend, {})).rejects.toThrow(
      /Esperá \d+ minutos/,
    );
    vi.setSystemTime(Date.now() + 60 * 60_000);
    await ana.mutation(api.verification.resend, {});
    await link(email, 5);
  });

  test('without email configuration, sign-up still works and sends nothing', async () => {
    vi.stubEnv('SITE_URL', '');
    const { t } = setup();
    const ana = await signUp(t);
    expect(await ana.query(api.participants.viewer, {})).toMatchObject({
      emailVerified: false,
    });
    await expect(ana.mutation(api.verification.resend, {})).rejects.toThrow(
      'no está disponible',
    );
    await vi.runAllTimersAsync();
    expect(fetch).not.toHaveBeenCalled();
    expect(
      await t.run((ctx) => ctx.db.query('emailVerifications').collect()),
    ).toEqual([]);
  });

  test('admins see whether the account address is verified', async () => {
    const { t, link, confirm } = setup();
    const adminId = await t.run(async (ctx) => {
      const userId = await ctx.db.insert('users', {
        email: 'admin@example.com',
      });
      await ctx.db.insert('admins', { userId });
      return userId;
    });
    const admin = t.withIdentity({ subject: `${adminId}|session` });
    const eventId = await admin.mutation(api.events.save, {
      event: {
        title: 'Jornada de octubre',
        description: 'Una jornada para compartir.',
        kind: 'monthly',
        date: '2026-10-24',
        startAt: Date.parse('2026-10-24T09:00:00-03:00'),
        endAt: Date.parse('2026-10-24T17:00:00-03:00'),
        instructions: 'Traer agua.',
        location: 'Plaza del encuentro',
        deadline: Date.parse('2026-10-23T23:59:00-03:00'),
        visible: true,
        accepting: true,
        capacity: 0,
        questions: [],
      },
    });
    const ana = await signUp(t);
    await ana.mutation(api.registrations.submit, {
      eventId,
      name: 'Ana Pérez',
      email: 'otro.contacto@example.com',
      phone: '341 555-1111',
      participant,
      answers: {},
      consent: true,
      website: '',
    });
    const account = async () =>
      (
        await admin.query(api.registrations.list, {
          eventId,
          paginationOpts: { numItems: 10, cursor: null },
        })
      ).page[0].account;
    expect(await account()).toMatchObject({
      accountEmail: email,
      emailVerified: false,
    });
    await confirm(await link(email));
    expect(await account()).toMatchObject({ emailVerified: true });
  });
});

describe('changing the account email', () => {
  const next = 'ana.nueva@example.com';

  test('the account switches only after the new address is verified', async () => {
    const { t, auth, link, confirm } = setup();
    const ana = await signUp(t);
    await confirm(await link(email));
    await signUp(t, 'bruno@example.com', 'Bruno Díaz');
    const change = (address: string, secret = password) =>
      ana.action(api.verification.requestEmailChange, {
        email: address,
        password: secret,
      });
    await expect(
      t.action(api.verification.requestEmailChange, {
        email: next,
        password,
      }),
    ).rejects.toThrow('Ingresá a tu cuenta');
    await expect(change(next, 'otra-clave-123')).rejects.toThrow(
      'La contraseña no es correcta',
    );
    await expect(change('no-es-un-email')).rejects.toThrow(
      'Ingresá un email válido',
    );
    await expect(change(' ANA@example.com ')).rejects.toThrow(
      'Ese ya es el email de tu cuenta',
    );
    await expect(change('bruno@example.com')).rejects.toThrow(
      'Ya hay una cuenta con ese email',
    );

    // The sign-up email used this minute's send.
    vi.setSystemTime(Date.now() + 61_000);
    await change(` ${next.toUpperCase()} `);
    const token = await link(next);
    expect(sentEmails().at(-1)!.subject).toContain('Confirmá tu nuevo email');
    expect(await ana.query(api.participants.viewer, {})).toMatchObject({
      email,
      emailVerified: true,
      pendingEmail: next,
    });
    // Until then, the account keeps signing in with its current address.
    await expect(
      auth({ flow: 'signIn', email, password }),
    ).resolves.toHaveProperty('tokens.token');
    await expect(
      auth({ flow: 'signIn', email: next, password }),
    ).rejects.toThrow();

    await expect(confirm(token)).resolves.toEqual({
      status: 'verified',
      email: next,
      change: true,
    });
    await expect(confirm(token)).resolves.toEqual(invalid);
    expect(await ana.query(api.participants.viewer, {})).toMatchObject({
      email: next,
      emailVerified: true,
      pendingEmail: null,
    });
    await expect(
      auth({ flow: 'signIn', email: next, password }),
    ).resolves.toHaveProperty('tokens.token');
    await expect(auth({ flow: 'signIn', email, password })).rejects.toThrow();
  });

  test('verifying a new address verifies the account and legacy contact emails are ignored', async () => {
    const { t, link, confirm } = setup();
    const ana = await signUp(t);
    // Profiles saved before the account email became the only one.
    const userId = await t.run(async (ctx) => {
      const user = await ctx.db
        .query('users')
        .withIndex('email', (q) => q.eq('email', email))
        .unique();
      await ctx.db.insert('profiles', {
        userId: user!._id,
        name: 'Ana Pérez',
        email: 'contacto@example.com',
        phone: '',
      });
      return user!._id;
    });
    expect(await ana.query(api.participants.viewer, {})).toMatchObject({
      email,
      emailVerified: false,
    });
    await link(email);
    vi.setSystemTime(Date.now() + 61_000);
    await ana.action(api.verification.requestEmailChange, {
      email: next,
      password,
    });
    await confirm(await link(next));
    expect(await ana.query(api.participants.viewer, {})).toMatchObject({
      email: next,
      emailVerified: true,
    });
    await ana.mutation(api.participants.saveProfile, {
      name: 'Ana Pérez',
      phone: '',
    });
    const profile = await t.run((ctx) =>
      ctx.db
        .query('profiles')
        .withIndex('by_user', (q) => q.eq('userId', userId))
        .unique(),
    );
    expect(profile).not.toHaveProperty('email');
  });

  test('cancelling, resending and a taken address leave the account unchanged', async () => {
    const { t, link, confirm } = setup();
    const ana = await signUp(t);
    await link(email);
    vi.setSystemTime(Date.now() + 61_000);
    await ana.action(api.verification.requestEmailChange, {
      email: next,
      password,
    });
    const cancelled = await link(next);
    await ana.mutation(api.verification.cancelEmailChange, {});
    expect(await ana.query(api.participants.viewer, {})).toMatchObject({
      pendingEmail: null,
    });
    await expect(confirm(cancelled)).resolves.toEqual(invalid);

    vi.setSystemTime(Date.now() + 61_000);
    await ana.action(api.verification.requestEmailChange, {
      email: next,
      password,
    });
    await link(next, 1);
    // A pending change is what «resend» sends again.
    vi.setSystemTime(Date.now() + 61_000);
    await expect(ana.mutation(api.verification.resend, {})).resolves.toEqual({
      email: next,
    });
    const token = await link(next, 2);
    // Someone else creates an account with that address in the meantime.
    await signUp(t, next, 'Otra persona');
    await expect(confirm(token)).resolves.toEqual({ status: 'taken' });
    expect(await ana.query(api.participants.viewer, {})).toMatchObject({
      email,
      emailVerified: false,
      pendingEmail: null,
    });
  });
});
