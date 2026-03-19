# Habit Journal — Claude Instructions

## What this project is

A personal PWA (Progressive Web App) — a daily habit tracker and journal that lives on your iPhone home screen. Built with plain HTML/CSS/JS, no build step required. Hosted on Netlify, with Supabase handling the database and magic-link authentication.

## Stack

| Layer | Technology |
|-------|-----------|
| Frontend | Vanilla HTML/CSS/JS (ES modules, no bundler) |
| Auth + Database | Supabase (free tier) |
| Hosting | Netlify (free tier, drag-and-drop deploy) |
| Charts | Chart.js v4 (CDN) |
| Fonts | Google Fonts CDN (Caveat, Lora, Courier Prime) |

## File structure

```
Journal/
├── index.html              # App shell, import map, PWA meta tags
├── manifest.json           # PWA manifest (icons, display: standalone)
├── sw.js                   # Service worker — cache-first for shell, network-first for API
├── _redirects              # Netlify rule: serve index.html for all routes
├── schema.sql              # Supabase DB schema (run once in SQL editor)
├── CLAUDE.md               # This file
├── css/
│   ├── base.css            # Design tokens (CSS variables), reset, typography
│   ├── layout.css          # Shell, nav bar, page containers
│   ├── components.css      # Buttons, cards, inputs, checkboxes
│   ├── journal.css         # Dot-grid paper texture, notebook surfaces
│   └── charts.css          # Chart container sizing
├── js/
│   ├── app.js              # Entry point: boot, auth guard, router init, SW registration
│   ├── router.js           # Hash-based SPA router (render/mount/unmount lifecycle)
│   ├── auth.js             # Supabase auth: magic link, session, sign out
│   ├── db.js               # All Supabase queries (data access layer)
│   ├── sync.js             # Offline write queue (localStorage) + drain logic
│   ├── views/
│   │   ├── login.js        # Magic link email form
│   │   ├── monthly.js      # Calendar grid with habit completion rings
│   │   ├── daily.js        # Daily entry form (auto-saves on input, 800ms debounce)
│   │   ├── goals.js        # Monthly top-5 goals editor
│   │   ├── habits.js       # Habit list manager (add/edit/retire/reorder)
│   │   └── charts.js       # Analytics: habit bars, trend lines, health metrics
│   └── components/
│       ├── calendar.js     # Reusable calendar grid component
│       ├── habitRow.js     # Single habit checkbox row
│       ├── toast.js        # Save/sync status notifications
│       └── loader.js       # Loading spinner
└── icons/
    ├── icon-192.png
    ├── icon-512.png
    └── apple-touch-icon.png
```

## Supabase config

- Project URL and anon key are set at the top of `js/db.js`
- Auth storage key: `journal-auth` (set explicitly in `createClient` options)
- Magic link redirect URL must be set in Supabase Dashboard → Authentication → URL Configuration
- RLS (Row Level Security) is enabled on all tables — policies use `auth.uid() = user_id`

## Auth pattern

Auth uses Supabase's `INITIAL_SESSION` event pattern (NOT `getSession()`):
- `initAuth()` in `auth.js` returns a promise that resolves when `INITIAL_SESSION` fires
- This correctly handles magic link redirects (URL hash tokens processed async)
- `onAuthChange()` in `auth.js` handles ongoing SIGNED_IN / SIGNED_OUT events
- `app.js` uses `isAppInitialized` flag to prevent `setupUI()` from running twice

Do NOT revert to `getSession()` — it causes a race condition where magic link sessions are missed on first load.

## Routing

Hash-based SPA router (`router.js`). Each view exports `{ render(params), mount(params), unmount() }`.

| Hash | View |
|------|------|
| `#/login` | login.js |
| `#/` or `#/monthly/YYYY-MM` | monthly.js |
| `#/day/YYYY-MM-DD` | daily.js |
| `#/goals/YYYY-MM` | goals.js |
| `#/habits` | habits.js |
| `#/charts` | charts.js |

## Design system

Notebook / journal aesthetic — dark navy background, warm cream text, aged gold accents.

Key CSS variables (defined in `css/base.css`):
- `--color-cover: #0d1b2a` — app background
- `--color-page: #1a2744` — page surfaces
- `--color-ink-primary: #e8dcc8` — main text
- `--color-ink-accent: #c8a96e` — gold headings
- `--color-ink-green: #5a9e7a` — habit completions

Dot-grid paper texture applied via `background-image: radial-gradient(...)` in `journal.css`.

## Deployment

1. Edit `js/db.js` — set `SUPABASE_URL` and `SUPABASE_ANON_KEY`
2. Drag the `Journal/` folder into Netlify
3. Set Netlify URL as Site URL + redirect URL in Supabase Dashboard → Auth → URL Configuration
4. On iPhone: open URL in Safari → Share → Add to Home Screen

## Offline support

`sync.js` queues writes to `localStorage` when offline. Queue drains on:
- `navigator.onLine` event (comes back online)
- Background Sync API via service worker (`journal-sync` tag)

## Key behaviours to preserve

- Daily entry auto-saves with 800ms debounce — do not remove the debounce cancel in `unmount()`
- Charts view destroys Chart.js instances in `unmount()` to prevent canvas reuse errors
- Tab bar uses `env(safe-area-inset-bottom)` for iPhone notch/home bar padding
- `maximum-scale=1` in viewport meta prevents zoom on input focus (iOS behaviour)
