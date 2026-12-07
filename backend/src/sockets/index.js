/**
 * sockets/index.js — creates the Socket.io server, authenticates every
 * connection with Clerk, and registers event handlers.
 *
 * Rooms used in this app:
 *   `user:<userId>`       → personal room (notifications to all of a user's tabs)
 *   `mission:<missionId>` → one room per mission group chat
 *
 * Connects to: server.js (initSocket(server)), config/env.js (CLIENT_URLS for CORS),
 * @clerk/express (verifyToken), models/User.js, sockets/chat.socket.js,
 * services/notification.service.js (uses getIO() to push notifications).
 */
import { Server } from "socket.io";
import { verifyToken } from "@clerk/express";
import { env } from "../config/env.js";
import { User } from "../models/User.js";
import { findOrCreateFromClerk } from "../services/user.service.js";
import { registerChatHandlers } from "./chat.socket.js";

let io = null;

/** Lets services emit events without passing `io` around. Returns null before init. */
export function getIO() {
  return io;
}

/**
 * Socket.io middleware: runs once per connection, BEFORE "connection".
 * Express middleware (requireUser) does NOT run for sockets, so this is its socket twin.
 * The frontend connects with: io(URL, { auth: async (cb) => cb({ token: await getToken() }) })
 */
export async function authenticateSocket(socket, next) {
  try {
    const token = socket.handshake.auth?.token;
    if (!token) return next(new Error("unauthorized"));

    // Checks the signature and expiry of the Clerk session token. payload.sub = Clerk user id.
    const payload = await verifyToken(token, { secretKey: env.CLERK_SECRET_KEY });

    let user = await User.findOne({ clerkId: payload.sub });
    if (!user) user = await findOrCreateFromClerk(payload.sub);
    if (!user || user.deletedAt || user.isBanned) return next(new Error("unauthorized"));

    socket.data.user = { _id: user._id, name: user.name, avatarUrl: user.avatarUrl, role: user.role };
    next();
  } catch {
    next(new Error("unauthorized"));
  }
}

/** Handlers for one connected (already authenticated) socket. */
export function onConnection(socket) {
  // Personal room: notifications reach every tab this user has open.
  socket.join(`user:${socket.data.user._id}`);
  registerChatHandlers(io, socket);
}

export function initSocket(httpServer) {
  io = new Server(httpServer, { cors: { origin: env.CLIENT_URLS, credentials: true } });
  io.use(authenticateSocket);
  io.on("connection", onConnection);
  return io;
}

/** Lets tests (or a second server) plug in their own io instance. */
export function setIO(instance) {
  io = instance;
}
