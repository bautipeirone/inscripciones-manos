import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { convexTest } from 'convex-test';
import schema from '../convex/schema';
import { api } from '../convex/_generated/api';
import type { Id } from '../convex/_generated/dataModel';
import {
  formatDayMonthYear,
  maskDayMonthYear,
  missingProfileFields,
  parseDayMonthYear,
  normalizeParticipant,
  validateParticipant,
  type EventInput,
} from '../src/domain';
import { participant } from './fixtures';
const modules = import.meta.glob('../convex/**/*.ts');
// October 2026 belongs to the edition of Manos a la Obra 2027.
const now = Date.parse('2026-10-01T12:00:00-03:00');
const event: EventInput = {
  title: 'Visita de octubre',
  description: 'Una jornada para compartir.',
  kind: 'monthly',
  date: '2026-10-24',
  startAt: Date.parse('2026-10-24T09:00:00-03:00'),
  endAt: Date.parse('2026-10-24T17:00:00-03:00'),
  instructions: 'Traer agua.',
  location: 'Plaza central',
  deadline: Date.parse('2026-10-23T23:59:00-03:00'),
  visible: true,
  accepting: true,
  capacity: 0,
  questions: [],
};
const contact = {
  name: 'Ana Pérez',
  email: 'ana@example.com',
  phone: '341 555-1111',
};
const submission = {
  ...contact,
  participant,
  answers: {},
  consent: true,
  website: '',
};
async function setup() {
  const t = convexTest(schema, modules);
  const ids = await t.run(async (ctx) => {
    const adminId = await ctx.db.insert('users', { email: 'admin@x.com' });
    await ctx.db.insert('admins', { userId: adminId });
    const anaId = await ctx.db.insert('users', {
      email: 'ana@example.com',
      name: 'Ana Pérez',
    });
    return { adminId, anaId };
  });
  const as = (id: Id<'users'>) => t.withIdentity({ subject: `${id}|session` });
  const admin = as(ids.adminId);
  const eventId = await admin.mutation(api.events.save, { event });
  const list = async () =>
    (
      await admin.query(api.registrations.list, {
        eventId,
        paginationOpts: { numItems: 10, cursor: null },
      })
    ).page;
  return { t, ...ids, admin, ana: as(ids.anaId), eventId, list };
}
beforeEach(() => {
  vi.spyOn(Date, 'now').mockReturnValue(now);
});
afterEach(() => {
  vi.restoreAllMocks();
});

describe('participant record rules', () => {
  test('normalizes the DNI and optional details', () => {
    expect(
      normalizeParticipant({
        ...participant,
        dni: ' 30.123.456 ',
        dietaryRestriction: '  ',
        career: ' Arquitectura ',
        previousParticipation: { edition: 2026, zone: ' Tío Rolo ' },
      }),
    ).toEqual({
      ...participant,
      dni: '30123456',
      career: 'Arquitectura',
      previousParticipation: { edition: 2026, zone: 'Tío Rolo' },
    });
  });
  test.each([
    [{ dni: '123' }, 'DNI'],
    [{ dni: '30-123-456x' }, 'DNI'],
    [{ birthDate: '2026-10-01' }, 'fecha de nacimiento'],
    [{ birthDate: '2002-02-30' }, 'fecha de nacimiento'],
    [{ birthDate: '1899-12-31' }, 'fecha de nacimiento'],
    [
      {
        emergencyContact: { name: 'Silvina', relationship: '', phone: '341' },
      },
      'vínculo',
    ],
    [{ dietaryRestriction: 'x'.repeat(201) }, 'restricción alimentaria'],
    [{ previousParticipation: { edition: 2027, zone: 'Tablada' } }, 'edición'],
  ])('rejects %o', (change, message) => {
    expect(() =>
      validateParticipant(
        normalizeParticipant({ ...participant, ...change }),
        2027,
        now,
      ),
    ).toThrow(message);
  });
  test('lists the details an inscription still needs', () => {
    expect(missingProfileFields({ ...contact, phone: '' })).toEqual([
      'phone',
      'dni',
      'birthDate',
      'emergencyContact',
    ]);
    expect(missingProfileFields({ ...contact, ...participant })).toEqual([]);
  });
});

describe('birth dates as dd/mm/aaaa', () => {
  test('are read, shown and masked while typing', () => {
    expect(parseDayMonthYear(' 06/07/2002 ')).toBe('2002-07-06');
    expect(parseDayMonthYear('6/7/2002')).toBe('2002-07-06');
    // Anything else reaches validation unchanged.
    expect(parseDayMonthYear('2002-07-06')).toBe('2002-07-06');
    expect(parseDayMonthYear('06-07-2002')).toBe('06-07-2002');
    expect(formatDayMonthYear('2002-07-06')).toBe('06/07/2002');
    expect(maskDayMonthYear('0607')).toBe('06/07');
    expect(maskDayMonthYear('06072002')).toBe('06/07/2002');
    expect(maskDayMonthYear('06/07/20021')).toBe('06/07/2002');
  });
  test('impossible dates are rejected after parsing', () => {
    expect(() =>
      validateParticipant(
        { ...participant, birthDate: parseDayMonthYear('31/02/2002') },
        2027,
        now,
      ),
    ).toThrow('fecha de nacimiento');
  });
});

describe('participant record in the account', () => {
  test('is saved normalized and validated, and empty details are cleared', async () => {
    const { ana } = await setup();
    const record = {
      ...contact,
      dni: '30.123.456',
      birthDate: '2002-07-06',
      emergencyContact: participant.emergencyContact,
      dietaryRestriction: 'Celiaquía',
      academicStatus: 'studying' as const,
      career: ' LCC ',
      institution: 'FCEIA',
      referralSource: 'Pareja',
    };
    await ana.mutation(api.participants.saveProfile, record);
    expect(await ana.query(api.participants.viewer, {})).toMatchObject({
      ...record,
      dni: '30123456',
      career: 'LCC',
    });
    await expect(
      ana.mutation(api.participants.saveProfile, { ...record, dni: '12' }),
    ).rejects.toThrow('DNI');
    await ana.mutation(api.participants.saveProfile, {
      ...contact,
      dni: '',
      career: '',
      emergencyContact: { name: '', relationship: '', phone: '' },
    });
    const viewer = await ana.query(api.participants.viewer, {});
    for (const key of [
      'dni',
      'birthDate',
      'emergencyContact',
      'dietaryRestriction',
      'academicStatus',
      'career',
      'institution',
      'referralSource',
    ] as const)
      expect(viewer?.[key]).toBeUndefined();
  });
  test('profiles saved before the academic status keep whether someone graduated', async () => {
    const { t, ana, anaId } = await setup();
    await t.run((ctx) =>
      ctx.db.insert('profiles', {
        userId: anaId,
        ...contact,
        career: 'Medicina',
        graduated: true,
      }),
    );
    expect(await ana.query(api.participants.viewer, {})).toMatchObject({
      career: 'Medicina',
      academicStatus: 'graduated',
    });
    expect(await ana.query(api.participants.viewer, {})).not.toHaveProperty(
      'graduated',
    );
  });
});

describe('participant record in inscriptions', () => {
  test('every new inscription requires a phone and a complete record', async () => {
    const { t, eventId, list } = await setup();
    const { participant: _, ...withoutRecord } = submission;
    await expect(
      t.mutation(api.registrations.submit, { eventId, ...withoutRecord }),
    ).rejects.toThrow('El formulario cambió');
    // Forms opened before the record still send «saveProfile».
    await expect(
      t.mutation(api.registrations.submit, {
        eventId,
        ...withoutRecord,
        saveProfile: false,
      }),
    ).rejects.toThrow('El formulario cambió');
    await expect(
      t.mutation(api.registrations.submit, {
        eventId,
        ...submission,
        phone: ' ',
      }),
    ).rejects.toThrow('teléfono');
    const { emergencyContact: __, ...withoutContact } = participant;
    await expect(
      t.mutation(api.registrations.submit, {
        eventId,
        ...submission,
        participant: withoutContact as typeof participant,
      }),
    ).rejects.toThrow();
    expect(await list()).toEqual([]);
  });
  test('inscriptions without an account keep the normalized record they sent', async () => {
    const { t, eventId, list } = await setup();
    await t.mutation(api.registrations.submit, {
      eventId,
      ...submission,
      participant: {
        ...participant,
        dni: '30.123.456',
        dietaryRestriction: ' Vegetariana ',
        previousParticipation: { edition: 2026, zone: 'Tío Rolo' },
      },
    });
    const [row] = await list();
    expect(row.account).toBeNull();
    expect(row.participant).toEqual({
      ...participant,
      dietaryRestriction: 'Vegetariana',
      previousParticipation: { edition: 2026, zone: 'Tío Rolo' },
    });
  });
  test('signed-in inscriptions update the account record without changing earlier inscriptions', async () => {
    const { t, ana, anaId, admin, eventId, list } = await setup();
    await t.run((ctx) =>
      ctx.db.insert('profiles', {
        userId: anaId,
        ...contact,
        career: 'Medicina',
        graduated: false,
        referralSource: 'Familia',
      }),
    );
    await ana.mutation(api.registrations.submit, {
      eventId,
      ...submission,
      participant: { ...participant, academicStatus: 'graduated' },
    });
    // The form sends the whole record, so details left out are cleared.
    const viewer = await ana.query(api.participants.viewer, {});
    expect(viewer).toMatchObject({
      ...contact,
      dni: participant.dni,
      birthDate: participant.birthDate,
      emergencyContact: participant.emergencyContact,
      academicStatus: 'graduated',
    });
    expect(viewer?.career).toBeUndefined();
    expect(viewer?.referralSource).toBeUndefined();
    const { previousParticipation: _, ...record } = participant;
    await ana.mutation(api.participants.saveProfile, {
      ...contact,
      ...record,
      emergencyContact: {
        name: 'Otra persona',
        relationship: 'Hermana',
        phone: '341 555-2222',
      },
    });
    const [row] = await list();
    expect(row.participant?.emergencyContact).toEqual(
      participant.emergencyContact,
    );
    expect(row.account?.emergencyContact?.name).toBe('Otra persona');
    // A retry keeps the inscription but refreshes the account record.
    await ana.mutation(api.registrations.submit, {
      eventId,
      ...submission,
      participant: { ...participant, dietaryRestriction: 'Celiaquía' },
    });
    expect(await list()).toHaveLength(1);
    expect(
      (await ana.query(api.participants.viewer, {}))?.dietaryRestriction,
    ).toBe('Celiaquía');
    expect(
      (
        await admin.query(api.registrations.list, {
          eventId,
          paginationOpts: { numItems: 10, cursor: null },
        })
      ).page[0].participant?.dietaryRestriction,
    ).toBeUndefined();
  });
  test('a reported earlier edition joins the account history once', async () => {
    const { ana, admin, eventId } = await setup();
    const reported = {
      ...participant,
      previousParticipation: { edition: 2026, zone: 'Tío Rolo' },
    };
    await ana.mutation(api.registrations.submit, {
      eventId,
      ...submission,
      participant: reported,
    });
    const second = await admin.mutation(api.events.save, {
      event: { ...event, title: 'Otra visita' },
    });
    await ana.mutation(api.registrations.submit, {
      eventId: second,
      ...submission,
      participant: {
        ...participant,
        previousParticipation: { edition: 2026, zone: 'Otro barrio' },
      },
    });
    const history = (await ana.query(api.zones.mine, {}))!.history;
    expect(history.filter((h) => h.source === 'declared')).toMatchObject([
      { edition: 2026, zone: 'Tío Rolo' },
    ]);
  });
  test('inscriptions made before the record are still listed', async () => {
    const { t, eventId, list } = await setup();
    await t.run((ctx) =>
      ctx.db.insert('registrations', {
        eventId,
        ...contact,
        answers: {},
        consent: true,
      }),
    );
    const [row] = await list();
    expect(row.participant).toBeUndefined();
    expect(row.name).toBe(contact.name);
  });
});
