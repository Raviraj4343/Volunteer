import { isSaturday, isSunday, isToday, isWithinInterval, endOfWeek, startOfDay, nextSaturday, endOfDay, addDays } from "date-fns";
import { db, persist } from "./db";
import { distanceKm } from "@/lib/geo";
import { emit } from "@/services/realtime/bus";
import { ApiError } from "../errors";

// The mock adapter mimics the REST API in backend/src/routes. Each route receives
// { params, query, body, me } and returns the same JSON shape as the real backend
// (list routes return { items, meta }, which client.js splits like the real envelope).

const LATENCY = [200, 550];
const delay = () => new Promise((r) => setTimeout(r, LATENCY[0] + Math.random() * (LATENCY[1] - LATENCY[0])));
const newId = (prefix) => `${prefix}_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
const nowIso = () => new Date().toISOString();

const CHECK_IN = { beforeMin: 30, afterMin: 120, radiusM: 300 };
const BADGE_RULES = [
  { key: "first_mission", label: "First mission", test: (s) => s.missionsCompleted >= 1 },
  { key: "ten_missions", label: "Regular", test: (s) => s.missionsCompleted >= 10 },
  { key: "host", label: "Organiser", test: (s) => s.missionsHosted >= 1 },
  { key: "ten_hours", label: "10 hours", test: (s) => s.hoursContributed >= 10 },
  { key: "fifty_hours", label: "50 hours", test: (s) => s.hoursContributed >= 50 },
];

/* ───────────────────────────── helpers ───────────────────────────── */

function findUser(id) {
  return db.users.find((u) => u.id === id);
}

function publicUser(user) {
  if (!user) return null;
  const { id, name, avatarUrl = null, city = "", bio = "", reliability = 5 } = user;
  return { id, name, avatarUrl, city, bio, reliability };
}

function paginate(list, query, defaultLimit = 20) {
  const page = Math.max(1, Number(query.page) || 1);
  const limit = Math.min(50, Math.max(1, Number(query.limit) || defaultLimit));
  const start = (page - 1) * limit;
  return {
    items: list.slice(start, start + limit),
    meta: { page, limit, total: list.length, hasMore: start + limit < list.length },
  };
}

function notifyMe(userId, { type, title, body = "", link = "", actorId = null }) {
  const n = { id: newId("n"), userId, type, title, body, link, actorId, read: false, createdAt: nowIso() };
  db.notifications.unshift(n);
  emit("notification:new", toNotification(n));
}

function toNotification(n) {
  const actor = n.actorId ? findUser(n.actorId) : null;
  const { userId, actorId, ...rest } = n;
  return { ...rest, actor: actor ? { id: actor.id, name: actor.name, avatarUrl: actor.avatarUrl ?? null } : null };
}

function evaluateBadges(user) {
  const owned = new Set(user.badges.map((b) => b.key));
  for (const rule of BADGE_RULES) {
    if (owned.has(rule.key) || !rule.test(user.stats)) continue;
    user.badges.push({ key: rule.key, label: rule.label, earnedAt: nowIso() });
    notifyMe(user.id, { type: "badge_earned", title: `You earned a badge: ${rule.label}`, body: "Nice work! It's now on your profile.", link: "/profile" });
  }
}

/** A finished mission the new user took part in, so Past missions and rating can be tried in mock mode. */
function addPastMissionFor(user) {
  const start = new Date(Date.now() - 3 * 24 * 60 * 60 * 1000);
  start.setHours(7, 0, 0, 0);
  const mission = {
    id: `m_past_${user.id.slice(-6)}`,
    title: "Cubbon Park litter walk",
    category: "volunteer",
    description: "A relaxed two-hour walk picking up litter along the bandstand loop.",
    location: { name: "Cubbon Park, Bandstand", area: "Sampangi Rama Nagar", city: "Bengaluru", lat: 12.9763, lng: 77.5929 },
    startsAt: start.toISOString(),
    durationHours: 2,
    spotsTotal: 10,
    hostId: "u_ananya",
    memberIds: ["u_ananya", "u_karthik", "u_meera", user.id],
    requirements: [],
    tags: ["Environment"],
    urgent: false,
    status: "completed",
    checkIns: [user.id, "u_ananya", "u_karthik"],
    createdAt: new Date(start.getTime() - 5 * 86400000).toISOString(),
  };
  db.missions.push(mission);
}

function upsertMe(me) {
  if (!me) throw new ApiError(401, "Please sign in to continue.");
  let user = findUser(me.id);
  if (!user) {
    user = {
      id: me.id,
      name: me.name,
      email: me.email ?? "",
      avatarUrl: me.avatarUrl,
      city: "Bengaluru",
      bio: "",
      reliability: 5,
      ratingsCount: 0,
      joinedAt: nowIso(),
      homeLocation: null,
      stats: { missionsJoined: 1, missionsCompleted: 1, missionsHosted: 0, hoursContributed: 2, noShows: 0 },
      badges: [{ key: "first_mission", label: "First mission", earnedAt: nowIso() }],
      blockedUsers: [],
    };
    db.users.push(user);
    addPastMissionFor(user);
    db.notifications.unshift(
      { id: newId("n"), userId: user.id, type: "mission_reminder", title: "Rate your crew from Cubbon Park litter walk", body: "How did it go? Your ratings help everyone find reliable people.", link: `/missions/m_past_${user.id.slice(-6)}`, actorId: "u_ananya", read: false, createdAt: nowIso() },
      { id: newId("n"), userId: user.id, type: "badge_earned", title: "Welcome to Volunteer! 🎉", body: "Join a mission nearby to start building your impact.", link: "/home", actorId: null, read: false, createdAt: nowIso() }
    );
    persist();
  } else {
    Object.assign(user, { name: me.name, avatarUrl: me.avatarUrl, email: me.email ?? user.email });
  }
  return user;
}

function matchesDate(mission, filter) {
  const date = new Date(mission.startsAt);
  const now = new Date();
  switch (filter) {
    case "today":
      return isToday(date);
    case "week":
      return isWithinInterval(date, { start: startOfDay(now), end: endOfWeek(now, { weekStartsOn: 1 }) });
    case "weekend": {
      if (isSunday(now)) return isWithinInterval(date, { start: startOfDay(now), end: endOfDay(now) });
      const saturday = isSaturday(now) ? now : nextSaturday(now);
      return isWithinInterval(date, { start: startOfDay(saturday), end: endOfDay(addDays(saturday, 1)) });
    }
    default:
      return true;
  }
}

function hasEnded(mission) {
  const end = new Date(mission.startsAt).getTime() + mission.durationHours * 3600 * 1000;
  return mission.status === "completed" || end < Date.now();
}

function serializeMission(mission, { me, origin } = {}) {
  const members = mission.memberIds.map(findUser).filter(Boolean);
  return {
    ...mission,
    checkIns: undefined,
    memberIds: undefined,
    hostId: undefined,
    status: mission.status ?? "upcoming",
    cancelledReason: mission.cancelledReason ?? null,
    host: publicUser(findUser(mission.hostId)),
    membersCount: members.length,
    membersPreview: members.slice(0, 4).map(publicUser),
    spotsLeft: Math.max(mission.spotsTotal - members.length, 0),
    distanceKm: origin ? Math.round(distanceKm(origin, mission.location) * 10) / 10 : null,
    isMember: me ? mission.memberIds.includes(me.id) : false,
    isHost: me ? mission.hostId === me.id : false,
    isCheckedIn: me ? (mission.checkIns ?? []).includes(me.id) : false,
  };
}

function getMissionOr404(id) {
  const mission = db.missions.find((m) => m.id === id);
  if (!mission) throw new ApiError(404, "This mission doesn't exist or was removed.");
  return mission;
}

function assertHost(mission, user) {
  if (mission.hostId !== user.id) throw new ApiError(403, "Only the host can do that.");
}

function assertMember(mission, user) {
  if (!mission.memberIds.includes(user.id)) throw new ApiError(403, "Join this mission to see its chat.");
}

function toMessage(m) {
  const sender = m.senderId ? findUser(m.senderId) : null;
  return {
    id: m.id,
    missionId: m.missionId,
    type: m.type,
    text: m.text,
    imageUrl: null,
    sender: sender ? { id: sender.id, name: sender.name, avatarUrl: sender.avatarUrl ?? null } : null,
    createdAt: m.createdAt,
  };
}

function systemMessage(missionId, text) {
  const msg = { id: newId("msg"), missionId, type: "system", text, senderId: null, createdAt: nowIso() };
  db.messages.push(msg);
  emit("message:new", toMessage(msg));
}

function studyProfileDTO(p) {
  if (!p) return null;
  const { userId, ...rest } = p;
  return { id: `sp_${userId}`, exam: "", bio: "", isActive: true, availability: [], ...rest };
}

function scoreMatch(me, them, km) {
  let score = 0;
  const reasons = [];
  if (me.exam && them.exam && me.exam.toLowerCase() === them.exam.toLowerCase()) {
    score += 30;
    reasons.push(`Both preparing for ${them.exam}`);
  }
  const mine = new Set(me.subjects.map((s) => s.toLowerCase()));
  const shared = them.subjects.filter((s) => mine.has(s.toLowerCase()));
  if (shared.length) {
    score += Math.min(30, shared.length * 15);
    reasons.push(`Both studying ${shared.join(", ")}`);
  }
  if (me.level === them.level) {
    score += 15;
    reasons.push(`Same level (${them.level})`);
  }
  const mySlots = new Set(me.availability.flatMap((a) => a.slots.map((s) => `${a.day}-${s}`)));
  const overlap = them.availability.flatMap((a) => a.slots.map((s) => `${a.day}-${s}`)).filter((k) => mySlots.has(k)).length;
  if (overlap) {
    score += Math.min(15, overlap * 3);
    reasons.push(`${overlap} free time slot${overlap > 1 ? "s" : ""} in common`);
  }
  if (km != null) {
    score += km <= 2 ? 10 : km <= 5 ? 6 : km <= 10 ? 3 : 0;
    reasons.push(`${km} km away`);
  }
  return { score: Math.min(100, score), reasons };
}

/* ───────────────────────────── routes ───────────────────────────── */

const routes = [
  // ── Missions ──
  {
    method: "GET",
    path: "/missions",
    handler: ({ query, me }) => {
      const origin = query.lat ? { lat: Number(query.lat), lng: Number(query.lng) } : null;
      const q = (query.q || "").trim().toLowerCase();
      const maxKm = query.distance && query.distance !== "any" ? Number(query.distance) : null;
      const blocked = new Set(db.blocked);

      const items = db.missions
        .filter((m) => m.status !== "cancelled" && m.status !== "completed")
        .filter((m) => new Date(m.startsAt) > new Date(Date.now() - 1000 * 60 * 60 * 2))
        .filter((m) => !blocked.has(m.hostId))
        .filter((m) => !query.category || query.category === "all" || m.category === query.category)
        .filter((m) => matchesDate(m, query.date))
        .filter((m) => !q || `${m.title} ${m.description} ${m.location.area} ${m.tags.join(" ")}`.toLowerCase().includes(q))
        .map((m) => serializeMission(m, { me, origin }))
        .filter((m) => maxKm == null || m.distanceKm == null || m.distanceKm <= maxKm)
        .sort((a, b) => {
          if (a.urgent !== b.urgent) return a.urgent ? -1 : 1;
          if (a.distanceKm != null && b.distanceKm != null) return a.distanceKm - b.distanceKm;
          return new Date(a.startsAt) - new Date(b.startsAt);
        });

      return { items, total: items.length };
    },
  },
  {
    method: "GET",
    path: "/missions/mine",
    handler: ({ query, me }) => {
      const user = upsertMe(me);
      const cutoff = Date.now() - 2 * 60 * 60 * 1000;
      const upcoming = query.scope !== "past";
      const list = db.missions
        .filter((m) => m.memberIds.includes(user.id))
        .filter((m) => {
          const isUpcoming = new Date(m.startsAt).getTime() >= cutoff && !["completed", "cancelled"].includes(m.status);
          return upcoming ? isUpcoming : !isUpcoming;
        })
        .sort((a, b) => (upcoming ? 1 : -1) * (new Date(a.startsAt) - new Date(b.startsAt)))
        .map((m) => serializeMission(m, { me }));
      return { ...paginate(list, query), total: list.length };
    },
  },
  {
    method: "GET",
    path: "/missions/:id",
    handler: ({ params, query, me }) => {
      const mission = getMissionOr404(params.id);
      const origin = query.lat ? { lat: Number(query.lat), lng: Number(query.lng) } : null;
      return {
        ...serializeMission(mission, { me, origin }),
        members: mission.memberIds.map(findUser).filter(Boolean).map(publicUser),
        hasRated: Boolean(me && db.ratings.some((r) => r.missionId === mission.id && r.raterId === me.id)),
      };
    },
  },
  {
    method: "POST",
    path: "/missions",
    handler: ({ body, me }) => {
      const user = upsertMe(me);
      if (!body?.title || body.title.trim().length < 5) throw new ApiError(422, "Title needs at least 5 characters.");
      if (new Date(body.startsAt) <= new Date()) throw new ApiError(422, "Pick a future date.");
      const mission = {
        id: newId("m"),
        title: body.title.trim(),
        category: body.category,
        description: body.description?.trim() || "",
        location: { area: "", ...body.location },
        startsAt: new Date(body.startsAt).toISOString(),
        durationHours: Number(body.durationHours) || 1,
        spotsTotal: Number(body.spotsTotal) || 2,
        hostId: user.id,
        memberIds: [user.id],
        requirements: body.requirements || [],
        tags: body.tags || [],
        urgent: Boolean(body.urgent),
        study: body.study,
        images: body.images || [],
        coverImage: body.images?.[0],
        status: "upcoming",
        checkIns: [],
        createdAt: nowIso(),
      };
      db.missions.unshift(mission);
      user.stats.missionsHosted += 1;
      user.stats.missionsJoined += 1;
      systemMessage(mission.id, `${user.name.split(" ")[0]} created this mission. Say hi!`);
      evaluateBadges(user);
      persist();
      return serializeMission(mission, { me });
    },
  },
  {
    method: "PATCH",
    path: "/missions/:id",
    handler: ({ params, body, me }) => {
      const user = upsertMe(me);
      const mission = getMissionOr404(params.id);
      assertHost(mission, user);
      if (mission.status !== "upcoming") throw new ApiError(409, "Only upcoming missions can be edited.");
      if (body.spotsTotal != null && body.spotsTotal < mission.memberIds.length) {
        throw new ApiError(409, `${mission.memberIds.length} people already joined. Spots can't go below that.`);
      }
      Object.assign(mission, body);
      if (body.images) mission.coverImage = body.images[0];
      systemMessage(mission.id, "The host updated the mission details.");
      persist();
      return serializeMission(mission, { me });
    },
  },
  {
    method: "DELETE",
    path: "/missions/:id",
    handler: ({ params, body, me }) => {
      const user = upsertMe(me);
      const mission = getMissionOr404(params.id);
      assertHost(mission, user);
      if (mission.status === "cancelled") throw new ApiError(409, "This mission is already cancelled.");
      mission.status = "cancelled";
      mission.cancelledReason = body?.reason || null;
      systemMessage(mission.id, `The host cancelled this mission${body?.reason ? `: "${body.reason}"` : "."}`);
      persist();
      return serializeMission(mission, { me });
    },
  },
  {
    method: "POST",
    path: "/missions/:id/join",
    handler: ({ params, me }) => {
      const user = upsertMe(me);
      const mission = getMissionOr404(params.id);
      if (mission.status !== "upcoming") throw new ApiError(409, "This mission isn't open for joining anymore.");
      if (!mission.memberIds.includes(user.id)) {
        if (mission.memberIds.length >= mission.spotsTotal) throw new ApiError(409, "Sorry, this mission just filled up.");
        mission.memberIds.push(user.id);
        user.stats.missionsJoined += 1;
        systemMessage(mission.id, `${user.name.split(" ")[0]} joined the mission.`);
        persist();
      }
      return serializeMission(mission, { me });
    },
  },
  {
    method: "POST",
    path: "/missions/:id/leave",
    handler: ({ params, me }) => {
      const user = upsertMe(me);
      const mission = getMissionOr404(params.id);
      if (mission.hostId === user.id) throw new ApiError(409, "Hosts can't leave their own mission. Cancel it instead.");
      if (mission.memberIds.includes(user.id)) {
        mission.memberIds = mission.memberIds.filter((id) => id !== user.id);
        user.stats.missionsJoined = Math.max(0, user.stats.missionsJoined - 1);
        systemMessage(mission.id, `${user.name.split(" ")[0]} left the mission.`);
        persist();
      }
      return serializeMission(mission, { me });
    },
  },
  {
    method: "POST",
    path: "/missions/:id/check-in",
    handler: ({ params, body, me }) => {
      const user = upsertMe(me);
      const mission = getMissionOr404(params.id);
      assertMember(mission, user);
      if (mission.status === "cancelled") throw new ApiError(409, "This mission was cancelled.");
      if (mission.checkIns.includes(user.id)) throw new ApiError(409, "You've already checked in.");
      const start = new Date(mission.startsAt).getTime();
      const now = Date.now();
      if (now < start - CHECK_IN.beforeMin * 60000) throw new ApiError(409, `Check-in opens ${CHECK_IN.beforeMin} minutes before the start.`);
      if (now > start + CHECK_IN.afterMin * 60000) throw new ApiError(409, "Check-in for this mission has closed.");
      const meters = distanceKm(body, mission.location) * 1000;
      if (meters > CHECK_IN.radiusM) throw new ApiError(422, `You're about ${Math.round(meters)} m away. Get within ${CHECK_IN.radiusM} m to check in.`);
      mission.checkIns.push(user.id);
      user.stats.missionsCompleted += 1;
      user.stats.hoursContributed += mission.durationHours;
      evaluateBadges(user);
      persist();
      return serializeMission(mission, { me });
    },
  },
  {
    method: "POST",
    path: "/missions/:id/ratings",
    handler: ({ params, body, me }) => {
      const user = upsertMe(me);
      const mission = getMissionOr404(params.id);
      assertMember(mission, user);
      if (!hasEnded(mission)) throw new ApiError(409, "You can rate your crew after the mission ends.");
      for (const r of body.ratings) {
        if (r.rateeId === user.id) throw new ApiError(422, "You can't rate yourself.");
        if (db.ratings.some((x) => x.missionId === mission.id && x.raterId === user.id && x.rateeId === r.rateeId)) {
          throw new ApiError(409, "You've already rated this crew.");
        }
      }
      for (const r of body.ratings) db.ratings.push({ ...r, missionId: mission.id, raterId: user.id, createdAt: nowIso() });
      persist();
      return null;
    },
  },

  // ── Chat ──
  {
    method: "GET",
    path: "/missions/:id/messages",
    handler: ({ params, query, me }) => {
      const user = upsertMe(me);
      const mission = getMissionOr404(params.id);
      assertMember(mission, user);
      const limit = Number(query.limit) || 30;
      let list = db.messages.filter((m) => m.missionId === mission.id && !m.deleted && !db.blocked.includes(m.senderId));
      if (query.before) {
        const idx = list.findIndex((m) => m.id === query.before);
        list = idx === -1 ? [] : list.slice(0, idx);
      }
      const hasMore = list.length > limit;
      const items = list.slice(-limit).map(toMessage);
      return { items, meta: { nextCursor: hasMore ? items[0].id : null, hasMore } };
    },
  },
  {
    // Mock-only: the real backend receives messages over Socket.io ("message:send").
    method: "POST",
    path: "/missions/:id/messages",
    handler: ({ params, body, me }) => {
      const user = upsertMe(me);
      const mission = getMissionOr404(params.id);
      assertMember(mission, user);
      const text = String(body?.text ?? "").trim();
      if (!text) throw new ApiError(422, "Message is empty");
      const msg = { id: newId("msg"), missionId: mission.id, type: "text", text, senderId: user.id, createdAt: nowIso() };
      db.messages.push(msg);
      persist();
      const dto = toMessage(msg);
      emit("message:new", dto);
      return dto;
    },
  },
  {
    method: "DELETE",
    path: "/messages/:id",
    handler: ({ params, me }) => {
      const user = upsertMe(me);
      const msg = db.messages.find((m) => m.id === params.id);
      if (!msg || msg.deleted) throw new ApiError(404, "Message not found");
      if (msg.senderId !== user.id) throw new ApiError(403, "You can only delete your own messages.");
      msg.deleted = true;
      persist();
      emit("message:deleted", { id: msg.id, missionId: msg.missionId });
      return null;
    },
  },

  // ── Users ──
  {
    method: "GET",
    path: "/users/me",
    handler: ({ me }) => {
      const user = upsertMe(me);
      return { ...user, reliability: { average: user.reliability, count: user.ratingsCount }, blockedUsers: db.blocked };
    },
  },
  {
    method: "PATCH",
    path: "/users/me",
    handler: ({ body, me }) => {
      const user = upsertMe(me);
      for (const key of ["bio", "city", "homeLocation"]) if (key in body) user[key] = body[key];
      persist();
      return { ...user, reliability: { average: user.reliability, count: user.ratingsCount }, blockedUsers: db.blocked };
    },
  },
  {
    method: "GET",
    path: "/users/me/stats",
    handler: ({ me }) => {
      const user = upsertMe(me);
      const byCat = {};
      for (const m of db.missions.filter((x) => x.checkIns?.includes(user.id) && x.status !== "cancelled")) {
        byCat[m.category] ??= { category: m.category, count: 0, hours: 0 };
        byCat[m.category].count += 1;
        byCat[m.category].hours += m.durationHours;
      }
      return {
        ...user.stats,
        reliability: user.reliability,
        ratingsCount: user.ratingsCount,
        badges: user.badges,
        byCategory: Object.values(byCat).sort((a, b) => b.count - a.count),
      };
    },
  },
  {
    method: "GET",
    path: "/users/:id",
    handler: ({ params, me }) => {
      upsertMe(me);
      const user = findUser(params.id);
      if (!user || db.blocked.includes(user.id)) throw new ApiError(404, "User not found");
      const { noShows, ...stats } = user.stats ?? {};
      return { ...publicUser(user), joinedAt: user.joinedAt, ratingsCount: user.ratingsCount ?? 0, stats, badges: user.badges ?? [] };
    },
  },
  {
    method: "GET",
    path: "/users/:id/ratings",
    handler: ({ params, query }) => {
      const list = db.ratings
        .filter((r) => r.rateeId === params.id)
        .reverse()
        .map((r, i) => {
          const m = db.missions.find((x) => x.id === r.missionId);
          return { id: `r_${i}`, score: r.score, showedUp: r.showedUp, comment: r.comment ?? "", mission: m ? { id: m.id, title: m.title, category: m.category } : null, createdAt: r.createdAt };
        });
      return paginate(list, query);
    },
  },
  {
    method: "POST",
    path: "/users/:id/block",
    handler: ({ params, me }) => {
      const user = upsertMe(me);
      if (params.id === user.id) throw new ApiError(400, "You can't block yourself.");
      if (!db.blocked.includes(params.id)) db.blocked.push(params.id);
      persist();
      return { ok: true };
    },
  },
  {
    method: "DELETE",
    path: "/users/:id/block",
    handler: ({ params, me }) => {
      upsertMe(me);
      db.blocked = db.blocked.filter((id) => id !== params.id);
      persist();
      return { ok: true };
    },
  },

  // ── Notifications ──
  {
    method: "GET",
    path: "/notifications",
    handler: ({ query, me }) => {
      const user = upsertMe(me);
      const mine = db.notifications.filter((n) => n.userId === user.id);
      return { ...paginate(mine.map(toNotification), query), unreadCount: mine.filter((n) => !n.read).length };
    },
  },
  {
    method: "PATCH",
    path: "/notifications/read-all",
    handler: ({ me }) => {
      const user = upsertMe(me);
      db.notifications.forEach((n) => n.userId === user.id && (n.read = true));
      persist();
      return null;
    },
  },
  {
    method: "PATCH",
    path: "/notifications/:id/read",
    handler: ({ params, me }) => {
      const user = upsertMe(me);
      const n = db.notifications.find((x) => x.id === params.id && x.userId === user.id);
      if (!n) throw new ApiError(404, "Notification not found");
      n.read = true;
      persist();
      return null;
    },
  },

  // ── Study mates ──
  {
    method: "GET",
    path: "/study/profile",
    handler: ({ me }) => {
      const user = upsertMe(me);
      return studyProfileDTO(db.studyProfiles.find((p) => p.userId === user.id));
    },
  },
  {
    method: "PUT",
    path: "/study/profile",
    handler: ({ body, me }) => {
      const user = upsertMe(me);
      if (!body.subjects?.length) throw new ApiError(422, "Add at least one subject.");
      if (body.mode === "in_person" && !body.location) throw new ApiError(422, "Add your location to study in person.");
      const profile = { userId: user.id, isActive: true, ...body, updatedAt: nowIso() };
      db.studyProfiles = db.studyProfiles.filter((p) => p.userId !== user.id).concat(profile);
      persist();
      return studyProfileDTO(profile);
    },
  },
  {
    method: "GET",
    path: "/study/matches",
    handler: ({ query, me }) => {
      const user = upsertMe(me);
      const mine = db.studyProfiles.find((p) => p.userId === user.id);
      if (!mine) throw new ApiError(400, "Create your study profile first.");
      const filters = {
        ...mine,
        subjects: query.subject ? [query.subject] : mine.subjects,
        exam: query.exam ?? mine.exam,
        level: query.level ?? mine.level,
      };
      const maxKm = query.distance === "any" ? Infinity : Number(query.distance ?? 10);
      const lower = new Set(filters.subjects.map((s) => s.toLowerCase()));
      const scored = [];
      for (const them of db.studyProfiles) {
        if (them.userId === user.id || them.isActive === false || db.blocked.includes(them.userId)) continue;
        const sameTopic = them.subjects.some((s) => lower.has(s.toLowerCase())) || (filters.exam && filters.exam.toLowerCase() === them.exam?.toLowerCase());
        if (!sameTopic) continue;
        const bothInPerson = filters.mode !== "online" && them.mode !== "online";
        const km = bothInPerson && filters.location && them.location ? Math.round(distanceKm(filters.location, them.location) * 10) / 10 : null;
        if (filters.mode === "in_person" && (!bothInPerson || km == null || km > maxKm)) continue;
        if (filters.mode === "online" && them.mode === "in_person") continue;
        const { score, reasons } = scoreMatch(filters, { availability: [], exam: "", ...them }, km);
        scored.push({ user: publicUser(findUser(them.userId)), profile: studyProfileDTO(them), score, reasons, distanceKm: km });
      }
      scored.sort((a, b) => b.score - a.score);
      return paginate(scored, query);
    },
  },

  // ── Uploads ──
  {
    method: "POST",
    path: "/uploads/image",
    handler: ({ body, me }) => {
      upsertMe(me);
      const file = body?.get?.("image");
      if (!file) throw new ApiError(400, "Please choose an image.");
      if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) throw new ApiError(400, "Only JPG, PNG or WebP images are allowed.");
      if (file.size > 5 * 1024 * 1024) throw new ApiError(413, "That image is too large. The limit is 5 MB.");
      // Mock only: a blob URL lives until the tab is closed, which is fine for trying the flow.
      return { url: URL.createObjectURL(file), publicId: newId("mock"), width: null, height: null };
    },
  },

  // ── Safety ──
  {
    method: "POST",
    path: "/reports",
    handler: ({ body, me }) => {
      const user = upsertMe(me);
      db.reports.push({ ...body, reporterId: user.id, createdAt: nowIso() });
      persist();
      return { ok: true };
    },
  },
];

function matchRoute(method, pathname) {
  for (const route of routes) {
    if (route.method !== method) continue;
    const keys = [];
    const pattern = new RegExp(
      "^" + route.path.replace(/:(\w+)/g, (_, key) => (keys.push(key), "([^/]+)")) + "/?$"
    );
    const match = pathname.match(pattern);
    if (match) {
      const params = Object.fromEntries(keys.map((k, i) => [k, decodeURIComponent(match[i + 1])]));
      return { route, params };
    }
  }
  return null;
}

export async function mockRequest({ method, path, query, body, me }) {
  await delay();
  const found = matchRoute(method, path);
  if (!found) throw new ApiError(404, `Mock route not found: ${method} ${path}`);
  // Return a deep copy so callers can't mutate the mock DB by accident.
  const result = found.route.handler({ params: found.params, query, body: body ?? {}, me });
  return result == null ? null : structuredClone(result);
}
