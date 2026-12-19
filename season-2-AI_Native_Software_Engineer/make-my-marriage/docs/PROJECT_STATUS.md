# Make My Marriage project status

Last updated 2026-12-20

## Current status

Wedding creation, onboarding and Phase 1 of the organizer overview are complete.
All three code review findings and all three manual QA issues have been resolved.

Visitors can explore the homepage and [create an account](http://localhost:3000/signup).
Organizers can [log in](http://localhost:3000/login), complete
[wedding setup](http://localhost:3000/onboarding) and edit their wedding
details and welcome note on the [organizer overview](http://localhost:3000/dashboard).
The countdown uses the saved wedding time zone.
Login, logout and wedding creation update other open tabs. The homepage workspace
remains a demo. Invitations, publishing and dashboard metrics are pending.

## Deferred to V2

- Forgotten-password recovery, reset links and recovery emails were deferred
  on 2026-12-19. See the [PRD change record](PRD.md#change-control).

## Known issues for V1

- **Signup reveals whether an email is registered (account enumeration).**
  Low priority, deferred on 2026-12-19. Chrome testing confirmed that signup
  shows “An account with this email already exists.” for registered addresses
  and signs new users in immediately. The difference reveals account membership.
  Review both the signup response and the automatic sign-in flow for V1.
  Changing the error text alone would leave the different outcomes visible.

## Milestone history

### 2026-12-14 — Project scaffold · Complete

- Set up Next.js App Router, TypeScript, Tailwind CSS, shadcn/ui and the shared
  layout. Added initial routes for `/`, `/login` and `/dashboard`.
- Configured formatting, linting, type checking, Vitest and production builds.
- Verified that the development server returned HTTP 200 and the expected
  heading for each of the three initial routes.

### 2026-12-18 — Public homepage · Complete

- Built the responsive [homepage](../src/app/(marketing)/page.tsx) from the
  Stitch designs. Added mobile navigation, a sample dashboard, V1 feature
  previews, three selectable wedding themes, a household RSVP demo and FAQs.
- Added a `/signup` placeholder. The RSVP demo runs locally and sends no data.
  Sample marketing statistics appear only in development. The logo is temporary.
- Formatting, linting, type checking, all three unit tests and the production
  build passed. Checked layouts at 320, 360, 390, 768 and 1440 pixels and
  tested the menu, theme switcher, RSVP demo, FAQ and signup link in Chrome.

### 2026-12-19 — Organizer signup and database foundation · Complete locally

- Added a responsive signup form, `POST /api/v1/auth/signup`, `GET /api/v1/auth/me`
  and a session-protected `/onboarding` preview. New accounts have no wedding or
  role. No verification email is required.
- Added MongoDB persistence, Argon2id hashing, seven-day cookie sessions,
  request validation and signup throttling. See [local setup](../README.md).
- Verified concurrent duplicate handling, session expiry and revocation, rate
  limits, browser signup and refresh, and the unauthenticated redirect. Checked
  360, 768 and 1366 pixel layouts. Unit tests and production build passed.
- Connected the development app to MongoDB Atlas using `DB_NAME="mmm-db"`.
  Verified the users, sessions and rateLimits indexes through a fresh connection.
  Browser signup was tested against local MongoDB. Production deployment and
  platform IP handling remain unverified.

### 2026-12-19 — Organizer login, logout and Atlas verification · Complete

- Shared the responsive form and planning preview between signup and login.
  Added login limits by email and IP, generic credential errors, session
  rotation and server-side logout through the versioned REST API.
- Verified signup, wrong-password rejection, login, refresh and logout against
  Atlas `mmm-db` in Chrome. Confirmed both sessions were revoked, then removed
  the test account and its sessions. Checked both layouts at 360, 768 and
  1366 pixels. Formatting, lint, type checks, 11 unit tests, three integration
  tests and the production build passed.

### 2026-12-19 — Authentication review and regression fixes · Complete

- Verified in two Chrome tabs that signed-in users are redirected from login
  and signup, and that logout clears the welcome screen in both tabs without
  a manual refresh. Both forms show the same plain-language password limit.
- Adjusted the login and signup layouts for short screens. Checked desktop,
  tablet and phone sizes, including landscape, with and without validation
  errors. Scrolling remains available when zoom or a keyboard reduces space.
- Verified that a blocked IP does not consume another email's login attempts
  and that a failed session replacement preserves the previous session.
- Formatting, lint, type checking, 12 unit tests, five integration tests and
  the production build passed. Manual testing and code review are complete.
  The signup disclosure described under Known issues remains deferred.

### 2026-12-20 — Wedding creation and onboarding · Complete

- Updated all three layouts from the revised Stitch screens. Onboarding requires
  both names, a local date and one free-text location. Existing structured
  locations remain readable. The title can be suggested or left blank to use
  both names. Description is optional. The four time zones default to Asia/Kolkata.
- Added authenticated POST and GET at /api/v1/wedding. Creation assigns the
  creator as Admin, reserves a unique slug, creates an unpublished website
  and seeds task, expense and vendor categories in one MongoDB transaction.
- Checked the production build in Chrome at 320, 390, 768, 1366 and 1440 pixels.
  Verified inline validation, suggested and custom names, creation, two-tab
  dashboard navigation and returning to onboarding after creation.
- Formatting, lint, type checks, 14 unit tests, six integration tests and the
  production build passed. A local replica set covered concurrent submissions,
  rollback, duplicate slugs and account isolation. Atlas was not used for these tests.

### 2026-12-20 — Organizer wedding overview · Phase 1 complete

- Replaced the summary with the Stitch desktop and mobile layouts, responsive
  navigation, bundled default covers, a countdown and the actual website status.
- Admins and Managers can save names, date, location, venue and a welcome note
  through PATCH /api/v1/wedding. The note uses the original 1,000-character
  description limit. Revision checks reject stale edits and preserve the slug.
- Chrome checks covered 320, 390, 768, 1024, 1280 and 1440 pixels, mobile
  navigation, successful save, persistence after reload and a second stale tab.
  Formatting, lint, type checks, 14 unit tests, six integration tests and the
  production build passed. Tests used an isolated local MongoDB replica set.
- Guest pages, cover uploads, preview and publishing, search, quick add and
  other organizer modules remain pending. RSVP and event counts are unavailable.

### 2026-12-20 — Wedding review and manual QA · Complete

- Removed example names from setup. Fixed a stale development model that still
  required country and state. Verified Atlas connectivity and tested creation
  against an isolated local replica set.
- Both forms use POST and disable submission until hydration. Existing locations
  retain address and map data during edits, including countries outside the form
  choices. Each save returns its own revision atomically.
- Verified in Chrome that offline saves show a visible alert and preserve edits.
  Reconnecting, retrying and reloading retained the new venue. Desktop Tab order
  follows Country → State → City → Venue. Whitespace-only city input shows an
  inline error, receives focus and clears the error when corrected.
- Final checks passed on Node 24.24.0, including formatting, lint, TypeScript,
  16 unit tests, seven integration tests and the production build.
