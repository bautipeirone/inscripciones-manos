/* eslint-disable */
/**
 * Generated `api` utility.
 *
 * THIS CODE IS AUTOMATICALLY GENERATED.
 *
 * To regenerate, run `npx convex dev`.
 * @module
 */

import type * as about from "../about.js";
import type * as accounts from "../accounts.js";
import type * as admin from "../admin.js";
import type * as attachmentHttp from "../attachmentHttp.js";
import type * as auth from "../auth.js";
import type * as emailTemplate from "../emailTemplate.js";
import type * as emails from "../emails.js";
import type * as events from "../events.js";
import type * as http from "../http.js";
import type * as inventories from "../inventories.js";
import type * as participants from "../participants.js";
import type * as registrations from "../registrations.js";
import type * as verification from "../verification.js";
import type * as zones from "../zones.js";

import type {
  ApiFromModules,
  FilterApi,
  FunctionReference,
} from "convex/server";

declare const fullApi: ApiFromModules<{
  about: typeof about;
  accounts: typeof accounts;
  admin: typeof admin;
  attachmentHttp: typeof attachmentHttp;
  auth: typeof auth;
  emailTemplate: typeof emailTemplate;
  emails: typeof emails;
  events: typeof events;
  http: typeof http;
  inventories: typeof inventories;
  participants: typeof participants;
  registrations: typeof registrations;
  verification: typeof verification;
  zones: typeof zones;
}>;

/**
 * A utility for referencing Convex functions in your app's public API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = api.myModule.myFunction;
 * ```
 */
export declare const api: FilterApi<
  typeof fullApi,
  FunctionReference<any, "public">
>;

/**
 * A utility for referencing Convex functions in your app's internal API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = internal.myModule.myFunction;
 * ```
 */
export declare const internal: FilterApi<
  typeof fullApi,
  FunctionReference<any, "internal">
>;

export declare const components: {
  resend: import("@convex-dev/resend/_generated/component.js").ComponentApi<"resend">;
};
