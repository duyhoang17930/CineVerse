# CineVerse UI

React, TypeScript, and Tailwind frontend for the 55 supplied cinema UI snapshots.

## Run

```sh
npm ci
npm run dev
```

Production build: `npm run build`. Preview: `npm run preview`.

The local dev and preview commands allow request headers up to 64 KiB. This accommodates cookies shared by other applications on localhost. If Vite reports HTTP 431, restart it with `npm run dev` so this setting takes effect. If headers still exceed this limit, clear cookies for the development hostname or open `http://127.0.0.1:5173` with a clean browser profile. This setting does not change production gateway limits.

## Corrective implementation plan

The current UI has known content and layout mismatches. The [detailed cinema-first plan](plans/ui_implementation_plan.md), [55-file reference audit](plans/ui_reference_audit.md), and [phase checklist](plans/ui_phase_checklist.md) define the corrective work. The plan requires hand-authored React, TypeScript and Tailwind components and fixtures, and removes the existing offline HTML conversion pipeline. Phase P1 establishes the authored domain/fixture architecture; P2-P15 remain pending. Recruitment is one ancillary reference, not the main product.

## Current implementation

- `src/app/routes.ts`: public URL aliases and cinema/payment/recruitment layout ownership. `/` always opens the cinema home.
- `src/domain/`, `src/fixtures/`, `src/assets/catalog.ts`: manually reviewed movie summaries, distinct artwork slots, captured sessions, ticket quote and seven concessions. The home now-showing shelf and booking catalog/concessions consume these records.
- `src/services/ports/`, `src/services/mock/`: typed asynchronous ports with ready, empty, failure and delayed scenarios. `src/api/client.ts` remains the single public gateway/BFF boundary.
- `src/features/`, `src/components/`, `src/SiteLayout.tsx`: existing React layouts, focus-managed Dialog and local fonts retained for phased replacement.

The HTML-to-fixture and snapshot-route generators have been removed. Existing `src/data/reference-ui.json`, fuzzy lookup and generic editorial rendering remain legacy dependencies of unmigrated features, including other home sections. Do not extend them. Replace each feature with authored React in its scheduled phase. Phase P1 does **not** certify visual fidelity; shell, home and booking layout reconstruction follows in P2-P8.

## Review the reference states

`tests/fixtures/reference-routes.json` maps all 55 captures to public routes. `openReference` in `tests/fixtures/reference-state.ts` seeds captured booking state in Playwright; capture IDs and `/reference/:id` are no longer production routes. Ordinary booking preserves the local draft during navigation and refresh. The mapping is analysis/test tooling, not application data.

## UI-only behavior

Booking inventory, prices, countdowns, vouchers, account state, and payment handoff are local demonstrations. The cart uses local storage; booking uses session storage. Forms do not submit to external services, and payment previews never charge money. Video files and real payment QR payloads were not supplied. A gallery image absent from the saved capture displays an explicit placeholder.

Service integration must use published gateway contracts through adapters. Configure `VITE_PUBLIC_API_BASE_URL` when those contracts are available; setting it alone does not replace the mock data. No backend services were changed.

## Validation

```sh
npm run build
npm run test:ui
```

Playwright tests the production preview. By default it uses local Chrome at `C:/Program Files/Google/Chrome/Application/chrome.exe`; set `CHROME_PATH` to another installed Chromium executable when needed. Tests cover all 55 routes at desktop and mobile widths, booking totals/persistence/confirmation/provider return, hold expiry, cart persistence, and gallery controls. These are functional checks, not pixel-diff certification.

`npm run format` formats the React, TypeScript, and CSS source. `npm run format:check` checks without writing. Source HTML, downloaded assets and historical generated JSON are excluded.
