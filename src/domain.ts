import type { Attachment } from './attachments';
import type { ZoneOverview } from './zones';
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
// Saved in the account only; inscriptions copy just the contact details.
export type ProfileDetails = Profile & {
  career?: string;
  // Meaningful only with a career: graduated, or still studying.
  graduated?: boolean;
  emergencyContact?: EmergencyContact;
};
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
export type AccountSummary = Omit<ProfileDetails, keyof Profile> & {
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
  match: 'account' | 'email';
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
export function normalizeProfileDetails(input: ProfileUpdate): ProfileUpdate {
  const career = input.career?.trim();
  const contact = input.emergencyContact && {
    name: input.emergencyContact.name.trim(),
    relationship: input.emergencyContact.relationship.trim(),
    phone: input.emergencyContact.phone.trim(),
  };
  return {
    name: input.name.trim(),
    phone: input.phone.trim(),
    ...(career ? { career, graduated: input.graduated === true } : {}),
    ...(contact && (contact.name || contact.relationship || contact.phone)
      ? { emergencyContact: contact }
      : {}),
  };
}
export function validateProfileDetails(input: ProfileUpdate) {
  validateName(input.name);
  validatePhone(input.phone);
  if (input.career !== undefined && input.career.length > 120)
    throw new Error('La carrera puede tener hasta 120 caracteres.');
  const contact = input.emergencyContact;
  if (!contact) return;
  if (contact.name.trim().length < 2 || contact.name.length > 120)
    throw new Error('Ingresá el nombre de tu contacto de emergencia.');
  if (!contact.relationship.trim() || contact.relationship.length > 60)
    throw new Error('Indicá tu vínculo con el contacto de emergencia.');
  if (!contact.phone.trim() || contact.phone.length > 40)
    throw new Error('Ingresá el teléfono de tu contacto de emergencia.');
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
