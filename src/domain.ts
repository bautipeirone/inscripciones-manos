import type { Attachment } from './attachments';
import { eventEdition, validatePastEdition, type ZoneOverview } from './zones';
export type Question = {
  id: string;
  label: string;
  type: 'text' | 'textarea' | 'select';
  required: boolean;
  options: string[];
};
export type EventInput = {
  title: string;
  description: string;
  kind: 'monthly' | 'main';
  date: string;
  // Optional for compatibility with activities created before schedules existed.
  startAt?: number;
  endAt?: number;
  instructions?: string;
  location: string;
  deadline: number;
  visible: boolean;
  accepting: boolean;
  requireApproval?: boolean;
  capacity: number;
  questions: Question[];
};
export type Event = EventInput & { _id: string; registrationCount: number };
export type RegistrationInput = {
  eventId: string;
  name: string;
  email: string;
  phone: string;
  // Optional only in the API, so forms opened before it existed get a clear
  // error. Every new inscription requires it.
  participant?: ParticipantSnapshot;
  answers: Record<string, string>;
  consent: boolean;
  website: string;
};
export type Registration = RegistrationInput & {
  _id: string;
  _creationTime: number;
  status?: 'pending' | 'accepted';
  attachments?: Attachment[];
  // Present when a signed-in participant submitted the inscription.
  userId?: string;
  // Other inscriptions from the same account or email, for admins only.
  otherRegistrations: number;
  account?: AccountSummary | null;
};
export type RegistrationResult = {
  received: boolean;
  approvalRequired: boolean;
};
export const registrationStatusLabels = {
  pending: 'Pendiente',
  accepted: 'Aceptada',
};
export type Profile = { name: string; email: string; phone: string };
export type EmergencyContact = {
  name: string;
  relationship: string;
  phone: string;
};
export type AcademicStatus = 'studying' | 'graduated' | 'none';
export const academicStatusLabels: Record<AcademicStatus, string> = {
  studying: 'Estudiante',
  graduated: 'Recibido/a',
  none: 'No estudio',
};
export const referralOptions = [
  'Amigos o amigas',
  'Pareja',
  'Familia',
  'Redes sociales',
  'Facultad o escuela',
];
// The participant's record ("ficha"): asked once, kept in the account and
// copied into every inscription.
export type ParticipantDetails = {
  dni: string;
  // YYYY-MM-DD.
  birthDate: string;
  emergencyContact: EmergencyContact;
  dietaryRestriction?: string;
  academicStatus?: AcademicStatus;
  career?: string;
  institution?: string;
  referralSource?: string;
};
// An edition before this one, as reported in the form, or 'none'.
export type PreviousParticipation = 'none' | { edition: number; zone: string };
// What an inscription keeps: the record as it was when it was submitted.
export type ParticipantSnapshot = ParticipantDetails & {
  previousParticipation?: PreviousParticipation;
};
// Saved in the account. Every detail is optional until the first inscription.
export type ProfileDetails = Profile & Partial<ParticipantDetails>;
// Required to submit an inscription.
export type ProfileField =
  'name' | 'phone' | 'dni' | 'birthDate' | 'emergencyContact';
export function missingProfileFields(profile: ProfileDetails): ProfileField[] {
  const missing: ProfileField[] = [];
  if (profile.name.trim().length < 2) missing.push('name');
  if (!profile.phone.trim()) missing.push('phone');
  if (!profile.dni) missing.push('dni');
  if (!profile.birthDate) missing.push('birthDate');
  if (!profile.emergencyContact) missing.push('emergencyContact');
  return missing;
}
// Profiles saved before the academic status existed only knew whether
// someone with a career had graduated.
export const academicStatusOf = (profile: {
  academicStatus?: AcademicStatus;
  career?: string;
  graduated?: boolean;
}): AcademicStatus | undefined =>
  profile.academicStatus ??
  (profile.career ? (profile.graduated ? 'graduated' : 'studying') : undefined);
// What participants save in their account. The email is always the
// account's login address, so it is not part of the saved profile.
export type ProfileUpdate = Omit<ProfileDetails, 'email'>;
// The signed-in participant; `email` is the login address, also used to
// contact them about their inscriptions.
export type Account = ProfileDetails & {
  // Absent in the demo, which sends no emails.
  emailVerified?: boolean;
  // A new login address waiting for its verification link.
  pendingEmail?: string | null;
};
// Outcome of opening an email verification link.
export type VerificationResult =
  | { status: 'verified'; email: string; change: boolean }
  | { status: 'invalid' | 'expired' | 'taken' };
// What admins see next to an inscription made with an account.
export type AccountSummary = Partial<ParticipantDetails> & {
  zone: { name: string; status: 'requested' | 'confirmed' } | null;
  accountEmail?: string;
  emailVerified?: boolean;
};
export type EventSummary = Pick<
  Event,
  | '_id'
  | 'title'
  | 'kind'
  | 'date'
  | 'startAt'
  | 'endAt'
  | 'location'
  | 'visible'
>;
// A participant's own inscription, as shown in their account.
export type HistoryEntry = {
  _id: string;
  _creationTime: number;
  event: EventSummary;
  status: 'pending' | 'accepted';
  name: string;
  email: string;
  phone: string;
  answers: { label: string; value: string }[];
  attachments: Attachment[];
};
// What admins see about the person behind an inscription.
export type PersonInfo = {
  inscriptions: PersonHistoryEntry[];
  // Only for inscriptions made with an account.
  zone: ZoneOverview | null;
};
// Another inscription by the same person, as shown to admins.
export type PersonHistoryEntry = {
  _id: string;
  _creationTime: number;
  event: EventSummary;
  status: 'pending' | 'accepted';
  match: 'account' | 'dni' | 'email';
};
export function status(event: Event, now = Date.now()) {
  if (!event.visible) return 'hidden';
  if (!event.accepting || event.deadline <= now) return 'closed';
  if (event.capacity > 0 && event.registrationCount >= event.capacity)
    return 'full';
  return 'open';
}
export const statusLabels = {
  hidden: 'Oculto',
  closed: 'Inscripción cerrada',
  full: 'Cupos completos',
  open: 'Inscripción abierta',
};
export const normalizeEmail = (email: string) => email.trim().toLowerCase();
export function validateEvent(event: EventInput, requireSchedule = false) {
  if (!event.title.trim() || event.title.length > 120)
    throw new Error('Escribí un título de hasta 120 caracteres.');
  if (!event.description.trim() || event.description.length > 3000)
    throw new Error('Escribí una descripción de hasta 3000 caracteres.');
  if (!event.location.trim() || event.location.length > 200)
    throw new Error('Indicá el lugar del encuentro.');
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(event.date) ||
    !Number.isFinite(Date.parse(event.date)) ||
    new Date(event.date).toISOString().slice(0, 10) !== event.date
  )
    throw new Error('La fecha no es válida.');
  const month = Number(event.date.slice(5, 7));
  if (
    (event.kind === 'main' && month !== 1) ||
    (event.kind === 'monthly' && (month < 8 || month > 12))
  )
    throw new Error(
      'Las jornadas mensuales son de agosto a diciembre y el encuentro principal es en enero.',
    );
  if (
    !Number.isFinite(event.deadline) ||
    event.deadline > Date.parse(event.date + 'T23:59:59-03:00')
  )
    throw new Error('El cierre debe ser anterior al final del evento.');
  if (
    requireSchedule &&
    (event.startAt === undefined || event.endAt === undefined)
  )
    throw new Error('Completá la fecha y hora de inicio y de finalización.');
  if (event.startAt !== undefined || event.endAt !== undefined) {
    if (
      event.startAt === undefined ||
      event.endAt === undefined ||
      !Number.isFinite(event.startAt) ||
      !Number.isFinite(event.endAt) ||
      event.endAt <= event.startAt
    )
      throw new Error(
        'La fecha y hora de finalización debe ser posterior al inicio.',
      );
    const startDate = new Date(event.startAt - 3 * 60 * 60 * 1000);
    if (
      !Number.isFinite(startDate.getTime()) ||
      !Number.isFinite(new Date(event.endAt).getTime()) ||
      startDate.toISOString().slice(0, 10) !== event.date
    )
      throw new Error(
        'La fecha de la actividad debe coincidir con el inicio en hora de Argentina.',
      );
    if (event.deadline > event.startAt)
      throw new Error(
        'El cierre de inscripciones debe ser anterior o igual al inicio de la actividad.',
      );
    if (!event.instructions?.trim())
      throw new Error('Agregá las indicaciones para los participantes.');
  }
  if (event.instructions !== undefined && event.instructions.length > 5000)
    throw new Error('Las indicaciones no pueden superar los 5000 caracteres.');
  if (
    !Number.isInteger(event.capacity) ||
    event.capacity < 0 ||
    event.capacity > 10000
  )
    throw new Error('El cupo debe estar entre 0 y 10000.');
  if (
    event.questions.length > 20 ||
    new Set(event.questions.map((q) => q.id)).size !== event.questions.length
  )
    throw new Error('Revisá las preguntas del formulario.');
  for (const q of event.questions) {
    if (
      !/^[a-zA-Z0-9_-]{1,60}$/.test(q.id) ||
      !q.label.trim() ||
      q.label.length > 200
    )
      throw new Error(
        'Cada pregunta necesita un título de hasta 200 caracteres.',
      );
    if (
      q.type === 'select' &&
      (q.options.length < 2 ||
        q.options.length > 30 ||
        q.options.some((o) => !o.trim() || o.length > 200) ||
        new Set(q.options).size !== q.options.length)
    )
      throw new Error('Agregá entre 2 y 30 opciones distintas por pregunta.');
  }
}
export function validateEmail(email: string) {
  if (
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizeEmail(email)) ||
    email.length > 254
  )
    throw new Error('Ingresá un email válido.');
}
const validateName = (name: string) => {
  if (name.trim().length < 2 || name.length > 120)
    throw new Error('Ingresá tu nombre completo.');
};
const validatePhone = (phone: string) => {
  if (phone.length > 40) throw new Error('Revisá el número de teléfono.');
};
export function validateProfile(input: Profile) {
  validateName(input.name);
  validateEmail(input.email);
  validatePhone(input.phone);
}
export const normalizeDni = (dni: string) => dni.replace(/[.\s-]/g, '');
const optionalText = (value: string | undefined) => value?.trim() || undefined;
function normalizeDetails(input: Partial<ParticipantDetails>) {
  const contact = input.emergencyContact && {
    name: input.emergencyContact.name.trim(),
    relationship: input.emergencyContact.relationship.trim(),
    phone: input.emergencyContact.phone.trim(),
  };
  const details: Partial<ParticipantDetails> = {
    dni: input.dni === undefined ? undefined : normalizeDni(input.dni),
    birthDate: input.birthDate?.trim(),
    emergencyContact:
      contact && (contact.name || contact.relationship || contact.phone)
        ? contact
        : undefined,
    dietaryRestriction: optionalText(input.dietaryRestriction),
    academicStatus: input.academicStatus || undefined,
    career: optionalText(input.career),
    institution: optionalText(input.institution),
    referralSource: optionalText(input.referralSource),
  };
  // Leave out empty details instead of storing undefined or empty values.
  return Object.fromEntries(
    Object.entries(details).filter(([, value]) => value),
  ) as Partial<ParticipantDetails>;
}
export function normalizeProfileDetails(input: ProfileUpdate): ProfileUpdate {
  return {
    name: input.name.trim(),
    phone: input.phone.trim(),
    ...normalizeDetails(input),
  };
}
export function normalizeParticipant(
  input: ParticipantSnapshot,
): ParticipantSnapshot {
  const previous = input.previousParticipation;
  return {
    ...(normalizeDetails(input) as ParticipantDetails),
    ...(previous === undefined
      ? {}
      : {
          previousParticipation:
            previous === 'none'
              ? 'none'
              : { edition: previous.edition, zone: previous.zone.trim() },
        }),
  };
}
const MIN_BIRTH_YEAR = 1900;
// Checks the details that are present; their presence is checked separately.
function validateDetails(input: Partial<ParticipantDetails>, now: number) {
  if (input.dni !== undefined && !/^\d{7,8}$/.test(input.dni))
    throw new Error('Ingresá tu DNI sin puntos: 7 u 8 números.');
  if (input.birthDate !== undefined) {
    const today = new Date(now - 3 * 60 * 60 * 1000).toISOString().slice(0, 10);
    if (
      !/^\d{4}-\d{2}-\d{2}$/.test(input.birthDate) ||
      !Number.isFinite(Date.parse(input.birthDate)) ||
      new Date(input.birthDate).toISOString().slice(0, 10) !==
        input.birthDate ||
      Number(input.birthDate.slice(0, 4)) < MIN_BIRTH_YEAR ||
      input.birthDate >= today
    )
      throw new Error('Revisá tu fecha de nacimiento.');
  }
  const contact = input.emergencyContact;
  if (contact) {
    if (contact.name.trim().length < 2 || contact.name.length > 120)
      throw new Error('Ingresá el nombre de tu contacto de emergencia.');
    if (!contact.relationship.trim() || contact.relationship.length > 60)
      throw new Error('Indicá tu vínculo con el contacto de emergencia.');
    if (!contact.phone.trim() || contact.phone.length > 40)
      throw new Error('Ingresá el teléfono de tu contacto de emergencia.');
  }
  if (
    input.academicStatus !== undefined &&
    !(input.academicStatus in academicStatusLabels)
  )
    throw new Error('Elegí tu estado académico.');
  const limits = [
    [input.dietaryRestriction, 200, 'La restricción alimentaria'],
    [input.career, 120, 'La carrera o profesión'],
    [input.institution, 120, 'La facultad'],
    [input.referralSource, 120, 'Cómo conociste el Manos'],
  ] as const;
  for (const [value, max, label] of limits)
    if (value !== undefined && value.length > max)
      throw new Error(`${label} puede tener hasta ${max} caracteres.`);
}
export function validateProfileDetails(input: ProfileUpdate, now = Date.now()) {
  validateName(input.name);
  validatePhone(input.phone);
  validateDetails(input, now);
}
// Expects normalized input. The edition is the one of the activity.
export function validateParticipant(
  input: ParticipantSnapshot,
  edition: number,
  now = Date.now(),
) {
  if (!input.dni) throw new Error('Ingresá tu DNI.');
  if (!input.birthDate) throw new Error('Ingresá tu fecha de nacimiento.');
  if (!input.emergencyContact)
    throw new Error('Completá tu contacto de emergencia.');
  validateDetails(input, now);
  const previous = input.previousParticipation;
  if (previous !== undefined && previous !== 'none')
    validatePastEdition(previous, edition, []);
}
export function validatePassword(password: string) {
  if (password.length < 8 || password.length > 128)
    throw new Error('La contraseña debe tener entre 8 y 128 caracteres.');
}
export function validateRegistration(
  event: Event,
  input: RegistrationInput,
  now = Date.now(),
) {
  if (status(event, now) !== 'open')
    throw new Error('La inscripción para esta jornada no está disponible.');
  if (input.website) throw new Error('No pudimos procesar la inscripción.');
  validateProfile(input);
  if (!input.phone.trim()) throw new Error('Ingresá tu teléfono.');
  if (!input.participant)
    throw new Error('El formulario cambió. Volvé a abrirlo.');
  validateParticipant(
    normalizeParticipant(input.participant),
    eventEdition(event),
    now,
  );
  if (!input.consent)
    throw new Error('Necesitamos tu autorización para guardar la inscripción.');
  if (
    Object.keys(input.answers).some(
      (id) => !event.questions.some((q) => q.id === id),
    )
  )
    throw new Error('El formulario cambió. Volvé a abrirlo.');
  for (const q of event.questions) {
    const answer = input.answers[q.id] ?? '';
    const trimmedAnswer = answer.trim();
    if (q.required && !trimmedAnswer) throw new Error(`Completá: ${q.label}`);
    // Accept the exact option value while preserving the existing trimmed match.
    if (
      trimmedAnswer.length > 2000 ||
      (trimmedAnswer &&
        q.type === 'select' &&
        !q.options.includes(answer) &&
        !q.options.includes(trimmedAnswer))
    )
      throw new Error(`Revisá: ${q.label}`);
  }
}
export function formatDate(date: string) {
  return new Intl.DateTimeFormat('es-AR', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'America/Argentina/Buenos_Aires',
  }).format(new Date(date + 'T12:00:00-03:00'));
}
export function formatDeadline(date: number) {
  return new Intl.DateTimeFormat('es-AR', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'America/Argentina/Buenos_Aires',
  }).format(date);
}
export function csvCell(value: string) {
  const safe = /^[\s]*[=+@-]/.test(value) ? "'" + value : value;
  return '"' + safe.replaceAll('"', '""') + '"';
}

export function formatSchedule(
  event: Pick<EventInput, 'date' | 'startAt' | 'endAt'>,
) {
  if (event.startAt === undefined || event.endAt === undefined)
    return `${formatDate(event.date)} · Horario a confirmar`;
  const time = new Intl.DateTimeFormat('es-AR', {
    timeZone: 'America/Argentina/Buenos_Aires',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  });
  const dateInArgentina = (value: number) =>
    new Date(value - 3 * 60 * 60 * 1000).toISOString().slice(0, 10);
  const endDate = dateInArgentina(event.endAt);
  if (event.date === endDate)
    return `${formatDate(event.date)}, de ${time.format(event.startAt)} a ${time.format(event.endAt)} hs`;
  return `${formatDate(event.date)}, ${time.format(event.startAt)} hs – ${formatDate(endDate)}, ${time.format(event.endAt)} hs`;
}
export const activityUrl = (event: Pick<Event, '_id'>) =>
  `/activities/${encodeURIComponent(event._id)}`;
export const activityKind = (event: Pick<Event, 'kind' | 'date'>) =>
  event.kind === 'main'
    ? `Manos a la Obra ${event.date.slice(0, 4)}`
    : 'Visita diagnóstico';
// Activities without a schedule end with their (Argentine) date.
export const activityEnd = (event: Pick<Event, 'date' | 'endAt'>) =>
  event.endAt ?? Date.parse(event.date + 'T23:59:59-03:00');
// Only the public activity fields; never the questions or internal counters.
export const eventSummary = ({
  _id,
  title,
  kind,
  date,
  startAt,
  endAt,
  location,
  visible,
}: EventSummary): EventSummary => ({
  _id,
  title,
  kind,
  date,
  startAt,
  endAt,
  location,
  visible,
});
// Dates are asked and shown as dd/mm/aaaa, and stored as YYYY-MM-DD.
export const formatDayMonthYear = (date: string) =>
  /^\d{4}-\d{2}-\d{2}$/.test(date)
    ? `${date.slice(8, 10)}/${date.slice(5, 7)}/${date.slice(0, 4)}`
    : date;
// Unrecognized text is returned trimmed, so validation reports it.
export function parseDayMonthYear(text: string) {
  const match = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(text.trim());
  if (!match) return text.trim();
  const [, day, month, year] = match;
  return `${year}-${month.padStart(2, '0')}-${day.padStart(2, '0')}`;
}
// Adds the slashes while typing, so numeric keyboards are enough.
export function maskDayMonthYear(text: string) {
  const digits = text.replace(/\D/g, '').slice(0, 8);
  return [digits.slice(0, 2), digits.slice(2, 4), digits.slice(4)]
    .filter(Boolean)
    .join('/');
}
// Whole years between a YYYY-MM-DD birth date and another YYYY-MM-DD date.
export function ageOn(birthDate: string, date: string) {
  const [by, bm, bd] = birthDate.split('-').map(Number);
  const [y, m, d] = date.split('-').map(Number);
  if (![by, bm, bd, y, m, d].every(Number.isFinite)) return undefined;
  return y - by - (m < bm || (m === bm && d < bd) ? 1 : 0);
}
export const previousParticipationText = (value?: PreviousParticipation) =>
  value === undefined
    ? ''
    : value === 'none'
      ? 'Primera vez'
      : `${value.edition} · ${value.zone}`;
// The record every inscription already asks for, as shown to the team.
export const recordFieldLabels = [
  'Nombre y apellido *',
  'Email *',
  'Teléfono *',
  'DNI *',
  'Fecha de nacimiento *',
  'Contacto de emergencia *',
  'Restricción alimentaria',
  'Estudios y trabajo',
  'Cómo conoció el Manos',
  'Participación anterior',
];
const recordKeywords: [RegExp, string][] = [
  [/\bdni\b|\bdocumento\b/, 'el DNI'],
  [/nacimiento|\bedad\b|cuantos anos/, 'la fecha de nacimiento'],
  [/emergencia/, 'el contacto de emergencia'],
  [/telefono|celular|whatsapp/, 'el teléfono'],
  [/\be-?mail\b|correo/, 'el email'],
  [/nombre y apellido|\bapellido/, 'el nombre'],
  [
    /restriccion|celiac|vegetarian|vegan|\bdieta\b|alergi|intoleran/,
    'la restricción alimentaria',
  ],
  [/carrera|facultad|estudias|recibist|profesion/, 'los estudios'],
  [/como (nos |lo |la )?(conociste|te enteraste)/, 'cómo conoció el Manos'],
  [
    /participaste|edicion anterior|ediciones anteriores/,
    'la participación anterior',
  ],
];
// A hint for the event editor when a question repeats the record.
export function recordFieldIn(label: string) {
  const text = label
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase();
  return recordKeywords.find(([pattern]) => pattern.test(text))?.[1];
}
type RelatedRow = {
  userId?: string;
  email: string;
  participant?: { dni?: string };
};
// Why another inscription looks like the same person. Only the account is
// certain: emails are not verified and anyone can type a DNI.
export function relatedBy(a: RelatedRow, b: RelatedRow) {
  if (a.userId && a.userId === b.userId) return 'account' as const;
  if (a.participant?.dni && a.participant.dni === b.participant?.dni)
    return 'dni' as const;
  if (a.email === b.email) return 'email' as const;
  return undefined;
}
