import { defineSchema, defineTable } from 'convex/server';
import { v } from 'convex/values';
import { authTables } from '@convex-dev/auth/server';
import { rateLimitTables } from 'convex-helpers/server/rateLimit';

export const questionValidator = v.object({
  id: v.string(),
  label: v.string(),
  type: v.union(v.literal('text'), v.literal('textarea'), v.literal('select')),
  required: v.boolean(),
  options: v.array(v.string()),
});
const eventKind = v.union(v.literal('monthly'), v.literal('main'));
export const eventFields = {
  title: v.string(),
  description: v.string(),
  kind: eventKind,
  date: v.string(),
  startAt: v.optional(v.number()),
  endAt: v.optional(v.number()),
  instructions: v.optional(v.string()),
  location: v.string(),
  deadline: v.number(),
  visible: v.boolean(),
  accepting: v.boolean(),
  requireApproval: v.optional(v.boolean()),
  capacity: v.number(),
  questions: v.array(questionValidator),
};
export const registrationEmailFields = {
  edition: v.number(),
  kind: eventKind,
  payment: v.object({
    schedule: v.string(),
    holder: v.string(),
    bank: v.string(),
    alias: v.string(),
    account: v.string(),
    taxId: v.string(),
    reference: v.string(),
    instructions: v.string(),
  }),
  contacts: v.array(
    v.object({ name: v.string(), whatsapp: v.string(), email: v.string() }),
  ),
};
const emergencyContactValidator = v.object({
  name: v.string(),
  relationship: v.string(),
  phone: v.string(),
});
const academicStatusValidator = v.union(
  v.literal('studying'),
  v.literal('graduated'),
  v.literal('none'),
);
// Details of the participant record ("ficha") that are never required.
const optionalParticipantFields = {
  dietaryRestriction: v.optional(v.string()),
  academicStatus: v.optional(academicStatusValidator),
  career: v.optional(v.string()),
  institution: v.optional(v.string()),
  referralSource: v.optional(v.string()),
};
// The record as it was when an inscription was submitted.
export const participantValidator = v.object({
  dni: v.string(),
  birthDate: v.string(),
  emergencyContact: emergencyContactValidator,
  ...optionalParticipantFields,
  previousParticipation: v.optional(
    v.union(
      v.literal('none'),
      v.object({ edition: v.number(), zone: v.string() }),
    ),
  ),
});
export const registrationFields = {
  eventId: v.id('events'),
  name: v.string(),
  email: v.string(),
  phone: v.string(),
  // Optional so forms opened before the record existed get a clear error.
  participant: v.optional(participantValidator),
  answers: v.record(v.string(), v.string()),
  consent: v.boolean(),
  website: v.string(),
};
export const attachmentValidator = v.object({
  storageId: v.id('_storage'),
  name: v.string(),
  contentType: v.string(),
  size: v.number(),
});
export const inventoryFields = {
  date: v.string(),
  label: v.string(),
  entries: v.array(
    v.object({
      name: v.string(),
      quantity: v.number(),
      unit: v.optional(v.string()),
      comments: v.optional(v.string()),
    }),
  ),
};
// Texts of the public «Nosotros» page, edited from the admin panel.
export const aboutFields = {
  title: v.string(),
  lead: v.string(),
  sections: v.array(v.object({ title: v.string(), body: v.string() })),
  donationsIntro: v.string(),
  donationsHow: v.string(),
};
export const donorKind = v.union(
  v.literal('person'),
  v.literal('organization'),
);
export const donorFields = {
  name: v.string(),
  kind: donorKind,
  // Every year in which they donated; the page lists them under each one.
  years: v.array(v.number()),
  note: v.optional(v.string()),
  url: v.optional(v.string()),
};
export const profileFields = {
  name: v.string(),
  email: v.string(),
  phone: v.string(),
};
// What a participant saves in their profile: their email is the account's.
export const profileUpdateFields = {
  name: v.string(),
  phone: v.string(),
};
export const profileDetailFields = {
  dni: v.optional(v.string()),
  birthDate: v.optional(v.string()),
  emergencyContact: v.optional(emergencyContactValidator),
  ...optionalParticipantFields,
};
export const zoneStatus = v.union(
  v.literal('requested'),
  v.literal('confirmed'),
);
export default defineSchema({
  ...authTables,
  ...rateLimitTables,
  admins: defineTable({ userId: v.id('users') }).index('by_user', ['userId']),
  inventories: defineTable(inventoryFields).index('by_date', ['date']),
  registrationEmailSettings: defineTable(registrationEmailFields).index(
    'by_edition_kind',
    ['edition', 'kind'],
  ),
  confirmationEmails: defineTable({
    registrationId: v.id('registrations'),
    // `received` acknowledges an inscription that waits for approval and
    // `confirmation` carries the form details once it is accepted. Absent on
    // emails queued before approval emails were split.
    kind: v.optional(v.union(v.literal('received'), v.literal('confirmation'))),
    to: v.string(),
    subject: v.string(),
    html: v.string(),
    text: v.string(),
    state: v.union(
      v.literal('pending'),
      v.literal('queued'),
      v.literal('failed'),
    ),
    attempts: v.number(),
    componentEmailId: v.optional(v.string()),
    error: v.optional(v.string()),
  }).index('by_registration', ['registrationId']),
  // A single document; absent until the team saves its own texts.
  about: defineTable(aboutFields),
  donors: defineTable(donorFields),
  // Personal details a participant saves to prefill inscription forms.
  profiles: defineTable({
    userId: v.id('users'),
    ...profileUpdateFields,
    // Legacy contact email, from before the account email was the only one.
    // No longer read; cleared when the profile is saved.
    email: v.optional(v.string()),
    ...profileDetailFields,
    // Before the academic status: whether someone with a career graduated.
    graduated: v.optional(v.boolean()),
  }).index('by_user', ['userId']),
  // Pending email verification links. `verify` proves the account address;
  // `change` moves the account to `email` once followed. Only a SHA-256 hash
  // of the token is stored, set when the email is sent.
  emailVerifications: defineTable({
    userId: v.id('users'),
    email: v.string(),
    kind: v.union(v.literal('verify'), v.literal('change')),
    tokenHash: v.optional(v.string()),
    expiresAt: v.optional(v.number()),
  })
    .index('by_user', ['userId'])
    .index('by_token', ['tokenHash']),
  // Editions (named after their January) that share a set of barrios.
  zoneCycles: defineTable({ startYear: v.number(), endYear: v.number() }).index(
    'by_start',
    ['startYear'],
  ),
  zones: defineTable({ cycleId: v.id('zoneCycles'), name: v.string() }).index(
    'by_cycle',
    ['cycleId'],
  ),
  // Some historical cycles ran in parallel.
  historicalZoneCycles: defineTable({
    startYear: v.number(),
    endYear: v.number(),
    zones: v.array(v.string()),
  }).index('by_start', ['startYear']),
  // A person's barrio in a cycle from one edition on. Moving someone adds a
  // row from a later edition, so earlier editions keep their barrio.
  zoneAssignments: defineTable({
    userId: v.id('users'),
    cycleId: v.id('zoneCycles'),
    zoneId: v.id('zones'),
    fromEdition: v.number(),
    status: zoneStatus,
  })
    .index('by_user', ['userId', 'cycleId', 'fromEdition'])
    .index('by_cycle_status', ['cycleId', 'status'])
    .index('by_zone', ['zoneId']),
  // Editions before the platform, as reported by the participant.
  pastEditions: defineTable({
    userId: v.id('users'),
    edition: v.number(),
    zone: v.string(),
  }).index('by_user', ['userId', 'edition']),
  events: defineTable({ ...eventFields, registrationCount: v.number() }).index(
    'by_visible',
    ['visible'],
  ),
  registrations: defineTable({
    eventId: v.id('events'),
    ...profileFields,
    // Absent in inscriptions made before the participant record existed.
    participant: v.optional(participantValidator),
    answers: v.record(v.string(), v.string()),
    consent: v.boolean(),
    attachments: v.optional(v.array(attachmentValidator)),
    status: v.optional(v.union(v.literal('pending'), v.literal('accepted'))),
    // Set only when submitted from a signed-in session; never inferred from
    // the email, which is not verified.
    userId: v.optional(v.id('users')),
  })
    .index('by_event', ['eventId'])
    .index('by_event_email', ['eventId', 'email'])
    .index('by_email', ['email'])
    .index('by_dni', ['participant.dni'])
    .index('by_user_event', ['userId', 'eventId']),
});
