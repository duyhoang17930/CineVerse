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

The current UI has known content and layout mismatches. The [detailed cinema-first plan](plans/ui_implementation_plan.md), [55-file reference audit](plans/ui_reference_audit.md), and [phase checklist](plans/ui_phase_checklist.md) define the corrective work. The plan requires hand-authored React, TypeScript and Tailwind components and fixtures, and removes the existing offline HTML conversion pipeline. Planning is complete; corrective implementation phases remain pending. Recruitment is one ancillary reference, not the main product.

## Current implementation

- `src/features/`: React pages and interactive feature components.
- `src/features/booking/`: booking selection, seat picker, concessions, order summary, confirmation, and payment preview.
- `src/components/`: shared dialog and explicit editorial components for paragraphs, headings, lists, images, and tables.
- `src/data/`: presentation fixtures and local asset references. Editorial data contains semantic content blocks, not HTML tags or DOM trees.
- `src/api/`: typed adapter ports and the public gateway/BFF HTTP client. Components do not address internal microservice hosts.
- `src/routes.ts`: client routing and aliases for the captured URLs.

The existing offline fixture approach described here is historical and does not meet the corrected plan. The browser does not read, parse, inject, or iframe the saved HTML. Layout and interactions are authored in React. `scripts/build_ui_fixtures.py` is an **offline import tool** for editorial text, product records, and local image references; it is not shipped or executed by the application. No `dangerouslySetInnerHTML` or dynamic HTML tag renderer is used.

## Review the reference states

Open `/reference/0` through `/reference/54`. The full file-to-route mapping is in [plans/ui_coverage.md](plans/ui_coverage.md). Booking references seed the captured UI state; ordinary booking preserves the local draft during navigation and refresh.

## UI-only behavior

Booking inventory, prices, countdowns, vouchers, account state, and payment handoff are local demonstrations. The cart uses local storage; booking uses session storage. Forms do not submit to external services, and payment previews never charge money. Video files and real payment QR payloads were not supplied. A gallery image absent from the saved capture displays an explicit placeholder.

Service integration must use published gateway contracts through adapters. Configure `VITE_PUBLIC_API_BASE_URL` when those contracts are available; setting it alone does not replace the mock data. No backend services were changed.

## Validation

```sh
npm run build
npm run test:ui
```

Playwright tests the production preview. By default it uses local Chrome at `C:/Program Files/Google/Chrome/Application/chrome.exe`; set `CHROME_PATH` to another installed Chromium executable when needed. Tests cover all 55 routes at desktop and mobile widths, booking totals/persistence/confirmation/provider return, hold expiry, cart persistence, and gallery controls. These are functional checks, not pixel-diff certification.

`npm run format` formats the React, TypeScript, and CSS source.
