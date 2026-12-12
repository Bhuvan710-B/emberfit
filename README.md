<p align="center"><img src="public/emberfit-192.png" width="88" alt="emberfit flame logo" /></p>
<h1 align="center">emberfit</h1>
<p align="center">Your workouts, water and fuel. One place to keep showing up.</p>
<p align="center"><a href="https://emberfit-bb2.pages.dev/">Visit the website</a> · <a href="https://emberfit-bb2.pages.dev/?app">Open the app</a></p>

emberfit is a free, mobile-first fitness web app. It started as a native iOS project and became a PWA so people could try it straight from a link. Add it to your home screen and use its local logging features offline after the first load.

## Try it

**[Open the website →](https://emberfit-bb2.pages.dev/)** Tap **Download** for installation.

- **iPhone:** open in Safari → Share → Add to Home Screen → Add. Keep **Open as Web App** enabled if offered.
- **Android:** tap Download and accept the browser's install prompt. If unavailable, use the browser menu → Install app / Add to Home Screen.
- **Browser:** choose **Open the app**. No account required.

The installed name is **emberfit**. Downloading this repository gives you the source code; use the website link above to install the app.

## What's inside

| Feature | What it does |
| --- | --- |
| Today's Pulse | Daily workout, water and nutrition totals with your Ember companion |
| Live workouts | Log weights, reps and sets; use a rest timer; compare with previous sessions through Ghost Lift |
| Workout recovery | Saves active edits on this device; reopens unfinished sessions and catches timers up after closing or locking |
| Workout history | Save completed workouts and review past sessions |
| Hydration | Quick water logs, daily progress and reminders while the app is open |
| Meals & pantry | Ingredient-based meal logging, macros, inventory and shopping lists |
| Sleep | Bedtime/wake buttons, editable review, manual entry, adjustable goal and 7/30-day history |
| Data export | Download your records, sleep, legacy daily steps and preferences as JSON |

<p align="center">
  <img src="public/screenshots/today-user.png" width="180" alt="Original iOS Today screen design reference" />
  <img src="public/screenshots/workouts-user.png" width="180" alt="Original iOS workout screen design reference" />
  <img src="public/screenshots/nutrition-user.png" width="180" alt="Original iOS nutrition screen design reference" />
</p>
<p align="center"><small>Original iOS design references. The live PWA includes newer features and platform-specific differences.</small></p>

## Your data

Records stay in this browser/app on this device, using IndexedDB and local storage. There is **no account system, cloud database or cross-device sync**. Clearing site data can remove your records and active workout. JSON export is available in **Account & Goals**; a restore/import screen is not yet implemented.

Active workouts save as you edit. Finishing writes the completed session before clearing its draft. Discard asks for confirmation and offers a short Undo window. If storage fails, the app warns you instead of promising recovery.

## Know the limits

- Sleep records your entered time in bed, not automatically detected sleep or sleep stages. Bedtime survives closing/locking; review and save when you wake. Main sleep is grouped by wake-up date; missing nights are excluded from averages.
- Calories are estimates. Meal values depend on the selected ingredients and saved nutrition data.
- Rest timers catch up when you return; they do not promise a sound or notification while the app is closed.
- Voice recognition, installation and screen wake-lock support vary by browser.
- There is no server backup. Use the same device and browser/app to access your saved data.

## Run locally

Use Node.js 22 and npm.

```sh
npm ci
npm run dev
```

The root URL opens the landing page. Append `/?app` to open the app.

```sh
npm run build
npm run preview
```

## Check workout recovery

After `npm ci`, install the test browser with `npx playwright install chromium`. Build and start the preview, then run the test in a second terminal:

```sh
npm run build
npm run preview -- --host 127.0.0.1
# In another terminal:
npm run test:recovery
```

The isolated browser test closes and reopens the browser, verifies exercises/sets, checks timer catch-up, and tests finish and discard/undo. `EMBERFIT_TEST_URL` can target a different preview address. Physical-phone locking and installation still need device checks.

## Project map

- `src/components/` — workout, food, account and step interfaces
- `src/views/` — Today, Workouts, Hydration, Fuel & Stash
- `src/context/` — app state and daily totals
- `src/db/` — IndexedDB records and active-workout recovery
- `src/engines/` — exercise, nutrition parsing, muscle and Ghost Lift logic
- `src/Landing.tsx` / `src/landing.css` — public website
- `public/` — icons and supplied screenshots

Built with React, TypeScript, Vite, Tailwind CSS, Motion and Dexie.

## Deployment

Cloudflare Pages builds the connected `main` branch automatically with `npm run build` and serves `dist/`. HTTPS is enabled. This static deployment needs no environment variables or private API keys. Never put secrets in `VITE_*` variables: they are included in browser code.

See [AUDIT.md](AUDIT.md) for tested flows and known gaps. The [launch kit](LAUNCH.md) has two LinkedIn captions and phone-recording plans.

Sleep checks: `npm run test:sleep` against a preview on port 5180 (or set `EMBERFIT_TEST_URL`). Covers offline restart, review/save, duplicate protection, goals and mobile layouts.
