import { SEED_USERS, SEED_STUDY_PROFILES, buildSeedMissions, buildSeedMessages } from "./seed";

// A tiny localStorage-backed "database" so mock changes (joins, new
// missions, chats, reports) survive page reloads during development.

const STORAGE_KEY = "volunteer.mockdb.v2"; // bump when the shape changes → old data is reseeded
const MAX_AGE_MS = 1000 * 60 * 60 * 24 * 2; // reseed after 2 days so dates stay fresh

function freshDb() {
  return {
    seededAt: Date.now(),
    users: SEED_USERS.map((u) => ({
      ...u,
      stats: { missionsJoined: 8, missionsCompleted: 6, missionsHosted: 2, hoursContributed: 17 },
      badges: [{ key: "first_mission", label: "First mission", earnedAt: u.joinedAt }],
      ratingsCount: 6,
    })),
    missions: buildSeedMissions().map((m) => ({ ...m, status: "upcoming", checkIns: [] })),
    messages: buildSeedMessages(),
    notifications: [],
    studyProfiles: SEED_STUDY_PROFILES,
    ratings: [],
    reports: [],
    blocked: [],
  };
}

function load() {
  try {
    localStorage.removeItem("volunteer.mockdb.v1");
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Date.now() - parsed.seededAt < MAX_AGE_MS) return parsed;
    }
  } catch {
    // ignore corrupt storage
  }
  return freshDb();
}

export const db = load();

export function persist() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
  } catch {
    // storage full or unavailable — keep working in memory
  }
}

export function resetDb() {
  localStorage.removeItem(STORAGE_KEY);
  Object.assign(db, freshDb());
}
