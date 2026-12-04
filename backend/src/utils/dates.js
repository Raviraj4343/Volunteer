/**
 * utils/dates.js — converts the frontend's date filter ("today" | "week" |
 * "weekend" | "any") into a { $gte, $lte } range for MongoDB.
 *
 * Connects to: services/mission.service.js (buildMissionFilter),
 * config/constants.js (DATE_FILTERS).
 * Reference implementation of the same logic (in the browser):
 *   frontend/src/services/api/mock/adapter.js → matchesDate()
 */

// Users are in India (IST = UTC+5:30, no daylight saving). Servers usually run
// in UTC, so "today" must be worked out in IST explicitly, not with the
// server's local clock, or it would be off by 5.5 hours.
const IST_OFFSET_MS = 330 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

// Missions that started up to 2 hours ago still show (people may be running late),
// matching the frontend mock.
const GRACE_MS = 2 * 60 * 60 * 1000;

/** Midnight (IST) of the day that `date` falls on, as a real UTC instant. */
function startOfDayIST(date) {
  const ist = new Date(date.getTime() + IST_OFFSET_MS);
  ist.setUTCHours(0, 0, 0, 0);
  return new Date(ist.getTime() - IST_OFFSET_MS);
}

/** Day of the week in IST: 0 = Sunday … 6 = Saturday. */
function dayOfWeekIST(date) {
  return new Date(date.getTime() + IST_OFFSET_MS).getUTCDay();
}

export function dateRangeFor(filter, now = new Date()) {
  const earliest = new Date(now.getTime() - GRACE_MS);
  const today = startOfDayIST(now);
  const day = dayOfWeekIST(now);

  let end = null;
  if (filter === "today") {
    end = new Date(today.getTime() + DAY_MS - 1);
  } else if (filter === "week") {
    // Weeks run Monday–Sunday, so the week ends on Sunday 23:59:59.
    const daysToSunday = (7 - day) % 7;
    end = new Date(today.getTime() + (daysToSunday + 1) * DAY_MS - 1);
  } else if (filter === "weekend") {
    // Saturday 00:00 → Sunday 23:59. If it's already the weekend, start from now.
    const daysToSaturday = day === 0 ? -1 : 6 - day;
    const saturday = new Date(today.getTime() + daysToSaturday * DAY_MS);
    end = new Date(saturday.getTime() + 2 * DAY_MS - 1);
    const start = saturday > earliest ? saturday : earliest;
    return { startsAt: { $gte: start, $lte: end } };
  }

  // "any" (or anything unknown): every mission that hasn't long started.
  return { startsAt: end ? { $gte: earliest, $lte: end } : { $gte: earliest } };
}
