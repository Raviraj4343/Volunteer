import { api } from "./client";

export { api, isMockApi, setApiSession, getSessionToken, API_ORIGIN } from "./client";
export { ApiError, getErrorMessage } from "./errors";

// Resource-level API functions. Components never call fetch directly —
// they go through these (usually via a TanStack Query hook).
// Every path here matches a route in backend/src/routes/*.js.

export const missionsApi = {
  list: (filters) => api.get("/missions", filters),
  mine: ({ scope = "upcoming", page, limit } = {}) => api.list("/missions/mine", { scope, page, limit }),
  get: (id, origin) => api.get(`/missions/${id}`, origin),
  create: (data) => api.post("/missions", data),
  update: (id, data) => api.patch(`/missions/${id}`, data),
  cancel: (id, reason) => api.delete(`/missions/${id}`, reason ? { reason } : undefined),
  join: (id) => api.post(`/missions/${id}/join`),
  leave: (id) => api.post(`/missions/${id}/leave`),
  checkIn: (id, { lat, lng }) => api.post(`/missions/${id}/check-in`, { lat, lng }),
  rate: (id, ratings) => api.post(`/missions/${id}/ratings`, { ratings }),
};

export const chatApi = {
  history: (missionId, { before, limit } = {}) => api.list(`/missions/${missionId}/messages`, { before, limit }),
  deleteMessage: (messageId) => api.delete(`/messages/${messageId}`),
  // Mock mode only: the real backend receives messages over Socket.io ("message:send").
  sendMock: (missionId, text) => api.post(`/missions/${missionId}/messages`, { text }),
};

export const usersApi = {
  me: () => api.get("/users/me"),
  updateMe: (data) => api.patch("/users/me", data),
  myStats: () => api.get("/users/me/stats"),
  get: (id) => api.get(`/users/${id}`),
  ratings: (id, { page, limit } = {}) => api.list(`/users/${id}/ratings`, { page, limit }),
  block: (id) => api.post(`/users/${id}/block`),
  unblock: (id) => api.delete(`/users/${id}/block`),
};

export const notificationsApi = {
  list: ({ page, limit } = {}) => api.list("/notifications", { page, limit }),
  markRead: (id) => api.patch(`/notifications/${id}/read`),
  markAllRead: () => api.patch("/notifications/read-all"),
};

export const studyApi = {
  getProfile: () => api.get("/study/profile"),
  saveProfile: (data) => api.put("/study/profile", data),
  matches: (query) => api.list("/study/matches", query),
};

export const uploadsApi = {
  image: (file) => {
    const form = new FormData();
    form.append("image", file);
    return api.post("/uploads/image", form);
  },
};

export const safetyApi = {
  report: ({ targetType, targetId, reason, details }) =>
    api.post("/reports", { targetType, targetId, reason, details }),
  blockUser: (userId) => usersApi.block(userId),
};
