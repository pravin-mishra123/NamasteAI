# Make My Marriage project status

Last updated 2026-12-19

## Current status

Visitors can explore the homepage and [create an account](http://localhost:3000/signup).
Organizers can [log in](http://localhost:3000/login) with email and password
and log out from the protected onboarding page. Login and logout now update
other open tabs. Onboarding is still a placeholder. Password recovery, wedding
creation and the functional organizer dashboard remain to be built.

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
