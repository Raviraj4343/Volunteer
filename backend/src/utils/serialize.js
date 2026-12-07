/**
 * utils/serialize.js — shapes database documents into exactly what the
 * frontend expects (field names, computed fields, no private data).
 *
 * Connects to: services/mission.service.js, services/user.service.js.
 * The target shapes are defined by the mock API — read these first:
 *   frontend/src/services/api/mock/adapter.js → publicUser(), serializeMission()
 *
 * Mission shape the frontend uses:
 *   { id, title, category, description, location: { name, area, city, lat, lng },
 *     startsAt, durationHours, spotsTotal, requirements, tags, urgent, study,
 *     host, membersCount, membersPreview[4], spotsLeft, distanceKm,
 *     isMember, isHost, members? (details page only) }
 */

import { fromPoint } from "./geo.js";

/** "id as a string", whether we got a populated document or a bare ObjectId. */
export const idOf = (value) => (value == null ? null : String(value._id ?? value));

export function toPublicUser(user) {
  // Only safe fields. NEVER email, clerkId, blockedUsers or role.
  if (!user || !user._id) return null;
  return {
    id: idOf(user),
    name: user.name,
    avatarUrl: user.avatarUrl ?? null,
    city: user.city ?? "",
    bio: user.bio ?? "",
    // The frontend shows reliability as one number (e.g. 4.8).
    reliability: user.reliability?.average ?? 5,
  };
}

/**
 * @param mission  a lean mission (plain object). `host` must be populated.
 *                 `members` may be populated users or bare ids.
 * @param options.previewUsers  populated users for membersPreview, when `members` holds ids only
 */
export function toMissionDTO(
  mission,
  { viewerId, distanceKm = null, includeMembers = false, previewUsers } = {}
) {
  const members = mission.members ?? [];
  const memberIds = members.map(idOf);
  const viewer = viewerId ? String(viewerId) : null;
  // ObjectId === ObjectId is always false, so compare strings.
  const hostId = idOf(mission.host);

  const populated = members.filter((m) => m && m.name !== undefined);
  const preview = previewUsers ?? populated.slice(0, 4);

  // Older missions only have coverImage; newer ones keep every photo in images (first = cover).
  const photo = (i) => ({ url: i.url, publicId: i.publicId });
  const images = mission.images?.length
    ? mission.images.map(photo)
    : mission.coverImage?.url
      ? [photo(mission.coverImage)]
      : [];

  const { lat = null, lng = null } = fromPoint(mission.location?.point) ?? {};

  const dto = {
    id: idOf(mission),
    title: mission.title,
    category: mission.category,
    description: mission.description ?? "",
    location: {
      name: mission.location?.name,
      area: mission.location?.area ?? "",
      city: mission.location?.city,
      lat,
      lng,
    },
    startsAt: mission.startsAt,
    durationHours: mission.durationHours,
    spotsTotal: mission.spotsTotal,
    requirements: mission.requirements ?? [],
    tags: mission.tags ?? [],
    urgent: Boolean(mission.urgent),
    study: mission.study?.subject ? mission.study : undefined,
    images,
    coverImage: images[0],
    status: mission.status,
    cancelledReason: mission.cancelledReason ?? null,
    createdAt: mission.createdAt,
    host: toPublicUser(mission.host),
    membersCount: memberIds.length,
    membersPreview: preview.map(toPublicUser).filter(Boolean),
    spotsLeft: Math.max(mission.spotsTotal - memberIds.length, 0),
    distanceKm,
    isMember: viewer ? memberIds.includes(viewer) : false,
    isHost: viewer ? hostId === viewer : false,
    isCheckedIn: viewer ? (mission.checkIns ?? []).some((c) => idOf(c.user) === viewer) : false,
  };

  if (includeMembers) dto.members = populated.map(toPublicUser).filter(Boolean);
  return dto;
}

/** Chat message as the frontend sees it. `sender` must be populated (null for system messages). */
export function toMessageDTO(message) {
  const sender = message.sender && message.sender._id ? message.sender : null;
  return {
    id: idOf(message),
    missionId: idOf(message.mission),
    type: message.type,
    text: message.text ?? "",
    imageUrl: message.imageUrl ?? null,
    sender: sender ? { id: idOf(sender), name: sender.name, avatarUrl: sender.avatarUrl ?? null } : null,
    createdAt: message.createdAt,
  };
}

/** Notification as the frontend sees it. `actor` may be populated, a bare id, or null. */
export function toNotificationDTO(n) {
  const actor = n.actor && n.actor.name !== undefined ? n.actor : null;
  return {
    id: idOf(n),
    type: n.type,
    title: n.title,
    body: n.body ?? "",
    link: n.link ?? "",
    actor: actor ? { id: idOf(actor), name: actor.name, avatarUrl: actor.avatarUrl ?? null } : null,
    read: Boolean(n.readAt),
    createdAt: n.createdAt,
  };
}
