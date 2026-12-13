// A simple daily cap on how many times we call Transitous plan.
//
// Transitous counts more than ~720 plan calls per day as heavy use, and this app is for a
// handful of people, so we stop well before that. The counter lives in the server's memory:
// it is reset when Vercel starts a new server instance and is not shared between instances.
// That is good enough for now. If the site gets real users, move it to shared storage
// (e.g. Supabase), see SPEC.md.

/** Max calls to Transitous plan per day (UTC). */
export const PLAN_DAILY_LIMIT = 200;

let day = "";
let count = 0;

function today(): string {
  return new Date().toISOString().slice(0, 10); // "2027-01-20"
}

function resetIfNewDay() {
  const now = today();
  if (now !== day) {
    day = now;
    count = 0;
  }
}

/** True if we may still call Transitous plan today. */
export function planLimitReached(): boolean {
  resetIfNewDay();
  return count >= PLAN_DAILY_LIMIT;
}

/** Call right before each real (not cached) request to Transitous plan. */
export function countPlanCall() {
  resetIfNewDay();
  count += 1;
}
