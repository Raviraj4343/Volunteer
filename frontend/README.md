# Volunteer — frontend

React 19 (Vite) · React Router · TanStack Query · Tailwind CSS v4 + shadcn/ui · Clerk · Leaflet · Socket.io client

For the whole project (backend, API, deployment), see the [root README](../README.md).

## Run it

```bash
cd frontend
npm install
cp .env.example .env    # paste your Clerk publishable key
npm run dev             # http://localhost:5173
```

In the Clerk dashboard, turn on **Email** (and optionally **Google**) sign-in.

| Variable | Purpose |
|---|---|
| `VITE_CLERK_PUBLISHABLE_KEY` | Required |
| `VITE_API_BASE_URL` | e.g. `http://localhost:5000/api`. Leave it **empty to use the mock API** |
| `VITE_MAP_TILE_URL` / `VITE_MAP_ATTRIBUTION` | Optional map tile provider. The default is OpenStreetMap, which suits development and light traffic. |

`VITE_*` values are baked in at build time, so restart `npm run dev` or rebuild after changing them.

## Mock API vs. the real backend

All data goes through `src/services/api`. Components never call `fetch` themselves.

- **`VITE_API_BASE_URL` empty:** requests are answered by `src/services/api/mock`. It covers every backend endpoint with seeded data stored in localStorage and a simulated delay, so the whole app works without the backend.
  - New users get one finished mission, so rating your crew can be tried too.
  - To reset, delete the `volunteer.mockdb.v2` key in localStorage.
  - The mock code is downloaded only in mock mode and never ships to real-API users.
- **`VITE_API_BASE_URL` set:** requests go to the backend with `Authorization: Bearer <Clerk session token>`. Live updates (chat, typing, notifications) use Socket.io, which is downloaded only after sign-in.

Live events arrive through one small event bus (`src/services/realtime/bus.js`). Socket.io events in real mode and mock events in mock mode land in the same place, so components subscribe the same way in both modes.

## Screens

| Route | Screen |
|---|---|
| `/` | Landing page (signed out) |
| `/sign-in`, `/sign-up` | Clerk auth |
| `/home` | Explore: list + map, filters, search |
| `/missions/:id` | Mission details: join, leave, chat, check-in, rate your crew, host edit/cancel, report/block |
| `/create`, `/missions/:id/edit` | 4-step create/edit form (draft kept in sessionStorage) |
| `/chats`, `/chats/:missionId` | Group chats (two panes on desktop) |
| `/notifications` | Notifications, mark as read |
| `/profile` | Your impact, badges, missions, feedback, edit profile |
| `/users/:id` | Someone else's public profile |
| `/study` | Study profile + study-mate matches |

Each screen is lazy-loaded as its own chunk. Only the landing page is in the main bundle.

## Structure

```
src/
  app/              providers (Clerk, TanStack Query, toasts) and lazy routes
  assets/           logo
  components/
    ui/             shadcn/ui primitives (button, dialog, dropdown-menu…)
    common/         app-wide pieces (Logo, PageHeader, EmptyState, ErrorState, UserAvatar…)
    layout/         AppLayout, Sidebar (desktop), BottomNav (mobile)
  config/           categories, filter options, default location, map tiles
  features/
    auth/           Clerk pages, route guards, API token bridge
    landing/        signed-out landing page
    missions/       Home, mission details, cards, map, check-in/rating/cancel actions, hooks
    create/         create/edit mission form, map location picker, form controls
    chat/           chat list, chat room, message/typing hooks
    notifications/  notifications page, unread count, realtime bridge
    profile/        my profile, public profile, stats/badges/ratings, edit dialog
    study/          study profile form, matches
    safety/         report + block dialogs
  hooks/            generic hooks (debounce, user location + browser geolocation)
  lib/              utils, formatting, geo
  services/
    api/            API client, resource functions, mock adapter + seed data
    realtime/       Socket.io connection + in-app event bus
```

## Conventions

- **Server state** lives in TanStack Query hooks inside each feature (`features/*/hooks`). Mutations invalidate or patch the cache; chat uses optimistic "sending…" messages.
- **Your own user id:** to check whether something is yours, compare with `useMe().data.id` (our database id), **not** the Clerk user id.
- **Forms** check the same rules as the backend's Zod validators, and server `422` field errors are mapped back onto the matching inputs.
- **Light / dark mode:** colours are CSS variables in `src/index.css` (`:root` for light, `.dark` for dark), so components use tokens like `bg-card` and `text-muted-foreground` and switch automatically. Don't hard-code colours; for a one-off dark tweak use the `dark:` variant. The choice (Light, Dark or System) is kept by `src/lib/theme.js` (`useTheme()`), and a small script in `index.html` applies it before the first paint so there's no flash. Clerk's colours live in `features/auth/clerkAppearance.js`.
- **Accessibility:** every control has a label, toggles use proper roles (`radio`, `switch`, `tab`), and errors are announced with `role="alert"`.
