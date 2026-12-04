/**
 * utils/pagination.js — turns ?page=2&limit=20 into skip/limit numbers,
 * and builds the `meta` object for responses.
 *
 * Connects to: config/constants.js (PAGINATION), used by services/ that list
 * things (missions, notifications, reports, study matches).
 * Chat history uses CURSOR pagination instead — see services/chat.service.js.
 */
import { PAGINATION } from "../config/constants.js";

export function getPagination(query = {}) {
  const page = Math.max(1, Math.floor(Number(query.page)) || 1);
  // Always cap `limit`, or someone could ask for ?limit=1000000.
  const requested = Math.floor(Number(query.limit)) || PAGINATION.DEFAULT_LIMIT;
  const limit = Math.min(Math.max(requested, 1), PAGINATION.MAX_LIMIT);
  return { page, limit, skip: (page - 1) * limit };
}

export function buildMeta({ page, limit, total }) {
  return {
    page,
    limit,
    total,
    totalPages: Math.ceil(total / limit),
    hasMore: page * limit < total,
  };
}
