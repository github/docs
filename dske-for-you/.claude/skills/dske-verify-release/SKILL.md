---
name: dske-verify-release
description: >-
  How to prove a Dske for you slice works and how to ship it honestly — checks to run, running the API (3000) and
  Metro (8081), phone preview, icons and app config, EAS builds, and the release report. Use it at the end of every
  slice, before saying anything is "done", "working", "ready", or "deployed", and for any build, APK, iOS, TestFlight,
  store, icon, splash, or app.config request.
---

# Verify and release

"It compiles" is not "it works", and "the build started" is not "the app is ready". The owner makes business
decisions from what you report, so every claim must point at something that ran.

## After every slice
1. `pnpm gate` — one command for `pnpm check`, `pnpm lint`, `pnpm test`, the MCP self-test and `dske_audit` (exit 1 on any
   failure or P0). With `TEST_DATABASE_URL=mysql://…/xxx_test` it also runs the integration suites.
2. `dske_audit` — compare with the previous run; a new P0 blocks the slice, a new P1 needs a TODO line.
3. Run the flow you changed:
   - API: `PORT=3000 NODE_ENV=development tsx watch server/_core/index.ts` as its own managed process.
   - Metro: `EXPO_PORT=8081 npx expo start --web --port 8081` as its own managed process.
   - Do not leave `pnpm dev` (both at once via concurrently) running as a resident process.
   - Exercise the screen in a phone-sized viewport in both Arabic and English; for camera/QR, say that a real device
     permission prompt was not tested unless it was.
4. Update the slice's line in `TODO.md`: done / partially done (what is left and why) / blocked (by what input).

## Report format (use it verbatim)
```
Slice: S<n> — <name>
Changed: <files>
Ran: pnpm check ✅ | pnpm test ✅ (N passed) | pnpm lint ✅ | dske_audit P0=0 P1=n P2=n
Tried in app: <flow, language(s), viewport> — or "not run: <reason>"
Not done / blocked: <items with the missing input>
```

## App identity and assets
- Never change the Expo slug, scheme, iOS `bundleIdentifier`, or Android `package` from `app.config.ts`.
- Six icons in `assets/images/`: `icon.png`, `splash-icon.png`, `favicon.png`, `android-icon-foreground.png`,
  `android-icon-background.png`, `android-icon-monochrome.png`. No rounded corners baked into the image (the OS masks
  them). The React template logos (`react-logo*.png`, `partial-react-logo.png`) can go once a grep shows no use.
- `logoUrl` must be a valid HTTPS URL or absent.

## Builds and stores
- APK/AAB/iOS readiness is claimed only after a build finishes successfully in the EAS/Expo dashboard; quote the
  build id and the artifact link the user can open.
- Builds need `EXPO_TOKEN` and the project's EAS id from the user; ask for them through the environment, never in
  chat. `eas build` asks for permission; `eas submit` and auto-submit are blocked — publishing is the owner's action.
- Before the first production build: `pnpm db:push` applied and reported, OAuth sign-in tried end to end, payment
  slices S1 finished with 0 P0 in `dske_audit`.

## Web routes
If indexable/previewable web routes are added, list them in `manus-routes.json`. Native Expo routes are not turned
into a fake SPA.
