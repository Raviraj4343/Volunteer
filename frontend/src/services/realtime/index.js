import { API_ORIGIN, isMockApi, getSessionToken, chatApi, ApiError } from "@/services/api";
import { emit, on } from "./bus";

export { on } from "./bus";

// Events the backend pushes (see backend/src/sockets + services). Each one is
// re-emitted on the local bus, so components never touch the socket directly.
const FORWARDED_EVENTS = ["message:new", "message:deleted", "typing", "notification:new", "mission:updated"];

let socket = null;
let connecting = false; // socket.io-client is still downloading
let stopped = false; // disconnect was requested (e.g. sign-out, or StrictMode's test unmount)
const openChats = new Set(); // rooms to re-join after a reconnect

/** Connect once the user is signed in. Safe to call more than once. */
export async function connectRealtime() {
  stopped = false; // set first: a reconnect while the first call is still loading must win
  if (isMockApi || socket || connecting) return;
  connecting = true;
  // socket.io-client is only downloaded once a signed-in user opens the app.
  const { io } = await import("socket.io-client");
  connecting = false;
  if (socket || stopped) return; // disconnected (or connected elsewhere) while loading

  socket = io(API_ORIGIN, {
    // A function, so every (re)connect sends a fresh Clerk token (they expire after ~60 s).
    auth: async (cb) => cb({ token: await getSessionToken() }),
    transports: ["websocket", "polling"],
  });

  FORWARDED_EVENTS.forEach((event) => socket.on(event, (payload) => emit(event, payload)));

  socket.on("connect", () => {
    emit("realtime:status", "connected");
    // Socket.io forgets rooms on reconnect: join the open chats again.
    openChats.forEach((missionId) => socket.emit("chat:join", { missionId }, () => {}));
  });
  socket.on("disconnect", () => emit("realtime:status", "disconnected"));
  socket.on("connect_error", () => emit("realtime:status", "disconnected"));
}

export function disconnectRealtime() {
  stopped = true;
  socket?.disconnect();
  socket = null;
  openChats.clear();
}

/** Emit with an acknowledgement, as a promise. Times out so the UI never hangs. */
function request(event, payload, timeoutMs = 8000) {
  return new Promise((resolve, reject) => {
    if (!socket) return reject(new ApiError(503, "Not connected. Check your connection and try again."));
    socket.timeout(timeoutMs).emit(event, payload, (err, res) => {
      if (err) return reject(new ApiError(504, "The server didn't respond. Try again."));
      if (!res?.ok) return reject(new ApiError(400, res?.message || "Something went wrong."));
      resolve(res);
    });
  });
}

export async function joinChat(missionId) {
  openChats.add(missionId);
  if (isMockApi) return;
  await request("chat:join", { missionId });
}

export function leaveChat(missionId) {
  openChats.delete(missionId);
  if (!isMockApi) socket?.emit("chat:leave", { missionId });
}

/** Sends a message. Resolves with the saved message (which carries back `clientId`). */
export async function sendChatMessage({ missionId, text, clientId }) {
  if (isMockApi) {
    const message = await chatApi.sendMock(missionId, text);
    return { ...message, clientId };
  }
  const res = await request("message:send", { missionId, text, clientId });
  return res.message;
}

export function sendTyping(missionId, isTyping) {
  if (!isMockApi) socket?.emit("typing", { missionId, isTyping });
}

export const realtime = { on, connect: connectRealtime, disconnect: disconnectRealtime };
