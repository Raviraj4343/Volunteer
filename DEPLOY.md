# Deploying Volunteer

Both the API and the website deploy from this repo using [render.yaml](render.yaml), a Render Blueprint.
Budget about 30 minutes the first time.

## 1. Before you start

| You need | Where |
|---|---|
| A MongoDB Atlas cluster | You already have one. Use a **separate database name** for production, e.g. `.../volunteer_prod?...` |
| Clerk keys | Clerk dashboard → API Keys. Development keys (`pk_test_…`) work for a demo. For real users, create a **production instance** (it needs your own domain). |
| Cloudinary keys | The same ones as in `backend/.env` |
| A GitHub repo | Push `main` first: Render deploys from GitHub |

## 2. Create both services

1. Go to [render.com](https://render.com), then **New → Blueprint**, and pick this repo.
2. Render finds `volunteer-api` and `volunteer-web` and asks for every secret:
   - **volunteer-api:** `MONGODB_URI`, `CLERK_PUBLISHABLE_KEY`, `CLERK_SECRET_KEY`, the three `CLOUDINARY_*` values.
     - Set `CLIENT_URLS` to `https://volunteer-web.onrender.com` (the website URL Render shows; fix it later if it differs).
     - For `CLERK_WEBHOOK_SIGNING_SECRET`, type anything for now. Step 3 gives you the real one.
   - **volunteer-web:**
     - `VITE_API_BASE_URL` = `https://volunteer-api.onrender.com/api`
     - `VITE_CLERK_PUBLISHABLE_KEY` = the same publishable key as above.
3. Click **Apply**.
   - The API deploy will **fail** at first, and that's on purpose: in production the server refuses to start with a placeholder webhook secret. Continue with step 3.

## 3. Clerk webhook (production)

1. In Clerk, go to **Configure → Webhooks → Add endpoint**.
2. Set the URL to `https://volunteer-api.onrender.com/api/webhooks/clerk`.
3. Subscribe to the events `user.created`, `user.updated` and `user.deleted`.
4. Copy the endpoint's **Signing Secret** (`whsec_…`) into the API's `CLERK_WEBHOOK_SIGNING_SECRET` on Render, then **Manual Deploy**.
5. In Clerk, go to **Configure → Domains / Paths** (the name depends on your dashboard version). Make sure the sign-in and sign-up URLs point at your website.

> Don't reuse the ngrok/development endpoint's secret. Each endpoint has its own.

## 4. Create the database indexes (once)

In production `autoIndex` is off (see `backend/src/config/db.js`), so a new database has no indexes. Without the 2dsphere index, "missions near me" fails.

To create them, open Render → `volunteer-api` → **Shell**, then run:

```
npm run sync-indexes
```

Run it again whenever you add or change an index in `src/models`.

## 5. Lock down Atlas

Go to Atlas → **Network Access**:
1. Remove `0.0.0.0/0`.
2. Add Render's **outbound IP addresses**, listed under `volunteer-api` → Connect → Outbound.
   - Free Render instances share IPs that can change. If connections start failing, check this list first.

## 6. Smoke test

- [ ] `https://volunteer-api.onrender.com/api/health` → `{"success":true,...}`
- [ ] Open the website, sign up, and land on Home. Your user appears in Atlas → `users`, created by the webhook.
- [ ] Create a mission with a cover photo.
- [ ] Join it from a second account (use a private window). The host gets a notification **live**.
- [ ] Chat between the two accounts: messages and "is typing" arrive live.
- [ ] Optional: set `role: "admin"` on your user in Atlas, then `GET /api/admin/stats` → 200.

## Good to know

- **Free instances sleep** after 15 minutes without traffic. The first request after that takes about a minute. A paid instance, or an uptime pinger on `/api/health`, avoids this.
- **`VITE_*` values are baked in at build time.** After changing one, redeploy `volunteer-web`.
- **Map tiles:** the default is OpenStreetMap's free tiles, which suit light traffic only. For a real launch, set `VITE_MAP_TILE_URL` to a provider with a key (see `frontend/.env.example`).
- **Several frontend URLs** (e.g. a custom domain plus the onrender.com one): separate them with commas in `CLIENT_URLS`. Each must be `https://`, or the server won't start.
- **Clerk development keys in production** work, but the server logs a warning and Clerk shows a "Development mode" badge.
