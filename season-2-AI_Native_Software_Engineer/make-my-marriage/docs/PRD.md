# Make My Marriage — Product Requirements Document (PRD)

**PRODUCT DEFINITION / RELEASE 1**

## Your Wedding. Your People. One Platform.

A wedding-centric, collaborative web application for couples and their families, with a seamless, login-free experience for guests.

| **Document control** | **Details**                                                                 |
|----------------------|-----------------------------------------------------------------------------|
| Version              | 1.0                                                                         |
| Date                 | 08 December 2026                                                            |
| Status               | Approved feature baseline; proposed defaults pending targeted confirmation  |
| Audience             | Product owner, design, engineering, QA and operations                       |
| Release              | V1 web application; India-first                                             |
| Source of truth      | Product discovery answers (30 decisions) and approved feature specification |

## Product at a glance

One wedding workspace • One wedding per organizer account • Two organizer roles • No guest login • 18 functional modules • Three proposed website themes.

## Document map

- [Product vision & scope](#product-vision--scope)
- [Access model & user journeys](#access-model--user-journeys)
- Functional requirements for all 18 modules (sections 03–09)
- Business rules and data consistency (section 10)
- Non-functional requirements and launch controls (section 11)
- Delivery sequencing, metrics and acceptance (section 12)
- Decision register and future scope (section 13)

This PRD specifies what the product must do; UI design, API contracts, database schema and system architecture are separate follow-on deliverables.

01 / PRODUCT OVERVIEW

## Product vision & scope

### Problem statement

Indian weddings involve many events, family members, tasks, vendors, expenses and guest invitations. Information is fragmented across messaging apps, spreadsheets, phone calls and photo-sharing links. Couples need one place to coordinate preparations without turning family members or guests into project-management specialists.

### Objectives

- Centralize wedding plans, assigned work, vendors and actual spending in one shared workspace.

- Make invitations and household RSVP simple; provide reliable attendee counts for each event.

- Give guests an accessible wedding website, private photo-sharing experience and embedded live stream without account registration.

- Launch a usable public product with a deliberately small permission model, low operational complexity and clear privacy controls.

### Target users

| **Persona**                      | **Primary need**                                                                                         |
|----------------------------------|----------------------------------------------------------------------------------------------------------|
| Bride / groom (Admin)            | Create the wedding, plan and coordinate, invite or remove managers.                                      |
| Family / friends (Manager)       | Manage the same wedding data, complete tasks and coordinate guests.                                      |
| Guest / household representative | View invitation, RSVP for household, get event details, access permitted photos or stream without login. |

### Release boundaries

V1 includes the 18 modules in sections 03–09. P0 = core planning release; P1 = additional launch experience. Both are part of the proposed V1 scope; priority indicates build order, not unilateral removal. No commercial pricing, payment collection or native mobile app is assumed.

### Success definition

A family can create a wedding, invite organizers, manage tasks and expenses, invite households, receive RSVP responses and share the wedding website, photographs and stream through a single product. Guests complete core journeys on mobile without signing in.

02 / USERS & EXPERIENCES

## Access model & user journeys

| **Capability**                                                                                           | **Admin**      | **Manager**    | **Guest**             |
|----------------------------------------------------------------------------------------------------------|----------------|----------------|-----------------------|
| Own account / login                                                                                      | Yes            | Yes            | No                    |
| View and edit wedding, events, tasks, vendors, guests, invitations, website, media and streams | Yes            | Yes            | No                    |
| View and add expenses | Yes | Yes | No |
| Edit or delete expenses, including one's own | Yes | No | No |
| Manage expense categories | Yes | No | No |
| View organizer list                                                                                      | Yes            | Yes            | No                    |
| Invite / resend / remove managers                                                                        | Yes            | No             | No                    |
| View published wedding website                                                                           | Yes            | Yes            | Yes\*                 |
| View own invitation / submit RSVP                                                                        | Via management | Via management | Valid link            |
| View / upload photos                                                                                     | Yes            | Yes            | Valid authorized link |
| Delete or moderate media                                                                                 | Yes            | Yes            | No                    |

\* Subject to website visibility. Guest links grant limited access, not application roles. Destructive workspace deletion and second-Admin onboarding are provisional exceptions (page 14).

### Primary user journeys

**J-01 Create a wedding** Register → create wedding → become Admin → invite Managers → optionally promote one Manager → add events and tasks → publish website.

**J-02 Join a wedding** Receive email → open valid organizer invitation → register or sign in with matching email → join as Manager → use shared dashboard.

**J-03 Plan and track** Create event → assign tasks → add vendors and actual expenses → monitor completion and costs from dashboard.

**J-04 Invite a household** Add guest → select invited events → generate unique link → email or manually share → guest RSVPs and specifies companions → organizer views counts.

**J-05 Attend and share** Open website/invitation → view event directions → scan authorized QR → upload/view photos as permitted → download allowed photos.

**J-06 Remote guest** Open published or authorized wedding page → view enabled YouTube player → watch recording if available.

### Navigation

Organizer: Dashboard, Events, Tasks, Organizers, Expenses, Vendors (My Vendors / Discover), Guests (Guests / Invitations / RSVP / Reminders), Wedding Website, Gallery (Albums / QR Codes), Live Streaming, Settings / Profile. Guest: invitation and RSVP, wedding home/events, gallery and stream where permitted.

03 / FUNCTIONAL REQUIREMENTS

## Accounts, wedding & dashboard

### 01 Authentication & account management

P0 \| Secure organizer access.

**FR-01.1** Register with name, email and password without mandatory email verification; log in, log out, change password while signed in and manage name and optional profile photo/contact. Forgotten-password recovery is deferred to V2.

**FR-01.2** Accept email-bound organizer invitations. An account may belong to at most one wedding at a time; existing membership blocks joining or creating a second wedding.

**FR-01.3** Maintain authenticated sessions, revoke access on removal, handle expired or invalid links and display actionable errors.

**Acceptance criteria** A newly signed-in account can create a wedding without email verification. An invited account joins only the intended wedding; duplicate or cross-wedding joins fail. Guests can RSVP without authentication.

### 02 Wedding workspace

P0 \| Create a single shared source of wedding data.

**FR-02.1** Create and edit wedding name, bride/groom names, main wedding date, location, optional cover image, description and contact information.

**FR-02.2** Generate a unique wedding identifier and available website slug. All wedding data belongs to that workspace, not to the creating organizer.

**FR-02.3** Show countdown from wedding date; after the date, show a completed/past-wedding state. No separate bride/groom workspaces.

**Acceptance criteria** Creating a wedding associates the creator as Admin; another authorized organizer sees the same updated wedding data after refresh. A duplicate slug is rejected.

### 03 Organizer dashboard

P0 \| Show planning status and actionable summaries.

**FR-03.1** Show countdown, event count/upcoming events, task totals/status/overdue/completion, actual expense total and breakdown, vendor count, organizer count, guest invitations and RSVP totals.

**FR-03.2** Show confirmed and expected attendees separately; display upcoming tasks and quick actions for adding events, tasks, expenses and guests.

**FR-03.3** Use the same dashboard for both roles; refresh on navigation or manual refresh, without real-time synchronization.

**Acceptance criteria** Changes to underlying records appear after refresh; totals match source records. An empty wedding has useful onboarding prompts, zero totals and no misleading percentages.

04 / FUNCTIONAL REQUIREMENTS

## Collaboration, events & tasks

### 04 Organizer & manager management

P0 \| Collaborate with individual organizer accounts.

**FR-04.1** Admins invite managers via name/email, view pending and accepted invitations, resend or revoke pending invites, and remove managers. Managers can view the organizer list only.

**FR-04.2** Admin and Manager share wedding planning permissions. Only the Wedding Creator can promote one active Manager to Co-Admin or demote the Co-Admin to Manager. Both Admins can invite and remove Managers and manage pending invitations. The Creator cannot be removed or demoted. Role changes preserve membership, planning data and sessions.

**FR-04.3** Removing a manager immediately revokes wedding access without deleting shared tasks, expenses or guest records. Reassign or unassign their tasks.

**Acceptance criteria** A manager cannot invoke invite/remove actions, including via direct request. An expired or revoked invitation cannot be accepted. Existing wedding data remains after removal.

### 05 Wedding event management

P0 \| Schedule multiple wedding ceremonies.

**FR-05.1** Create, view, edit and delete custom or suggested events (Roka, Haldi, Mehendi, Sangeet, Wedding, Reception, etc.). Store name, date, start time, optional end time, venue/address, map link, description, dress code, cover and coordinator.

**FR-05.2** Support chronological list and calendar views; upcoming/completed/cancelled status; validate end time after start and display event times in the wedding time zone.

**FR-05.3** Associate events with tasks, expenses, vendors, invitations, albums and streams. Control publication; handle linked records explicitly on cancellation/deletion.

**Acceptance criteria** An event can be created, edited and displayed chronologically; cancelled events no longer count as active attendance. Deletion warns of linked records and must not silently erase unrelated expenses or media.

### 06 Task & checklist management

P0 \| Track wedding preparation and assignments.

**FR-06.1** Create/edit/delete tasks with title, description, category, optional event, assignee, due date, priority (low/medium/high) and status (To do/In progress/Completed).

**FR-06.2** Provide list and Kanban views, search/filter/sort, all tasks and my tasks, overdue indicators and custom categories. Proposed optional starter checklist.

**Acceptance criteria** Organizers can assign and complete a task; dashboard totals update. Completed tasks are not overdue; missing due dates do not create false overdue alerts.

05 / FUNCTIONAL REQUIREMENTS

## Expenses & vendor services

### 07 Expense tracking

P0 \| Track actual money spent, not a planned budget.

**FR-07.1** Create/edit/delete actual expense with title, positive INR amount, category, date, optional event/vendor, paid-by name, notes and receipt. Record adding organizer.

**FR-07.2** Show total actual spend and breakdowns by category/event/vendor. Provide search, filters, sorting, custom categories and proposed CSV/Excel export.

**FR-07.3** All active organizers can view and add expenses. Only the creator and Co-Admin can edit or delete expenses, including records added by Managers. Managers cannot edit or delete their own entries. No budget limits, unpaid balances, installments, payment schedules or payment processing.

**Acceptance criteria** Recording INR 10,000 and INR 5,000 produces INR 15,000 total. Editing or deleting records updates totals. Vendor agreed costs do not count until spending is recorded.

### 08 Vendor management

P0 \| Centralize service provider details.

**FR-08.1** Create/edit/delete vendors with name, category, contact person, phone, optional email, address, website, notes, optional quotation/contract and agreed service cost.

**FR-08.2** Associate a vendor with one or more events. Track status: Shortlisted, Contacted, Booked, Completed or Cancelled. Search/filter and provide call or manual WhatsApp contact links.

**FR-08.3** Show recorded expenses linked to the vendor separately from agreed service cost. No vendor login, approval, direct payment or automatic expense generation.

**Acceptance criteria** An organizer can book a vendor and link multiple events; agreed cost does not change actual spend. Deleting a vendor preserves historical expense records.

### 09 Vendor discovery

P1 \| Find nearby service providers without a marketplace.

**FR-09.1** Search by category and wedding location, manual location or permission-based current location using a location provider (candidate: Google Places).

**FR-09.2** Show available name, address, rating/review count, contact and website; provide directions link and option to add vendor to My Vendors within provider terms.

**FR-09.3** Handle denied location permission, missing data, no results, quota and provider errors; manual vendor entry remains available.

**Acceptance criteria** Searching a category/location returns available provider results or a clear empty/error state. Saving a result does not create an expense or booking. Provider selection, cost and data-use rights are implementation gates.

06 / FUNCTIONAL REQUIREMENTS

## Guests, invitations & RSVP

### 10 Guest management

P0 \| One primary invitee represents one household.

**FR-10.1** Create/edit/delete guest with name, email, optional phone, group, optional bride/groom/common classification, expected companion count, invited events and notes.

**FR-10.2** Show invitation and RSVP status, expected and confirmed counts. Search/filter, detect likely duplicates, and support proposed CSV/Excel import/export with validation and preview.

**FR-10.3** Maintain one invitation record per household; no individual companion records, accounts or attendance differences within that household.

**Acceptance criteria** A household with one primary invitee and three companions is one invitation and four expected attendees. Duplicate import rows are reported, not silently added.

### 11 Digital invitation management

P0 \| Send personalized invitations by email or manual share.

**FR-11.1** Generate an opaque unique URL per guest; show guest name, couple, invited events, date, venue and RSVP action. Preview invitation using a wedding theme.

**FR-11.2** Send individual/bulk email, resend, copy link and manual WhatsApp share. Track sending status; support revocation and regeneration.

**FR-11.3** Only valid links expose invitation-specific information. Public website must not expose household details or other guests’ invitation URLs.

**Acceptance criteria** Two households receive different links; each sees only its own invitation. A revoked link fails safely. Email failure is distinct from successful submission to provider.

### 12 RSVP management

P0 \| Capture household attendance without login.

**FR-12.1** Allow Pending, Accepted and Declined. Guest accepts/declines, enters non-negative companion count, and (proposed) selects invited events as one household. No extra-guest approval.

**FR-12.2** Allow guest to update response through valid link and organizer to edit on behalf of guest. Show confirmation and maintain one current response per household.

**FR-12.3** Show pending/accepted/declined and distinct confirmed attendee count plus event-wise counts; filter pending guests for reminders.

**Acceptance criteria** Accepted +3 yields four attendees; declining yields zero; repeat submission updates, not duplicates, the response. Uninvited or cancelled events cannot be selected.

07 / FUNCTIONAL REQUIREMENTS

## Communications & wedding website

### 13 Email & reminders

P0 \| Deliver essential communications without in-app notifications.

**FR-13.1** Send organizer invitation, guest invitation and RSVP confirmation email using predefined templates with personalized fields. Password reset email is deferred to V2.

**FR-13.2** Organizers can trigger pending RSVP reminders and event reminders for selected guests or groups; send relevant schedule changes and optional gallery/stream information.

**FR-13.3** Show basic queued/sent/failed status, handle retries without unintended duplicate sends, and rate-limit bulk communications. Automated scheduled reminders are provisional, not a confirmed requirement.

**FR-13.4** Respect applicable consent and communication preferences; prevent email recipients from seeing other guest addresses. No automated WhatsApp, SMS, push or in-app notifications.

**Acceptance criteria** A selected guest receives a personalized invitation; failed sends are identifiable and can be retried. A reminder targets only eligible selected recipients; accepted households are excluded from pending-RSVP reminders.

### 14 Wedding website

P1 \| Provide a simple, themed mobile-friendly wedding page.

**FR-14.1** Provide home with names, date, photo, welcome text and countdown; published event schedule, venue directions, selected contact, gallery access and enabled YouTube streams.

**FR-14.2** Offer three predefined themes (proposed: Royal Indian, Floral Romance, Modern Minimal); choose theme, edit slug, photo, text, displayed events and supported sections. Preview, publish/unpublish, copy and share URL.

**FR-14.3** Proposed visibility options: public or unlisted link access. Keep gallery and personalized invitations separately authorized. Never expose guest lists, expenses, tasks, vendor cost or internal contacts.

**FR-14.4** No drag-and-drop builder, custom domains, custom CSS or arbitrary page creation. Organizer can update published information without republishing a different URL.

**Acceptance criteria** A published page opens on a phone without login and shows only intended content; an unpublished page is unavailable to guests. Changing theme preserves content. A public page cannot grant unrestricted gallery or RSVP access.

### Guest-facing simplicity

Use large buttons, clear dates and venue information, minimal form fields and accessible themes. Guest language support (English/Hindi) is proposed; final copy and translations require validation.

08 / FUNCTIONAL REQUIREMENTS

## Private gallery & QR access

### 15 Photo gallery

P1 \| Collect and share wedding photos privately.

**FR-15.1** Organizers create, rename or delete event-specific/custom albums; upload multiple photos; view, move, hide/remove and download images.

**FR-15.2** Guests use authorized invitation/gallery links or QR to view and/or upload multiple photos to allowed albums without accounts. Permit downloads only when enabled. Guests cannot delete shared photos.

**FR-15.3** Private by default. Generate revocable, unguessable gallery access links with explicit view/upload scope; disable guest uploads and revoke access when needed.

**FR-15.4** Validate file type, size and content; enforce quota and upload abuse protection. Handle interrupted and failed uploads with retry feedback. Proposed: immediately publish guest photos with organizer removal; no direct video uploads in V1.

**FR-15.5** Support reporting or removal of unwanted images and prevent unauthenticated direct access to underlying storage. Any external video links, if included, are optional and not equivalent to private stored media.

**Acceptance criteria** A guest with upload-only access can upload but not browse; a viewer cannot upload unless permitted. Revoked links cannot obtain new media access. Organizer deletion removes the image from subsequent gallery views.

### 16 QR code management

P1 \| Provide frictionless venue-based photo sharing.

**FR-16.1** Generate downloadable printable QR codes for wedding website, authorized gallery viewing, photo upload, and optionally event album access.

**FR-16.2** Preview and share codes; scan opens the corresponding mobile page. Codes inherit underlying link permissions; revoking the link invalidates the code, and replacement codes can be generated.

**FR-16.3** No attendance check-in or guest authentication via QR. A displayed QR code is transferable, not evidence of guest identity.

**Acceptance criteria** A printed/scanned code opens the intended page with correct permissions on iOS/Android browsers. A revoked code fails safely, and a regenerated code works.

### Privacy boundary

Login-free links are bearer credentials: anyone possessing a valid shared link may use its permissions. Do not describe unlisted links or printed QR codes as identity-verified access. Guest-facing pages must explain photo sharing and provide a way to request removal. Organizers should choose view/upload scopes deliberately.

09 / FUNCTIONAL REQUIREMENTS

## Streaming, settings & support

### 17 Wedding live streaming

P1 \| Embed externally hosted wedding streams.

**FR-17.1** Organizers add a valid YouTube live/video URL, optional event, title, description, scheduled time and visibility; preview, edit or remove stream.

**FR-17.2** Guests watch enabled embeds on the wedding website or open YouTube directly. Retain recording link when the provider makes a recording available.

**FR-17.3** Show useful fallback if stream is offline, removed, private or embedding is disabled. No custom streaming, encoding, hosting or chat infrastructure.

**Acceptance criteria** A valid embeddable stream plays or shows provider state. Invalid or non-embeddable URLs get clear errors/fallback. Disabling visibility hides it from the website.

### 18 Wedding & account settings

P0/P1 \| Manage personal settings, shared wedding preferences and data.

**FR-18.1** Edit personal name, optional profile image/contact and password; log out. Edit wedding details and linked website, gallery, invitations and email preferences.

**FR-18.2** Provide clear access controls and confirm destructive actions. Proposed creator-only workspace deletion with reauthentication; no manager may delete the workspace.

**FR-18.3** Provide basic data export/deletion workflow and account removal; retain shared wedding records appropriately when a manager leaves. Handle backup expiry and retention transparently.

**FR-18.4** Provide public landing page, terms/privacy information and a support/contact route for access, email or media complaints. Operational support is not an additional wedding role.

**Acceptance criteria** Settings changes are reflected in the corresponding module. A manager cannot delete the workspace. A confirmed authorized deletion disables guest access and starts controlled data cleanup.

### Platform support boundary

A public product needs operational support and abuse handling, but no separate vendor, guest, professional planner or configurable super-admin product portal is included. Internal administration, if needed, is an operational implementation detail.

### External dependency boundary

Email delivery, location search, file storage and YouTube are third-party-dependent features. Provider selection and terms, quotas, attribution, security and costs must be verified before implementation. Unlisted YouTube streams can be forwarded and are not strictly private.

10 / DOMAIN RULES

## Business rules & data consistency

| **Rule ID**         | **Required behavior**                                                                                                                                                                                                                             |
|---------------------|---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| BR-01 Workspace     | Every organizer belongs to at most one wedding; every wedding can have multiple organizers. All private reads/writes must enforce wedding membership.                                                                                             |
| BR-02 Permissions   | Only Admins manage invitations and Managers. Only the Creator changes roles. One active Co-Admin is permitted. A disabled Co-Admin returns as Manager if replaced, otherwise as Co-Admin. |
| BR-03 Household     | One primary invitee plus N companions. Expected attendees = sum(1 + expected companions) for active invitations with estimates; missing estimates default to primary only.                                                                        |
| BR-04 RSVP          | Confirmed attendees = sum(1 + confirmed companions) for accepted active invitations; pending and declined contribute zero. Event totals count only accepted households selecting that event. Never sum event totals for unique wedding attendees. |
| BR-05 Costs         | Actual spend = sum of recorded expense amounts, not vendor quotes/agreed cost. Amounts are INR, positive, stored/calculated without floating-point rounding errors.                                                                               |
| BR-06 Task progress | Completion % = completed / all active tasks × 100; show zero or no-data state for no tasks. Overdue = incomplete and due date before current wedding-local date.                                                                                  |
| BR-07 Lifecycle     | Event cancellation hides active attendance and future event reminders; preserve records. Deletion must explicitly detach or remove affected associations without erasing independent financial/media records.                                     |
| BR-08 Links         | Invitation links identify one household; gallery links authorize specified access. Revocation and regeneration invalidate old links. Public website is not an authorization mechanism.                                                            |
| BR-09 Collaboration | No live synchronization; saved changes appear on refresh/navigation. Detect conflicting edits or use a documented safe overwrite policy.                                                                                                          |
| BR-10 Time          | Use wedding-local event times and dates; default Asia/Kolkata for India-first launch. Display date/time consistently across website, invitation and emails.                                                                                       |

### Conceptual data relationships

Wedding → Organizers, Events, Tasks, Expenses, Vendors, Guests, Website, Albums, Streams. Events relate to tasks, expenses, vendors, guest invitations, albums and streams. A Guest has one current household invitation and RSVP; albums contain photos and link permissions. This is a product relationship model, not a database schema.

11 / QUALITY & SAFETY

## Non-functional requirements

The following are proposed initial release targets, to be validated through engineering tests and provider cost analysis.

| **Area**                | **Requirement / proposed release target**                                                                                                                                                                    |
|-------------------------|--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| Responsive & accessible | Support current major desktop/mobile browsers, keyboard navigation, visible focus, accessible labels, alt text, readable contrast; aim for WCAG 2.2 AA. Guest journeys work at 360px width.                  |
| Performance             | Target p95 normal list/read response ≤ 1 second excluding network/provider latency; guest landing LCP ≤ 2.5s on representative mobile test profile. Paginate large lists and lazy-load gallery thumbnails.   |
| Capacity                | Initial test envelope: 10 organizers, 20 events, 1,000 household invitations, 500 tasks and 2,000 photos per wedding. Product quotas to be finalized; enforce safe limits.                                   |
| Security                | TLS, secure password storage, session protection, server-side role/tenant authorization, unpredictable revocable tokens, request validation, CSRF protection where relevant, rate limits and secure uploads. |
| Privacy                 | No public storage listing; scoped temporary media access; no guest links in analytics/referrers or application logs; data minimization and consent/disclosure for guest email and photo sharing.             |
| Reliability             | Avoid duplicate emails/RSVP records on retries; recoverable errors; scheduled backups and tested restore. Proposed recovery targets: RPO 24h, RTO 8h.                                                        |
| Media                   | Proposed JPEG/PNG/WebP, 10 MB per photo, 10 GB per wedding subject to cost validation; validate file signatures, strip sensitive metadata where feasible, scan uploads and reject unsafe files.              |
| Operations              | Track errors, email failures, quota and service health without an organizer-facing activity log. Provide support channel, data deletion workflow and incident response process.                              |

### Privacy and release readiness

Before public launch, review applicable privacy, consent, email, storage and provider obligations with qualified advice. Define deletion timelines, backup expiry, complaint handling and media retention. Avoid collecting guest data not needed to fulfill the experience.

12 / DELIVERY & VALIDATION

## Release plan & acceptance gates

| **Increment**               | **Scope and exit condition**                                                                                                                                    |
|-----------------------------|-----------------------------------------------------------------------------------------------------------------------------------------------------------------|
| A — Foundation (P0)         | 01–04, core 18: registration, wedding setup, roles and dashboard shell. Exit: cross-wedding isolation, role enforcement and invitation flows pass.              |
| B — Planning (P0)           | 05–08: events, tasks, expenses, vendor management; dashboard metrics. Exit: calculations, CRUD and linked-record behavior pass.                                 |
| C — Guest coordination (P0) | 10–13: households, invitations, RSVP and email/reminders. Exit: complete mobile guest flow and duplicate/retry cases pass.                                      |
| D — Wedding experience (P1) | 09, 14–17 and remaining 18: discovery, themes, publishing, gallery, QR and streaming. Exit: link scope, revocation, upload and provider fallbacks pass.         |
| E — Public launch           | Accessibility, security, backup restore, privacy review, usage limits, support, provider costs and pilot feedback. No release with unresolved critical defects. |

### End-to-end launch acceptance

- A couple creates one wedding and invites a manager; both can edit the same data, but manager cannot manage organizers or access another wedding.

- Create two events and a task, record a vendor cost and an actual expense; dashboard and expense totals agree with source data.

- Send a household invitation, RSVP +3, update it and decline; counts are correct and no login is requested. Manual WhatsApp sharing opens the same unique URL.

- Publish each theme, scan gallery QR, upload and view authorized images, revoke link, and verify access denial. Embed a test YouTube video and exercise unavailable-stream fallback.

- Test mobile usability, invalid/expired links, email failures, upload limits, tenant isolation, destructive confirmations, exports and backup recovery.

### Product metrics (proposed pilot targets)

Activation: ≥80% of pilot organizers create an event and task. Guest usability: ≥90% of test guests complete RSVP unaided. Reliability: zero known critical tenant-isolation defects; no unreconciled RSVP or spend totals. Track invitation delivery failures, RSVP response rate, photo upload failures and qualitative time saved. Targets are hypotheses, not observed results.

No delivery dates, team size, cost commitments or technology stack are imposed by this PRD.

13 / DECISIONS & CHANGE CONTROL

## Assumptions, exclusions & approval

The approved feature specification establishes the release baseline. The following defaults were proposed during discovery but not individually confirmed. They are recorded to prevent implicit scope expansion.

| **Open decision**            | **Proposed V1 default**                                                                                                                            |
|------------------------------|----------------------------------------------------------------------------------------------------------------------------------------------------|
| Admin onboarding / deletion  | Creator invites one additional Admin; only creator may delete workspace after reauthentication. Define account removal/transfer if creator leaves. |
| RSVP rules                   | Household selects invited events together; no predefined business companion cap, subject to reasonable input validation.                           |
| Task / expense / imports     | Optional starter checklist; actual spend only (confirmed principle); guest import/export and expense export enabled.                               |
| Email reminders              | Manual reminders included; scheduled automated reminders subject to approval, cost and consent.                                                    |
| Gallery media / moderation   | Photos only; optional external video links. Immediate visibility with organizer removal proposed; moderation/abuse controls required.              |
| Website / language           | Choose public or unlisted website; three themes. English dashboard and Hindi/English guest experience proposed.                                    |
| Retention / commercial model | Keep data until deletion within defined quotas; free initial launch proposed. Confirm storage limits, retention and funding before public release. |

### Explicit exclusions

Multiple weddings per account, complex RBAC, separate family workspaces, private expenses, budgeting, payment schedules/partial-payment management, vendor transactions or marketplace, guest accounts, individual family-member records, additional-guest approval, accommodation, travel/transport, automated WhatsApp/SMS, real-time collaboration, in-app notifications, activity logs, custom website builder, custom streaming, AI assistant/face recognition, shopping/inventory, gift/Shagun, catering system and native apps. Monetization and professional planner portal remain future considerations.

### Change control

**2026-12-19 — Release scope revision.** The product owner prioritized wedding
creation and onboarding next. Move forgotten-password requests, reset links
and recovery emails (FR-01.1 and FR-13.1) to V2. V1 acceptance excludes those
flows. Signed-in password changes and invitation identity safeguards remain
in scope. J-01 and FR-01 now reflect the existing open-signup decision.

Treat any scope change as a PRD revision: record decision, reason, affected requirement IDs, release priority and acceptance changes. Resolve provisional defaults before final design/build of affected modules. Next artifacts: user flows and wireframes, design system, high-level/low-level system design, data model, API contracts and engineering backlog.

Owner approval: feature baseline approved 08 December 2026. PRD V1.0 is ready for review; provisional defaults and quantitative targets remain subject to confirmation.
