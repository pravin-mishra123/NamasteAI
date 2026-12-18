# Make My Marriage project status

Last updated 2026-12-19

## Current status

The project scaffold and responsive public homepage are complete. Visitors can
explore a sample wedding and try the theme and RSVP demos at [localhost:3000](http://localhost:3000/).

Sign-in, signup and the organizer dashboard are placeholder pages. Account
creation, sessions, wedding setup and database persistence remain unimplemented.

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
