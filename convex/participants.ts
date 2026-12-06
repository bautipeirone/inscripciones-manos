import { getAuthUserId } from '@convex-dev/auth/server';
import { ConvexError } from 'convex/values';
import {
  query,
  mutation,
  type MutationCtx,
  type QueryCtx,
} from './_generated/server';
import type { Doc, Id } from './_generated/dataModel';
import { profileDetailFields, profileUpdateFields } from './schema';
import { verificationStatus } from './verification';
import {
  academicStatusOf,
  eventSummary,
  normalizeProfileDetails,
  validateProfileDetails,
  type ProfileUpdate,
} from '../src/domain';

// Every function here reads the user from the session, never from arguments,
// so a participant can only reach their own profile and inscriptions.
export const findProfile = (ctx: QueryCtx, userId: Id<'users'>) =>
  ctx.db
    .query('profiles')
    .withIndex('by_user', (q) => q.eq('userId', userId))
    .unique();
// Every detail of the record. Saving clears the ones left out, including the
// legacy «graduated» flag that the academic status replaces.
const clearedDetails = {
  email: undefined,
  dni: undefined,
  birthDate: undefined,
  emergencyContact: undefined,
  dietaryRestriction: undefined,
  academicStatus: undefined,
  career: undefined,
  institution: undefined,
  referralSource: undefined,
  graduated: undefined,
};
// Expects normalized, validated details.
export async function saveProfileFor(
  ctx: MutationCtx,
  userId: Id<'users'>,
  profile: ProfileUpdate,
) {
  const existing = await findProfile(ctx, userId);
  if (existing)
    await ctx.db.patch(existing._id, { ...clearedDetails, ...profile });
  else await ctx.db.insert('profiles', { userId, ...profile });
}
export const viewer = query({
  args: {},
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) return null;
    const user = await ctx.db.get(userId);
    if (!user) return null;
    // Until the participant saves a profile, prefill from the sign-up data.
    const profile = await findProfile(ctx, userId);
    const {
      _id: _id,
      _creationTime: _creationTime,
      userId: _userId,
      graduated: _graduated,
      ...details
    } = profile ?? ({} as Partial<Doc<'profiles'>>);
    return {
      ...details,
      name: profile?.name ?? user.name ?? '',
      // The login address is also the contact address.
      email: user.email ?? '',
      phone: profile?.phone ?? '',
      academicStatus: profile ? academicStatusOf(profile) : undefined,
      ...(await verificationStatus(ctx, user)),
    };
  },
});
export const saveProfile = mutation({
  args: { ...profileUpdateFields, ...profileDetailFields },
  handler: async (ctx, args) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) throw new ConvexError('Ingresá a tu cuenta.');
    const profile = normalizeProfileDetails(args);
    try {
      validateProfileDetails(profile);
    } catch (e) {
      throw new ConvexError((e as Error).message);
    }
    await saveProfileFor(ctx, userId, profile);
  },
});
export const history = query({
  args: {},
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) return [];
    const rows = await ctx.db
      .query('registrations')
      .withIndex('by_user_event', (q) => q.eq('userId', userId))
      .collect();
    const entries = await Promise.all(
      rows.map(async (row) => {
        const event = await ctx.db.get(row.eventId);
        if (!event) return null;
        return {
          _id: row._id,
          _creationTime: row._creationTime,
          event: eventSummary(event),
          status: row.status ?? ('accepted' as const),
          name: row.name,
          email: row.email,
          phone: row.phone,
          answers: event.questions
            .filter((q) => row.answers[q.id])
            .map((q) => ({ label: q.label, value: row.answers[q.id] })),
          // Names only: documents are downloadable by the team, not here.
          attachments: (row.attachments ?? []).map(
            ({ storageId: _storageId, ...metadata }) => metadata,
          ),
        };
      }),
    );
    return entries.filter((entry) => entry !== null);
  },
});
