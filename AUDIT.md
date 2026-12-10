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

Not verified on physical hardware: iPhone/Android installation, motion accuracy, speech recognition and microphone permissions. Background reminders are not implemented. Active workout drafts are not persisted across closing/reloading; workout/rest timers still depend on foreground timers. Meal undo removes the meal but does not restore consumed pantry stock. JSON export currently excludes local-storage steps/settings and has no restore/import flow. These remain limitations; this is not a claim that every feature is production-complete.
