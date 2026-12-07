/**
 * controllers/webhook.controller.js — receives Clerk events (user.created,
 * user.updated, user.deleted) and keeps our MongoDB users in sync.
 *
 * Connects to: svix (signature verification), config/env.js (signing secret),
 * services/user.service.js (upsertFromClerk, softDeleteByClerkId).
 * Used by: routes/webhook.routes.js (mounted in app.js BEFORE express.json()).
 *
 * Setup: Clerk dashboard → Configure → Webhooks → Add endpoint
 *   URL: https://<your-public-url>/api/webhooks/clerk
 *   Events: user.created, user.updated, user.deleted
 *   For local dev, expose localhost with ngrok (search: "ngrok http 5000").
 */
import { Webhook } from "svix";
import { env } from "../config/env.js";
import { ApiError } from "../utils/ApiError.js";
import { upsertFromClerk, softDeleteByClerkId } from "../services/user.service.js";

export async function handleClerkWebhook(req, res) {
  // 1. svix signs every request with these three headers.
  const headers = {
    "svix-id": req.get("svix-id"),
    "svix-timestamp": req.get("svix-timestamp"),
    "svix-signature": req.get("svix-signature"),
  };
  if (!headers["svix-id"] || !headers["svix-timestamp"] || !headers["svix-signature"]) {
    throw ApiError.badRequest("Missing svix headers");
  }

  // 2. Verify the signature against the RAW body (a Buffer, thanks to express.raw()).
  //    Never skip this: without it anyone could POST fake "user.created" events.
  const wh = new Webhook(env.CLERK_WEBHOOK_SIGNING_SECRET);
  try {
    // svix v2: verify() only checks the signature (it throws if it's wrong) and returns
    // nothing. (v1 returned the parsed event — code written for v1 crashes here.)
    wh.verify(req.body, headers);
  } catch {
    throw ApiError.badRequest("Invalid signature");
  }

  // Only parse AFTER verifying: the bytes are now known to come from Clerk.
  let evt;
  try {
    evt = JSON.parse(Buffer.isBuffer(req.body) ? req.body.toString("utf8") : String(req.body));
  } catch {
    throw ApiError.badRequest("Invalid JSON payload");
  }

  // 3. Apply the event. Unknown event types are ignored.
  switch (evt.type) {
    case "user.created":
    case "user.updated":
      await upsertFromClerk(evt.data);
      break;
    case "user.deleted":
      if (evt.data?.id) await softDeleteByClerkId(evt.data.id);
      break;
    default:
      break;
  }

  // 4. Reply fast with a 2xx, or Clerk will retry.
  res.status(200).json({ success: true });
}
