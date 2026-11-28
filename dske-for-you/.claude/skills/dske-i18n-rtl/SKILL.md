---
name: dske-i18n-rtl
description: >-
  UI rules for Dske for you — Arabic-first copy with an English switch, RTL/LTR layout, the copper/ivory/navy brand
  tokens, one-hand portrait layout, accessibility, and confirmations that work on native and web. Use it for every
  screen, component, string, toast, error message, or style change, including "just add a button" or "translate
  this", and whenever a new tRPC error code needs a user-facing message.
---

# Arabic-first UI

Customers are Egyptian students and freelancers holding a phone in one hand at a café table. Arabic (Egyptian
register: «ابدأ سيشن», «وري الكود ده للموظف») is the product's voice; English is a full, equal translation.

## Strings
- Every visible string lives in the `{ ar, en }` dictionaries under `lib/workspace/copy/` (merged and exposed by
  `lib/workspace/i18n.ts` → `t(key, lang, vars)`; server error codes in `copy/errors.ts` → `errorText()`).
  Arabic is written first and is the source. In components use `useT()` from `components/dske`.
- Translate everything the user can see or hear: text, `placeholder`, `accessibilityLabel`, `accessibilityHint`,
  `title`, toasts, empty states, and server error codes. Map each tRPC error code (`outside_hours`, `space_full`,
  `cash_amount_mismatch`, …) to a `{ ar, en }` message; never show the raw code or an English stack message.
- Names typed by an admin (menu items, offers, customer names) are data: show them as typed, do not translate.
  Menu items carry their own `nameAr`/`nameEn`.
- Money: use the `EGP()` helper (`"60 ج"` / `"EGP 60"`); durations: `durationLabel()`. Keep Western digits unless
  the owner decides otherwise (lock it if they do).

## Direction
- `ar` → `rtl`, `en` → `ltr`; the choice is saved per device (AsyncStorage) and survives restarts.
- Apply direction at the screen container (`style={{ direction }}`) and use logical spacing (`marginStart`,
  `paddingEnd`, `start`/`end`) instead of left/right so one layout serves both directions.
- Icons that imply motion (back, next, chevrons) flip with direction; logos, QR codes, and numbers do not.
- Test both languages for every new screen: no leftover Arabic in English mode, no clipped text, no overlap of the
  header with the floating language/theme buttons.

## Component kit (`components/dske`)
Build screens from the kit instead of raw styles: `Screen` (direction, safe area, pull-to-refresh, sticky footer),
`Header`, `HeroCard` (navy gradient + copper glow), `Card`, `SectionTitle`, `Button` (copper with navy text),
`IconButton`, `Chip`, `Segmented`, `Stepper`, `Field`, `Badge`, `Notice`, `ConfirmSheet`, `QrCode`, `EmptyState`,
`useFlash`, `useNow`, `alpha()`. On web an `<input>` keeps an intrinsic width — `Field` sets `minWidth: 0`; keep it.

## Layout and touch
- Portrait, one hand: the main action sits low and large (≥ 44 pt tall, full width); secondary actions are smaller.
- Each screen leads to one decision. Home leads with «ابدأ سيشن»; the quick check-in QR is one tap away.
- Status uses colour + text, never colour alone: success green, warning amber, error red for alerts only.

## Brand tokens (`theme.config.js`)
navy `brand`/`foreground`, ivory `background`, copper `primary` (fills) with `primaryText` (copper text) and
`onPrimary` (text on copper), `surface`, `surfaceAlt`, `border`, `onBrand`/`onBrandMuted` (text on navy), and
`success`/`warning`/`error` with `*Soft` tints — each with a dark-mode pair. Every text pair is ≥ 4.5:1 in both modes.
Use the tokens (and `alpha(token, a)` for overlays); do not introduce new hex values. (`plan.md` mentions an orange `#F26B38`;
that is superseded by the copper brand in TODO §9 and the theme file.)

## Confirmations and feedback
- `Alert.alert` does nothing on web; never make it the only way to confirm. Use an in-app confirmation sheet/modal
  component that works on both, especially for destructive or money actions (end session, cancel booking, settle).
- Every press gives visible feedback (pressed state, spinner, disabled state while a mutation runs). Disable money
  buttons while a request is in flight so a double tap cannot send twice.
- Offline: show a clear red bar and never pretend a server action succeeded.

## Accessibility
`accessibilityRole` on every pressable, labels in the current language, state via `accessibilityState`
(`disabled`, `selected`), images with a label or marked decorative, contrast at least 4.5:1 for body text.
