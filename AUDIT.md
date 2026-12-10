# EmberFit check — 10 December 2026

## Verified
Production build and isolated Chromium mobile-width browser checks passed for water logging/undo, quick workout saving, completing and saving a live workout, meal macros (including zero carbs), pantry creation/quantity changes, profile changes, reload persistence, offline logging after caching, and Download installation guidance. No runtime page errors in these flows.

## Fixed
- Removed automatic sample workout/pantry creation. Existing saved records remain untouched.
- Meal saves preserve zero nutrients and require ingredients; meal and pantry updates commit together, with stock validation.
- Daily totals refresh across midnight.
- Pantry suggestions use actual available items and their saved nutrition values.
- Live workout Finish requires a completed set and saves only completed sets.
- Hydration reminders now run inside the open app and state that locked-screen alerts are unavailable.
- Storage initialization failures are visible.

## Architecture and limits
Cloudflare hosts a static PWA. There is no server API, account login, or remote database. Fitness records live in IndexedDB; steps/settings use browser local storage. Clearing site data loses records. There is no cross-device sync or automatic cloud backup.

Locked/closed-app step counting cannot be implemented with the PWA's browser motion API. Native iOS Core Motion/HealthKit integration is required. Foreground steps are estimates, not a medical or calibrated pedometer.

Not verified on physical hardware: iPhone/Android installation, motion accuracy, speech recognition and microphone permissions. Background reminders are not implemented. Active workouts now persist after each edit; restart tests cover recovery and timestamp-based timer catch-up. Physical-phone locking still needs device verification. Meal undo removes the meal but does not restore consumed pantry stock. JSON export includes daily steps and preferences; it still has no restore/import flow. These remain limitations; this is not a claim that every feature is production-complete.

## Launch update
Active workouts persist after each edit with a stable session ID, timestamp-based timers and separate exercise sets. Restart, finish and discard/undo were exercised in an isolated browser. The installed name is `emberfit`; branded icons and social previews are included. Three moderate npm audit findings remain in development-only Workbox/glob/minimatch build dependencies; they are not server endpoints in this static deployment.
