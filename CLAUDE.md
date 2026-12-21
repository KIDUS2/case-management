# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this is

Church Case Desk: case intake and tracking for a diocese and its churches (cases with several issues per person, departments, sub-city offices, HR, charity, SMS/email/Telegram notices). UI is bilingual English/Amharic and supports the Ethiopian calendar.

- `backend/` Spring Boot 3.3 (Java 21), PostgreSQL, Flyway, JWT (jjwt), package `com.churchdesk`
- `frontend/` React 18 + Vite 6, plain JS/JSX, no router library, no state library, no TypeScript
- `docker-compose.yml` PostgreSQL 16 for local development (db/user/password `casedesk`)

## Commands

```bash
docker compose up -d                        # PostgreSQL on :5432
cd backend && mvn spring-boot:run           # API (port from application.properties: server.port)
cd backend && mvn -DskipTests package       # build the jar
cd frontend && npm install && npm run dev   # UI on :5173, proxies /api to the backend
cd frontend && npm run dev:clean            # dev server with Vite's dependency cache rebuilt
cd frontend && npm run build                # production build
```

There are no tests (no `backend/src/test`) and no linter configured. Verify changes by compiling (`mvn -q compile`) and `npm run build`, and by running the app.

First login: `admin / admin123` (created by `config/DataInitializer` from `app.admin.*`).

The Vite proxy target in `frontend/vite.config.js` must match `server.port` in `backend/src/main/resources/application.properties`.

**Local-only changes:** the working copy often has uncommitted edits to `application.properties` (local DB credentials, port, mail account and password) and `vite.config.js`. Never commit those edits or copy their values anywhere; stage files explicitly instead of `git add -A`.

## Backend architecture

Layered: `controller` (REST, all under `/api`) → `service` (business rules) → `repository` (Spring Data) → `model` (JPA entities). DTOs are split into `dto.request` (`...Request`/`...In`), `dto.response` (`...Dto`), `dto.common`.

- **Schema is owned by Flyway** (`src/main/resources/db/migration/V<n>__*.sql`), and `ddl-auto=validate`, so every entity change needs a new migration with the next number. Never edit an existing migration.
- **Security**: `SecurityConfig` permits only `/api/auth/login`, `/api/public/**`, `/error`; everything else needs a JWT. `security/JwtFilter` grants `ROLE_<role>` plus extra derived authorities from the user's department flags and user flags (`ROLE_HR`, `ROLE_REGISTER`, `ROLE_ANNOUNCE`, `ROLE_ANNOUNCESEND`, `ROLE_NOTICES`, `ROLE_BULKSMS`, `ROLE_MSGLOG`). Controllers use `@PreAuthorize("hasAnyRole(...)")` with those names. `security/CurrentUser` gives the signed-in `AppUser`.
- **Roles** (`enums/Role`): ADMIN, OFFICER, RECEPTION, DEPARTMENT, SUBCITY, SERA_ASKIYAJIE, PAPAS, CASHIER, HR. `hasFullAccess()` = ADMIN + leadership (SERA_ASKIYAJIE, PAPAS); `isDiocese()` adds OFFICER. Department staff see only cases with an issue sent to their department; SUBCITY sees only its own sub-city's cases; HR never opens case files.
- **Access rules live in several places**: `util/CaseAccess` (who may see/resolve an issue), `service/AccessService`, and `service/PermissionService` (admin-configurable per-role action toggles from Settings; a saved choice overrides the code default the caller passes in). When changing who can do something, check all of these and the matching frontend checks.
- **Case flow**: a case has many issues; each issue moves desk → referred to a department (with return date) → resolved, or escalated up (`handlerLevel`, `util/Escalation`, `EscalationService`) to Sera Askiyajie / Papas, or court. `CaseFlowService` drives transitions, `NotificationService` tells the involved people.
- **Messaging**: `SmsGateway` with `LogSmsGateway` / `HttpSmsGateway` chosen by `app.sms.mode`; `EmailSender` by `app.mail.mode`; `TelegramService` optional. `log` mode only writes to the server log.
- **Other**: `AuditService` keeps a tamper-evident (chained/sealed) audit log; `BackupService` runs nightly `pg_dump` + uploads copy (`app.backup.*`); uploaded files go to `./uploads` (`app.storage.dir`). Times use Addis Ababa (`util/Times`); `util/EthCal` handles the Ethiopian calendar server-side.

## Frontend architecture

- `App.jsx` is the shell: the menu is a `NAV` array of `{ key, group, label, roles, optional?, headOnly? }`; navigation is `page` state synced to the hash (`#/cases/12`). Visibility also depends on server-side settings loaded at sign-in (`/permissions`, `/permissions/pages`, `/permissions/rules`, `/menu-access`, feature flags). Each `key` maps to a component in `pages/`.
- `api.js`: all calls go through `api(path, { method, body })` (prefixes `/api`, adds the bearer token from `localStorage`, 30s timeout, dispatches `net-ok`/`net-fail`/`session-expired` events). Some GET lists (churches, options, departments, auth/me) are cached in localStorage for offline use. Use `upload`, `download`, `blob` for files.
- `offline.js`: cases registered offline are queued in IndexedDB and replayed; each carries a client reference so the server deduplicates (`V25__case_client_ref`).
- **i18n (`i18n.js`)**: pages are written in English; when Amharic is on, a DOM translator swaps visible text and `placeholder`/`title`/`aria-label` using the `AM` dictionary keyed by the exact English string (plus regex `PATTERNS` and templates). For text built in code use `t('{n} issues', { n })`. When adding or changing UI text, add/update the matching `AM` entry, or the Amharic UI shows English.
- **Dates (`ethcal.js`)**: dates are always stored/sent as ISO Gregorian; Ethiopian calendar is display/picking only. Use `components/DateInput` and the helpers so fields follow the user's calendar choice (switching fires `calchange`, no reload).
- Shared UI helpers: `dialog.js` (confirm/notify), `cancelGuard.js` (Cancel on a form asks "are you sure" first), `requiredMarks.js`, `components/Select.jsx` (custom select). Printables: `letter.js`, `caseSlip.js`, `idcard.js`, `idslip.js`.

## Deployment

Test deployment on Vercel: `backend/Dockerfile.vercel` + `docker-entrypoint.sh` (converts `DATABASE_URL` to Spring datasource vars, uses `$PORT`); `frontend/vercel.json` rewrites `/api/*` to the backend deployment. Files written there are temporary. Set `JWT_SECRET` and the `SMS_*`/`MAIL_*`/`TELEGRAM_*` env vars in hosting, never in code.

## Conventions seen in the codebase

- Comments and user-facing text are written in plain, non-technical English describing what the user experiences.
- Commit messages are short plain-English summaries of user-visible behaviour, several changes joined by commas.
