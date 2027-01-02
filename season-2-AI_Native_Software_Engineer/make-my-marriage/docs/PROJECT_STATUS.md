# Make My Marriage project status

Last updated 2027-01-02

## Current status

The desktop sidebar opens expanded after login or signup. Organizers can
collapse it to icons across Overview, Events, Tasks, Expenses and Organizers.
Tablet and mobile retain the navigation drawer.

Wedding creation, onboarding and the organizer overview (Phase 1) are
complete. Organizer Management Phases 1 through 4 are
complete. Only the wedding creator can promote or demote a Co-Admin.
Live invitation delivery and acceptance were verified using the Resend
test sender. The deployed retry schedule still needs verification.
Retries reuse the original event, and changes to wedding settings require
organizers to review the time zone before saving a new event.

All five planned Wedding Events phases are implemented. The calendar and
event lifecycle passed organizer QA. Coordinator assignment, cover images
and publication controls include the review and QA fixes. Browser retesting
remains pending. Publication controls eligibility for the future wedding
website. **Cloudflare R2 migration is required before production.** See
[the migration checklist](#cloudflare-r2-migration-required-before-production).

All five planned Tasks & Checklist phases are complete. Organizers can open,
edit, complete, reopen and delete tasks. They can also search, filter
and sort All Tasks or My Tasks and manage custom categories.
Organizers can switch between List View and the
[Kanban board](http://localhost:3000/tasks?layout=board) and drag cards
between statuses. Wedding Overview shows progress and upcoming deadlines.
The optional [starter checklist](http://localhost:3000/tasks/starter)
offers 32 suggestions across eight groups.
Phase 1 review and QA fixes cover production indexes, account switching, responsive card
layouts and returning to the original checklist page.
Organizers can [browse tasks](http://localhost:3000/tasks) and
[create a task](http://localhost:3000/tasks/new).

Expense Management Phase 1 is complete. Organizers can
[record actual spending](http://localhost:3000/expenses/new) and browse
[expense history](http://localhost:3000/expenses) with wedding-wide totals.
Expense Management Phase 2 is complete and approved. All organizers
can view details and add expenses. The creator and Co-Admin can also edit
and delete any expense in their wedding.
Expense Management Phase 3 is complete and approved. Organizers can
search, filter and sort expenses. Admins and Co-Admins can also
[manage expense categories](http://localhost:3000/expenses/categories).
Expense Management Phase 4 is complete and approved. Organizers can open
[Expense Analytics](http://localhost:3000/expenses/analytics) and see
recorded spending on [Wedding Overview](http://localhost:3000/dashboard#expenses).
Phase 5 receipt management is complete and approved. Use
[Add Expense](http://localhost:3000/expenses/new) to attach an image or PDF.
Private receipts use temporary MongoDB storage until the planned R2 migration.
Uploads reserve wedding storage and use 4 MiB requests. Authorized downloads
stream the original file.

Visitors can explore the homepage and [create an account](http://localhost:3000/signup).
Signed-in visitors can continue setup or go directly to their dashboard.
Organizers can [log in](http://localhost:3000/login), complete
[wedding setup](http://localhost:3000/onboarding) and edit their wedding
details and welcome note on the [organizer overview](http://localhost:3000/dashboard).
The countdown uses the saved wedding time zone.
Organizers can [create events](http://localhost:3000/events/new) and view the
[schedule](http://localhost:3000/events). They can search by event or venue,
filter by status, view details, edit or cancel upcoming events and delete
unlinked events. Cancelled events can be reactivated before they end.
Organizers can switch to the [calendar](http://localhost:3000/events?view=calendar)
and select a date to view or schedule ceremonies. Back to Events restores
the search, status filter and list page or selected calendar date.
The overview links to the schedule and displays the total number of events.
Login, logout and wedding creation update other open tabs. The homepage workspace
remains a demo. Guest invitations, publishing and dashboard metrics are pending.
Admins can [manage organizers](http://localhost:3000/organizers), invite
Managers, remove active Managers and resend or revoke pending invitations. Managers can view the
active roster only. Invited Managers can open their emailed link, sign in
or create an account, and confirm that they want to join the wedding.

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

### 2026-12-20 — Wedding events · Phase 1 complete

- Implemented the nine Stitch designs as responsive empty, list and creation
  views. The form accepts suggestions or custom event names. Venue name, city,
  date and start time are required. End time, address, Google Maps link,
  dress code and description are optional.
- Added organizer-only GET and POST at /api/v1/events. The server assigns the
  wedding and creator from the session. Events start unpublished with Upcoming
  status. The list sorts by start time and ID with 20 records per page.
- Times use the wedding time zone and are stored in UTC. The form rejects
  skipped or repeated local times during daylight-saving transitions.
- Local MongoDB tests covered membership, isolation,
  input validation, event ownership and pagination with tied start times.
- Checked empty, creation and list screens in Chrome at 320, 390, 768 and
  1440 pixels. Verified required fields, invalid end time, suggested and custom
  names, optional end time, success feedback, same-day order and overview count.
  The development server redirects signed-out visitors to login.
- Editing, cancellation, deletion, filtering, calendar view, publishing,
  coordinator assignment and cover uploads remain outside Phase 1.
- Event creation now checks the wedding revision and deduplicates retries
  within each wedding. Chrome testing confirmed a time-zone change requires
  confirmation and a dropped response followed by a retry leaves one event.
  Formatting, lint, type checks, 19 unit tests, ten integration tests and the
  production build passed. Run the documented production index setup before
  deployment to install the partial unique index for event submissions.

### 2026-12-21 — Wedding events · Phase 2 complete

- Implemented the four Stitch design groups covering the schedule, event
  details, editing and confirmation dialogs across desktop, tablet and mobile.
- Added wedding-scoped event reads, edits, cancellation and deletion at
  /api/v1/events/[id]. Writes check both event and wedding revisions.
  Unsaved edits prompt for confirmation when following a link.
- Events complete at their end time or at the next local midnight when no
  end time is supplied. Cancellation unpublishes the event and retains its
  history. Linked records block deletion and the dialog displays counts.
  A delayed creation retry cannot recreate a deleted event.
- Verified the schedule, details, edit form and confirmation layout in Chrome
  at 320, 390, 768 and 1440 pixels. Tested mobile search, clearing filters,
  status filtering, unsaved edits, successful saves, conflicting edits,
  cancellation, deletion and a seeded task blocking deletion.
- The edit form supports an explicit end date for overnight events. Unchanged
  timestamps retain their original precision, including during repeated
  daylight saving hours.
- Verified in Chrome that changing or clearing filters cancels pending searches
  on a slow connection. Both event links preserve the filtered page when
  returning from details, even after refreshing the details page.
- Formatting, lint, type checks, 22 unit tests, 12 integration tests and the
  production build passed. Integration tests used disposable local MongoDB
  replica sets.
- Calendar view, duplication, publishing, coordinator assignment, cover
  uploads and guest attendance workflows remain outside this phase.
  Future modules must check event eligibility when linking records.

### 2026-12-21 — Wedding events · Phase 3 complete

- Reviewed all 13 Stitch designs. Added a monthly calendar with navigation,
  status indicators, overflow counts, a daily agenda and a mobile bottom
  sheet. Empty months and dates have separate messages from filtered results.
- The calendar defaults to the wedding date. Today and event placement use
  the wedding time zone. Overnight events appear on their start date.
  The server reads the full month within the organizer's wedding and applies
  the same search and status rules as the list.
- Add Event prefills the selected date. Event details, edits and view changes
  preserve calendar context. No new REST endpoints or schema changes were needed.
- Review fixes preserve the originating list page and filters during creation
  and distinguish genuinely empty dates from dates hidden by filters.
- The list, calendar and details page allow editing and cancellation only
  for upcoming events. Reactivation requires confirmation, keeps linked
  records and leaves the event unpublished. The server checks eligibility
  against the scheduled end or the next local midnight without an end time.
  Completed events and expired cancellations cannot be edited or reopened.
- Checked Chrome layouts at 320, 390, 768 and 1440 pixels. Verified date
  selection, multiple events, empty states, filters, creation, editing,
  cancellation, switching views and Today against disposable local data.
- Verified in Chrome that direct edit links return to details for cancelled
  and completed events. Reactivating from the calendar restored editing on
  the same event.
- Formatting, lint, type checks, 26 unit tests, 15 integration tests and the
  production build passed. Coverage includes leap day, local month boundaries,
  wedding isolation and months containing more than 20 events.
- Cover uploads, coordinator assignment and publishing remain pending.

### 2026-12-21 — Homepage account links

- The header, mobile menu, planning buttons and footer now show Continue
  setup or Go to dashboard for signed-in organizers. Signed-out visitors
  retain the sign-in and signup links.
- Verified both signed-in states, the mobile menu and cross-tab logout
  in Chrome. Added regression tests for the homepage links.

### 2026-12-21 — Organizer Management · Phase 1 implementation complete

- Reviewed the 24 Stitch screens. Added responsive organizer lists, the
  creator-only empty state, role badges, Admin invitation controls and a
  read-only Manager view. The server checks role and wedding membership.
- Manager invitations expire after seven days. Resending rotates the link.
  Duplicate requests are guarded and revocation cancels outstanding jobs.
  The app queues encrypted mail and attempts delivery after the response.
  The protected cron route retries transient failures.
- Verified validation, duplicate detection, invitation creation, resend,
  revocation and Manager visibility in Chrome with disposable local data.
  Checked widths of 320, 390, 768 and 1440 pixels.
- Organizer list, history, invite, resend and revoke requests share a limit
  of 120 requests per minute per account. Throttled responses return HTTP 429
  with Retry-After. Tests verified account isolation and the minute reset.
- The worker saves the sender and first attempt time together. Tests covered
  a 24-hour queue delay, identical retry payloads after a sender change and
  recovery of an expired lease. Previously attempted jobs missing the original
  sender or timestamp stop for manual review to avoid duplicate delivery.
- Formatting, lint, type checks, 26 unit tests, 20 integration tests and
  production build passed. Resend responses were simulated. Live delivery,
  verified sender setup and deployed cron execution remain unverified.
- The /join page explains that acceptance is pending. Phase 2 will validate
  the email-bound link and grant membership. Manager removal and access
  revocation remain in Phase 3.

## 2026-12-21 — Organizer Management Phase 2

- Implemented the responsive invitation flow from the 33 Stitch screens.
  The /join page previews the wedding and Manager role without disclosing
  the invited email. The link stays in the URL fragment until acceptance.
  Preview uses a POST body to keep tokens out of request paths.
- Signup binds the initial session to the invitation by digest. Existing
  accounts must sign in and choose a different password. Explicit acceptance
  consumes the invitation, grants Manager access and replaces sessions in
  one transaction. Leaving without accepting leaves the invitation pending.
- Tested concurrent acceptance, credential replacement, session revocation,
  wrong email, existing membership, expired, rotated and revoked invitations
  and restricted access to previously accepted links.
- Chrome reached Wedding Overview through both signup and existing-account
  flows with disposable MongoDB data. Checked for horizontal overflow at
  320, 390, 768 and 1440 pixels. Formatting, lint, type checks, 26 unit tests,
  23 integration tests and the production build passed.
- Resolved both code review findings and both follow-up QA issues. Acceptance
  cancels email jobs only for the matching wedding and invitation. A regression
  test confirmed that jobs belonging to another wedding remain untouched.
- Chrome verified that switching tabs preserves password confirmation for
  the same session. Account changes clear pending credentials. Logging out
  redirects both success and previously accepted screens to login.
- Manual QA is complete. Live email delivery remains unverified. Manager
  removal and access revocation remain in Phase 3. Password recovery remains
  deferred to V2.

## 2026-12-21 — Organizer Management Phase 3

- Implemented Admin-only Manager removal, confirmation, progress, retry,
  success, stale membership and empty states from the 21 Stitch screens.
  The access notice reuses the existing revoked-invitation illustration.
- One transaction clears membership, invalidates sessions, unassigns matching
  task and event links and retains shared records, authorship and invitation
  history. Removed users can sign in again and receive a new invitation.
- Server authorization changes at commit. Visible workspace tabs check every
  15 seconds and on restore or return. Revocation and session expiry have
  separate notices without wedding details.
- Integration tests cover authorization, cross-wedding isolation, concurrent
  removals, stale confirmations, session revocation and record preservation.
  Chrome tested separate Admin and Manager sessions with disposable data,
  cancellation, offline retry, removal, dashboard denial and the access
  notices. Checked widths of 320, 390, 768 and 1440 pixels.
- Confirmed that an unsaved event edit does not block revocation and that
  an expired session opens the separate expiry notice. Formatting, lint,
  type checks, 26 unit tests, 26 integration tests and production build passed.
- Phase 3 review fixes require the current membership tag on removal. Missing
  tags return 428 and stale tags return 412 after a Manager rejoins. Session
  checks time out after 10 seconds so the next poll can retry without logout.
- Removal tests used disposable accounts. Task assignment UI belongs to
  the future task feature.

## 2026-12-22 — Organizer Management Phase 3 complete

- Resolved both removal review findings. Chrome confirmed that a stalled
  session check timed out without logging the user out and the next poll
  detected removal.
- Fixed signup after development server reloads by refreshing the cached
  Mongoose session schema. Added a regression test. Formatting, lint, type
  checks, 27 unit tests, 26 integration tests and production build passed.
- A real invitation reached the Resend account inbox. The recipient signed
  up with the invited address and accepted. MongoDB confirmed active Manager
  membership in the intended wedding. Delivery to other addresses still
  requires a verified sender domain.
- Invitation signup can still create an account with a different email.
  Acceptance blocks that account. Earlier validation and clearer delivery
  failure feedback remain open improvements.

## 2026-12-22 — Organizer Management Phase 4 complete

- The creator can promote one active Manager to Co-Admin and demote them
  back to Manager. Co-Admins can manage invitations and Managers. The creator
  must demote a Co-Admin before removing them.
- Role changes preserve the organizer's session. The next session check
  refreshes permissions and informs the organizer of their new role.
- The API checks membership revisions and serializes concurrent promotions.
  Integration tests cover permissions, competing promotions, stale changes
  and continued access after demotion.
- Review fixes keep the event form's original revision and block stale
  edits after a role refresh. Organizer lists refresh on tab return and
  browser restore. Disabled Co-Admins release their slot and return as
  Managers if the creator promoted a replacement during their absence.
- 28 unit tests and 29 integration tests passed, including visibility and
  restore notifications, concurrent edits and reactivation before and after
  replacement. Formatting, lint, type checks and the production build passed.
- Code review and manual QA are complete. The project owner approved the
  fixes for release on the dev branch.

## 2026-12-22 — Wedding Events Phase 4 designs finalized

Fetched all 26 coordinator screens from the
[Make My Marriage Stitch project](https://stitch.withgoogle.com/projects/4748864250693620260)
and checked their content against the three approved prompts.

- **8 form screens** cover event creation and editing across desktop, tablet
  and mobile, including the desktop dropdown and mobile selection sheet.
- **10 display screens** cover event lists, assigned and unassigned event
  details, and the selected day's agenda on the calendar.
- **8 interaction screens** cover search results, no matches, a creator-only
  roster, an unavailable coordinator, loading failure, and confirmation of
  assignment or removal.

The planned flow allows one optional coordinator from the wedding's active
organizers. Upcoming events support assignment, reassignment and unassignment.
Completed and cancelled events remain read-only. Assignment grants no new
permissions. Implementation and application testing are pending.

## 2026-12-29 — Wedding Events Phase 4 pushed to dev

Pushed coordinator assignment, review fixes, tests and API documentation
to GitHub in [afac5ff](https://github.com/pravin-mishra123/NamasteAI/commit/afac5ff2905d2f53f3a3bba80d39f4d09c6f5e7f).

- Organizers can select themselves or another active organizer from their
  wedding, change the coordinator or leave an event unassigned. The form
  uses a searchable desktop picker and a mobile bottom sheet.
- Event cards, event details and the calendar agenda show the coordinator.
  Assignment links on upcoming events open the picker in the edit form.
  Cancelled and completed events show the assignment without edit controls.
- The picker reloads the roster on tab return. A removed selection prompts
  the organizer to choose again without clearing the other fields. Removing
  a Manager clears their assignments and advances affected event revisions.
- All 30 integration tests passed, including wedding isolation, self-assignment,
  reassignment, unassignment, inactive accounts and stale edits.
- Assignment links open the picker and duplicate names show email addresses.
  Manager removal explains that events are preserved and assignments cleared.
- After a wedding revision conflict, the editor retries once for the same
  wedding and time zone using the original event revision and draft. Reloading
  with unsaved changes requires explicit confirmation.
- All 37 unit tests passed, including conflict recovery and read-only states.
  Formatting, lint, type checks and the production build passed.
- Browser retesting remains for desktop and mobile assignment links,
  duplicate names, keyboard navigation, roster retry and draft recovery
  after removing a Manager in another tab.

## 2026-12-29 — Wedding Events Phase 5 implementation

- Fetched 28 Stitch screens covering upload, display and publication. Create
  and edit support optional cover upload, preview, progress, cancellation,
  retry, replacement and confirmed removal. Cards and details display a
  fallback when a cover is absent.
- Organizers can publish upcoming events and unpublish published events,
  including completed ones. New and reactivated events start unpublished.
  Cancellation clears publication. Publication marks eligibility for the
  future wedding website. It sends no notifications and grants no public access.
- **Temporary storage** — Cloudflare R2 is not configured. The private
  MongoDB `eventCovers` collection supports development and QA. The app
  validates JPEG, PNG and WebP images (10 MiB, 40 MP maximum) and stores a
  WebP preview up to 1600 × 900. Originals are not retained. Unattached
  previews expire after 24 hours. Replacement, removal and event deletion
  retire old previews when the event change commits.
- All 31 integration tests passed, including image validation, wedding
  isolation, replacement, stale writes, cleanup and publication transitions.
  All 38 unit tests, lint, type checks and the production build passed.
- 2026-12-30 QA fixes allow dropping a replacement onto the current cover.
  New uploads retain the full frame. The editor and details share a 16:9
  preview with Fit and adjustable Fill. Earlier cropped previews require
  re-uploading the original photo to recover any discarded pixels.

## 2026-12-30 — Wedding Events Phase 5 review and QA fixes

- Cover uploads share the organizer limit of 120 requests per minute per
  account. Throttled uploads return 429 and Retry-After before reading the
  body. An expired session bypasses the unsaved-changes prompt on redirect.
- Cancelling a published event now explains automatic unpublishing and the
  need to publish again after reactivation.
- Retest replacement by drag and drop, square photo framing, upload recovery
  and publication confirmations on desktop and mobile.

## Cloudflare R2 migration required before production

R2 is not configured. Development and QA can continue with MongoDB.
Adding credentials alone will not switch the storage provider.

1. Configure a private R2 bucket, restricted server credentials and CORS for
   the app origins. Keep secrets out of source control.
2. Replace server-buffered uploads with signed staging uploads following
   the [media API](API_SPECIFICATION.md). Retain rate limits, wedding access
   checks, image validation and metadata stripping. Serve only validated
   images through authorized reads. Schedule cleanup for abandoned uploads.
3. Copy each referenced WebP from `eventCovers` into its wedding's private
   storage. Preserve `coverMediaId`, `coverPosition` and publication state.
   Only stored previews can be migrated. Original files are unavailable.
4. Reconcile counts and verify image integrity, framing, cross-wedding
   isolation, replacement and deletion. Account for writes during migration.
   Keep MongoDB as a rollback option until R2 reads and writes are verified.
   Then retire the temporary collection.
5. Migrate attached originals from `expenseReceipts` separately from event
   covers. Preserve wedding ownership, receiptMediaId, MIME type, file name
   and download bytes. Skip abandoned uploads. Verify authorization, hashes,
   replacement, deletion and rollback before retiring MongoDB bytes.
6. Apply the private media pipeline to future vendor documents and wedding
   gallery uploads, with separate access policies for each purpose.

## 2026-12-30 — Tasks & Checklist Phase 1

- Reviewed 16 Stitch screens and the checklist illustration. Adapted the
  mobile list and tablet form from the available layouts.
- Added the empty checklist, newest-first list, pagination and creation
  form. Tasks start in To Do with Medium priority by default. Organizers
  can add a description, category, deadline, organizer and upcoming event.
  Existing weddings get missing default task categories when opening setup
  for a new task.
- The server validates wedding membership and linked records. Retries
  reuse the submission key. Overdue labels follow the wedding time zone.
- Task creation checks the original account and wedding before accepting
  a submission. The deployment script registers all five task indexes,
  including the unique retry index. Verified on a disposable database.
  Run `npm run db:indexes` against the deployment database before rollout.
- Cancel and Back to Tasks preserve the originating checklist page.
  Checked assigned and unassigned cards with the task stylesheet in isolated
  Chrome frames at 412 × 924 and 768 × 1024. Desktop widths apply only
  above a 925px container width.
- Formatting, lint, type checking, 41 unit tests, 34 integration tests
  and the production build passed. Tests covered retries, wedding isolation,
  deadlines and event links. Both pages redirected signed-out visitors to
  login and the API returned 401. Full in-app retesting of the card layout
  and page navigation after the QA fixes remains unconfirmed.
- Editing, completion, deletion, filters, custom categories, board view
  and starter checklists remain outside Phase 1.

## 2026-12-30 — Tasks & Checklist Phase 2

- Located 36 named Phase 2 Stitch frames. Used representative desktop,
  tablet and mobile designs with the existing organizer navigation, Events
  layout, form controls and confirmation dialogs. Kept the three approved
  task statuses. Duplicate Task and In Review remain outside scope.
- Open task details from a title or action menu. Editing supports
  reassignment, optional field clearing, linked events and status changes.
  Back and Cancel retain the checklist page. Completed tasks are read-only
  until reopened to In Progress, and can be deleted with confirmation.
- Writes check account, wedding and task revision. Stale edits retain
  the draft until an explicit reload. Removing an organizer advances
  affected task revisions. Deletion hides the task and clears its links,
  preserving the creation key to prevent replay.
- Confirmation dialogs retain the task revision and title shown when opened.
  A refresh after remote completion preserves the open draft, warns the
  editor and blocks stale saves. Direct visits to edit a completed task
  still redirect to details. Isolated Chrome checks with simulated refreshes
  verified completion and deletion headers and draft retention.
- QA fixes keep long titles inside dialogs, show the edited title when
  confirming completion and restore the previous status on cancellation.
  Task details use the picker’s role labels. Mobile form controls follow
  visual order. Isolated Chrome checks at 412 × 924 and 1366 × 768 covered
  160-character titles, draft retention and visible control order.
- Formatting, lint, type checking, 45 unit tests, 34 integration tests and
  the production build passed. Signed-out list, detail and edit requests
  redirected to login. The individual task API returned 401.
- The organizer approved Phase 2 after the review and manual QA fixes.

## 2026-12-30 — Tasks & Checklist Phase 3 planning

- Plan search, filtering, sorting, All Tasks and My Tasks, and custom task
  categories. Preserve the current list context when opening and returning
  from task details, editing and creation.
- No Phase 3 task screens were identified in the Stitch project. Desktop,
  tablet and mobile designs are next. Development has not started.
- Board view, dashboard totals and starter checklists remain separate work.

## 2026-12-31 — Tasks & Checklist Phase 3

- Identified 64 of 66 requested Stitch frames and reviewed representative
  layouts. Adapted the mobile list from My Tasks and the tablet category
  picker from desktop and mobile. Kept the shared organizer workspace,
  navigation, task cards, forms and dialog styles.
- Added All Tasks and My Tasks, literal title and description search,
  eight sort orders and filters for status, priority, assignee, category,
  event and wedding-local deadlines. Active chips and separate clear
  actions let organizers refine results. List context travels with links
  to details, editing, creation and category management.
- Organizers can [manage task categories](http://localhost:3000/tasks/categories).
  Default categories are protected. Custom names are unique within the
  wedding's task categories, including archived names. Archiving keeps
  existing links and removes the option from new assignments. Renaming
  and archiving require the category revision.
- Formatting, lint, type checking and the production build passed.
  Isolated Chrome checks with synthetic data at 412 × 924, 768 × 1024
  and 1440 × 1024 verified the toolbar, filters, sorting, My Tasks,
  category selection and Add Category dialog. Signed-out requests to
  My Tasks and Manage Categories redirected to login. The API returned 401.
- Selected archived categories retain their names and an archived label
  in the filter panel and chips. The picker explains its 100-selection
  limit. Chrome checks at all three sizes verified swapping a selection
  at the limit while preserving the search and status filter.
- 49 unit and 35 integration tests passed, including combined filters,
  category counts, stale changes, archived links and wedding isolation.
- The organizer approved Phase 3 after the archived category and selection
  limit fixes. Phase 4 covers the Kanban board and drag-and-drop status
  changes. Dashboard totals and starter checklists remain planned for Phase 5.

## 2026-12-31 — Tasks & Checklist Phase 4

- Located 75 Phase 4 Stitch frames and inspected representative desktop,
  tablet and phone designs. Reused the existing organizer shell, checklist
  toolbar, task records, dialogs and revision-checked updates.
- List is the initial view. The switcher remembers each organizer’s choice
  in the current browser. Board columns include all matching tasks across
  list pages, with counts and the selected sort order. Same-column drops
  leave the order unchanged.
- Drag from the card body, title or handle, or use the action menu. Tablets
  can scroll across columns. On phones, start horizontally to drag onto
  status targets or use the movement sheet. Completion
  and reopening require confirmation. Completed tasks reopen to In Progress.
- Board queries return individual rows and derive counts without packing
  the checklist into one MongoDB document. Failed moves queue by task for
  independent retry or dismissal. Applying filters resets pagination.
- Isolated Chrome checks with simulated saves covered dragging from titles
  and descriptions, two concurrent failures, retry and filter navigation
  from page 3. At 412 × 924 with touch emulation, a horizontal drag opened
  completion confirmation. The reopen button and toast fit the viewport.
- Formatting, lint, type checking, 51 unit tests, 36 integration tests
  and the production build passed. Signed-out board access redirected to
  login. Isolated Chrome checks with simulated requests at 1440 × 1024,
  768 × 1024 and 412 × 924 covered pointer or menu movement, revision
  conflicts and offline retry. Mobile checks included cancelling completion.
- All Tasks / My Tasks and List View / Board View share the Events switch
  styles. Chrome checks at 1366, 768, 412 and 320 pixels confirmed matching
  active colors and heights without overflow.
- Phase 4 approved after review and manual QA fixes. Physical touch gestures,
  cross-session persistence and concurrent signed-in edits were not
  independently verified in the final browser checks.

## 2026-12-31 — Sign-in reliability

- Reuse the MongoDB client after missed heartbeats so transaction sessions
  and models stay on the same connection. A regression test simulates a
  missed heartbeat. Signup, login and session lookup passed against the
  local server. The temporary account and its sessions were removed.

## 2026-12-31 — Tasks & Checklist Phase 5

- Located 39 Stitch screens and reviewed representative dashboard, entry,
  selection, review and success layouts. The existing organizer shell and
  wedding editor remain in place.
- Wedding Overview shows clickable task counts, completion progress,
  overdue warnings and up to five upcoming tasks in wedding time. A wedding
  without tasks offers manual creation or the optional starter checklist.
- Organizers can search 32 suggestions in eight groups, select individual
  tasks or groups, review, cancel, retry or import. Tasks start unassigned
  in To Do without dates or events. Matching active categories are reused.
  Imports retain their suggestion IDs after edits and soft deletion.
- Integration checks covered wedding isolation, overlapping imports, retries,
  soft deletion, local date boundaries and index deployment. Signed-in Chrome
  checks with a disposable database covered empty and populated dashboards,
  cancel and resume, a simulated network failure, retry, all 32 imports,
  pagination and returning to a completed checklist. Checked the review
  dialog at 1440, 768, 412 and 320 pixels.
- Review fixes persist receipts even for zero-add imports and cap incomplete
  progress at 99%. Regression checks cover replay, changed selections and
  the transition from 199 to 200 completed tasks.

## 2027-01-01 — Tasks & Checklist Phase 5 approved

- Phase 5 was approved after the review fixes, completing the planned
  Tasks & Checklist scope. Formatting, lint, type checking, 52 unit tests,
  39 integration tests and the production build passed.
- Before production, run `npm run db:indexes` for the starter task and
  import receipt indexes. Physical-device verification remains pending.

## 2027-01-01 — Expense Management Phase 1

- Located 63 expense screens and the empty-state illustration in Stitch.
  Reused the organizer shell, navigation, event picker and form styling.
  The desktop table becomes expense cards on tablets and phones.
- Expenses record a title, positive INR amount in integer paise, wedding
  category, local date, payer, optional event and notes. The signed-in
  organizer is recorded separately. Completed events are eligible for
  historical payments. Cancelled events cannot receive new links.
- The API checks account, wedding, membership and linked records. Retrying
  the same submission returns the original expense. Totals cover every
  page and preserve paise even beyond JavaScript's safe integer range.
- Signed-in Chrome checks used a temporary database at 1440, 768, 412 and
  320 pixels. Tested the empty state, validation, cancelling and continuing
  edits, mobile event picker, a lost response after a successful save,
  retry and the resulting single expense. Unit and integration tests cover
  currency, isolation, duplicate submissions, pagination and index creation.
- Phase 1 was approved after review and QA fixes. Responsive cards now
  keep amounts on one line. After an uncertain save, organizers can retry
  the original expense or confirm revised details using the same key.
  Chrome checks confirmed that a lost response followed by an edited retry
  left only the original payment.
- The organizer header now links the wedding rings and brand name to the
  homepage. Formatting, lint, type checking, 56 unit tests, 40 integration
  tests and the production build passed.
- Run `npm run db:indexes` before production. Physical-device checks
  remain pending. Later phases cover details, edits and deletion,
  search and categories, analytics, receipts and export. Vendor links await
  Vendor Management. Receipt storage requires Cloudflare R2.

## 2027-01-01 — Expense Management Phase 2

- Reviewed all four Stitch design groups for expense history and details,
  editing, confirmation and recovery, and role-specific controls. Reused
  the organizer layout and Phase 1 form across responsive layouts.
- Managers can add and view expenses, including their own, but cannot edit
  or delete any entry. The API rechecks active Admin membership inside the
  wedding transaction. Direct Manager edit links explain the restriction.
- Editing preserves the original creator and revision. Existing archived
  categories and cancelled events can remain linked. Stale saves retain
  the draft and warn before reloading. Stale deletions require review.
- Confirmed deletion removes the expense from history, totals and event
  dependencies. The stored record retains its creation key to prevent a
  late retry from recreating the payment. No restore action is available.
- Phase 2 review fixes preserve the original creation response after edits
  and recognize unchanged archived categories and cancelled events even
  when IDs use uppercase letters. Integration coverage includes older
  expenses saved before creation snapshots were introduced.
- Formatting, lint, type checking, 56 unit tests, 41 integration tests and
  the production build passed. Chrome with disposable MongoDB data verified
  creation, list widths at 1440, 768, 412 and 320 pixels, mobile actions,
  editing from details, Manager restrictions and deleting the last entry.
- Phase 2 was approved after review fixes. Physical-device checks remain
  unverified. Analytics, receipts and export remain for later phases.
  Receipt storage still requires Cloudflare R2.

## 2027-01-01 — Expense Management Phase 3

- Located 78 Stitch screens across all three design groups. Used desktop,
  tablet and mobile references while retaining the organizer shell and
  actual spending scope.
- Search titles, notes and payer names. Combine categories, linked events
  (including no event) and inclusive dates. Date shortcuts use wedding
  local time. Sort by date or amount. Matching spend across pages appears
  separately from overall wedding totals.
- History links preserve search, filters, sort and pagination through
  details, editing, creation and category management.
- Review fixes apply rapid chip removals to the latest requested filters.
  Duplicate event names include the wedding-local date and time in both
  the picker and selected chips. Cancellation labels remain visible.
- Expense counts and INR amounts include English words alongside the
  numbers. The amount preview updates while typing and includes paise.
- Admins and Co-Admins can create, rename and archive custom expense
  categories. Default categories are protected. Historical payments keep
  archived labels, and archived names stay reserved. Managers can filter
  and use active categories when recording expenses.
- Chrome checks with disposable MongoDB data covered list widths of 1440,
  768, 412 and 320 pixels, mobile search and sorting, date validation,
  filters, returning from details, category creation, renaming, archiving
  and Manager restrictions. Follow-up checks covered rapid filter removal,
  duplicate event dates and amounts in words. Physical devices remain unverified.
- Phase 3 was approved after the review fixes and amount display update.
- Formatting, lint, type checking, the production build and 60 unit tests
  passed. All 44 integration tests passed when run sequentially, including
  the production index script. One event edit test timed out during a
  concurrent build and passed on the sequential run.
- Analytics, receipts and export remain for later phases. Cloudflare R2
  is still required for receipt storage.

## 2027-01-01 — Signup reliability

- Reproduced a persistent signup 503 when a route registered a Mongoose
  model during the initial connection. Model initialization now waits for
  the database. The startup regression test failed before the fix and
  passed afterward.
- Verified signup, login and session lookup on localhost with Atlas.
  Removed the disposable account and its sessions after verification.

## 2027-01-01 — Desktop organizer navigation

- The header toggle switches between a 256 px sidebar and a 72 px icon rail.
  Successful login or signup starts expanded. The browser remembers changes
  across navigation and refreshes within the current browser session.
- The current section stays highlighted. Icons show labels on hover or
  keyboard focus, and the transition respects reduced motion preferences.
- Verified both widths, navigation across all five sections, refresh,
  active links and tooltip labels in Chrome. Drawer checks passed at 1024,
  768, 412 and 320 px in emulation. Physical devices remain unverified.
- Verified in Chrome that signing out and back in restores the expanded
  sidebar. A failed login leaves the preference unchanged. All 61 unit tests
  and 7 authentication integration tests passed, along with formatting,
  lint, type checking and the production build.

## 2027-01-02 — Expense Management Phase 4

- Reviewed the Stitch dashboard, drill-down and Wedding Overview designs.
  Expense History and Analytics share the organizer layout and view switcher.
- All organizers can review totals, counts, average and highest expenses,
  the five largest payments, category and event breakdowns and daily,
  weekly or monthly trends. Select a date range or open matching history
  from a chart. Archived categories, cancelled events and expenses without
  an event remain identifiable. Weeks start Monday.
- Wedding Overview shows the total, three leading categories and three
  recently added expenses. Add and detail links return to Overview.
  Existing Admin-only edit and delete permissions are unchanged.
- The summary API uses the signed-in wedding, excludes deleted expenses and
  uses exact paise totals. Vendor grouping awaits vendor links. Receipts
  and export remain separate work. Cloudflare R2 is required for receipts.
- Chrome checks with a temporary database covered empty and populated views,
  custom date validation, trend and category links to matching history,
  both breakdowns, long titles and Overview links to Add and Details.
  Layouts fit at 320, 412, 768, 1024, 1280 and 1440 px in emulation.
  Physical devices remain unverified.
- All 45 integration tests passed. Coverage includes
  wedding isolation, rounding, deleted expenses and historical labels.
  Signed-out requests redirect to login or return 401 from the API.
- Phase 4 review fixes verified in Chrome with an isolated database. Retry
  recovered the dashboard summary after a simulated failure. Keyboard focus
  and hover preview chart points without changing the selected period.
  Selecting January and tabbing past later months opened January history.
  All 66 unit tests passed, including singular and plural accessible labels
  for daily, weekly and monthly trends.
- Phase 4 was approved after code review and manual QA fixes. Formatting,
  lint, type checking and the production build passed.

## 2027-01-02 — Expense Management Phase 5

- Reviewed Stitch designs for upload, viewing and history. All organizers
  can attach one JPEG, PNG or WebP when recording a new expense and view
  or download saved receipts. Admins and Co-Admins can replace or remove
  receipts on existing expenses. Changes take effect only on save.
- MongoDB stores private originals separately from expenses. The server
  checks wedding access, uploader, revision, image format, size (10 MiB)
  and pixel count (40 MP). Unattached uploads expire after 24 hours.
  Run the deployment index script to enable automatic cleanup in production.
- Chrome checks used a disposable local database. Verified invalid file
  feedback, drag-and-drop, saving, history preview, zoom, rotation, reset,
  replacement undo and removal. Checked widths from 320 to 1440 px.
- Verified 10 MiB uploads and byte-for-byte streamed downloads locally.
  Concurrent uploads reserve the full file size atomically. Older receipts
  count toward the quota. Expiry, replacement, removal and expense deletion
  release space. Reservations ignore expired uploads even before cleanup.
- Before deployment run `npm run db:indexes`, configure `CRON_SECRET` and
  verify the five-minute receipt cleanup schedule. A live Vercel upload
  and download test remains pending.
- All 66 unit and 49 integration tests passed, including private access,
  transaction cleanup, replay and the production expiry index. Formatting,
  lint, type checking and the production build passed.
- Phase 5 was approved after the upload and storage quota fixes.
  Physical camera and touch testing, Cloudflare R2 migration and expense
  export remain pending.

### 2027-01-02 — PDF receipt support

- Organizers can upload and download multi-page PDF receipts up to 10 MiB.
  Admins and Co-Admins can replace an image with a PDF or vice versa.
  Preview PDF pages directly in the receipt viewer using the built-in
  page controls and zoom. Download saves the original file. Rotation
  remains image-only.
- The server checks PDF structure and rejects encrypted files, scripts and
  embedded attachments. The same wedding access, storage and expiry rules
  apply to images and PDFs.
- All 66 unit and 49 integration tests passed. Verified image-to-PDF
  replacement, quota accounting, byte-for-byte download with the correct
  filename, removal and rejection of mislabeled, truncated and scripted
  files. Chrome checks at 412 and 1280 px verified that both pages of a
  sample PDF rendered, zoom worked and Download retained white text before
  and during hover. Live deployment checks remain pending.
