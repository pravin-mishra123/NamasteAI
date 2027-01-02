# Make My Marriage

## REST API Design & Specification

**Version 1.0 | 12 December 2026 | Engineering design baseline**

Status: implementation contract based on the PRD, HLD and database design. See [project status](PROJECT_STATUS.md) for implemented endpoints.

## 1. Contract conventions

Single Next.js App Router deployment on Vercel, Node runtime, TypeScript, Zod, MongoDB Atlas/Mongoose, R2, Resend and RTK Query. All routes below are relative to the same HTTPS origin. Use Route Handlers as controllers; call server-only services and tenant-scoped repositories. No Express, guest accounts, mandatory signup email verification, analytics or manual photo moderation.

Access codes: U = authenticated account (membership not required); O = active wedding organizer (Admin or Manager); A = Admin; X = original creator; P = public; T = scoped bearer link; C = internal cron secret; H = verified provider webhook. Guest tokens are not user sessions. Return 404 for foreign tenant IDs or invalid/revoked guest links; 401 for absent/invalid organizer session; 403 for insufficient role.

Success: {"success":true,"data":{...}}. Lists add pagination at top level. 204 has no body. Errors: {"success":false,"error":{"code":"VALIDATION_ERROR","message":"Invalid input","requestId":"req_123","details":[{"field":"title","message":"Required"}]}}. Return X-Request-Id; Retry-After for 429 and temporary 503 when known. Never return stack traces, secrets, hashes, raw object keys or provider credentials.

HTTP 200 read/update/action, 201 created, 202 durable queued work, 204 deletion, 400 malformed/invalid schema, 401 unauthenticated, 403 forbidden, 404 absent, 409 conflict, 413 oversized, 415 wrong content type, 422 business constraint, 429 throttled, 500 unexpected, 503 dependency unavailable. Error codes include INVALID_SESSION, FORBIDDEN, NOT_FOUND, VALIDATION_ERROR, WEDDING_EXISTS, INVITE_CONFLICT, SLUG_CONFLICT, QUOTA_EXCEEDED, INVALID_EVENT_SELECTION, IDEMPOTENCY_CONFLICT, RATE_LIMITED, PROVIDER_UNAVAILABLE.

JSON only except provider webhook raw verification and direct R2 binary PUT. ObjectIds are 24 hex characters; dates YYYY-MM-DD local, instants ISO 8601 UTC; money integer paise. Reject unknown input keys, Mongo operators and empty PATCH. Optional nullable reference clearing requires explicit null allowlist (implementation contract extension). Never accept weddingId, role, createdBy, counters or status fields outside explicitly authorized actions.

Page lists: page=1, limit=20 (max 100), q max 200, sort allowlisted per resource; stable tie-breaker id. Gallery cursor: opaque signed cursor bound to tenant/filter, createdAt/id descending, default 30. No raw Mongo queries. Page response pagination: page, limit, total, totalPages; cursor: nextCursor, hasMore.

Idempotency-Key required on marked operations; scope to actor/link, tenant and route, hash canonical payload; replay same result, reject changed payload with 409. Persist operation receipt and job dedupe keys atomically; proposed dedicated idempotency records or existing jobs metadata requires database design amendment. Do not claim exactly-once external delivery.

## 2. Endpoint catalog

Each row gives method/path, access, success status, input and output. Named schemas and inline request fields are defined in section 4 and the companion OpenAPI YAML. All routes use /api/v1 except internal cron. Asterisk indicates required Idempotency-Key. List filters are in OpenAPI.

### 01 Authentication

**POST /api/v1/auth/signup** — P · 201

Create account and set session cookie. Input: object (name, email, password). Output: User.

Signup decisions (2026-12-19). Trim names and normalize emails by trimming and
lowercasing. Accept 15–128 Unicode code points for passwords, including spaces,
without trimming or composition rules. Reject duplicate normalized emails with
409 ACCOUNT_EXISTS. Create the user and session in one transaction, with no
membership or role. Send new accounts to /onboarding. No signup verification
or Google login. Invitation conflicts and recovery remain separate workflows.

**POST /api/v1/auth/login** — P · 200

Authenticate and rotate session. Input: object (email, password). Output: User.

**POST /api/v1/auth/logout** — U · 204

Revoke current session. Input: none. Output: no body.

**GET /api/v1/auth/me** — U · 200

Current account and membership. Input: none. Output: User.

**POST /api/v1/auth/forgot-password** — V2 · P · 202

Generic acknowledgement; queue recovery if eligible. Input: object (email). Output: Ack.

**POST /api/v1/auth/reset-password** — V2 · P · 200

Consume recovery token and revoke prior sessions. Input: object (token, password). Output: Ack.

**POST /api/v1/auth/change-password** — U · 200

Change password and rotate session. Input: object (currentPassword, newPassword). Output: Ack.

### 02 Wedding

**POST /api/v1/wedding** — U · 201

Create wedding and creator membership atomically. Input: object (name, brideName, groomName, weddingDate, timezone, location, description, coverMediaId, contact). Output: Wedding.

Onboarding accepts a blank or omitted name and derives it from both names.
Description is optional (up to 1,000 characters). For this endpoint the single
location field is stored verbatim after trimming in location.city. State and
country may be omitted for weddings. Existing structured locations remain valid.

**GET /api/v1/wedding** — O · 200

Get current wedding. Input: none. Output: Wedding.

**PATCH /api/v1/wedding** — O · 200

Update wedding details. Input: object (name, brideName, groomName, weddingDate, timezone, location, description, coverMediaId, contact). Output: Wedding.

The organizer overview supports the text fields, date, timezone and location
(including venueName). PATCH merges supplied location fields and preserves
omitted fields, including address and map metadata. Send null to clear state,
country or venueName. Reads allow countries outside the form choices. Empty
description clears the note. GET and POST return revision (initially 0).
Send If-Match with the quoted wedding ID and revision joined by a hyphen.
Missing or stale preconditions return 428 or 412. Scope always comes from the
session. The slug stays unchanged. Cover uploads and contact are deferred.

### 03 Dashboard

**GET /api/v1/dashboard/summary** — O · 200

Aggregate source records. Input: none. Output: Dashboard.

### 04 Organizers

Phase 1 issues Manager invitations only. Name and normalized email are
required. The role defaults to MANAGER. Only Admins see invitation data.
Organizer records add isCreator and joinedAt (nullable for legacy memberships).
Invite records add createdAt. Pending links expire after seven days.
Resend rotates the link and restarts expiry. A repeated resend key for
the same Admin, wedding and invitation returns the original job receipt.
Revoked and expired records are retained. Acceptance belongs to Phase 2.
Creation and resend enqueue mail, without asserting delivery.

**GET /api/v1/organizers** — O · 200

List active organizers. Input: none. Output: array of Organizer.

**GET /api/v1/organizers/invitations** — A · 200

List pending and historical invites. Input: none. Output: array of Invite. Pagination: page.

**POST /api/v1/organizers/invitations** — A · 201

Invite a Manager. Input: object (name, email, role). Output: Invite.
Co-Admin access is granted after joining, never through an invitation.

**POST /api/v1/organizers/invitations/{id}/resend** — A · 202 · idempotent key required

Rotate or resend invite safely. Input: none. Output: JobReceipt.

**DELETE /api/v1/organizers/invitations/{id}** — A · 204

Revoke pending invite. Input: none. Output: no body.

**POST /api/v1/public/organizer-invitations/preview** — T · 200

The emailed /join fragment supplies a JSON body (token) to keep the secret out of HTTP paths and access logs. A valid public preview returns weddingName and role only. Signed-in previews also return the caller's public account and the next step (mismatch, conflict, secure, confirm or already accepted). Only the original current Manager can see an accepted invitation. Never return the invited email from the invitation.

**POST /api/v1/organizers/accept** — U · 200

For the secure step, preview also returns an opaque sessionTag scoped to the invitation and current login. The client keeps the pending password in memory and sends the tag with freshPassword. If supplied and stale, the tag triggers 409 SESSION_CHANGED. It grants no access.

Consume invite after explicit confirmation. Input: object (token, freshPassword). Output: User. Signup may include invitationToken to bind its initial session to that link by digest. Only that session can omit freshPassword for that invitation. Other sessions require a different password and session replacement on acceptance. All membership and credential changes commit together. Recheck preview after an uncertain result.

**PATCH /api/v1/organizers/{id}** — Wedding Creator · 204

Body contains only role (ADMIN or MANAGER). The creator can promote one active
Manager or demote the current Co-Admin. Admins other than the creator can
manage Managers and invitations but cannot change roles. The creator is
immutable. The wedding root serializes role changes with organizer writes.
Only an active Co-Admin occupies the slot. A disabled Co-Admin who returns
before replacement retains the role. Promoting a replacement atomically
changes the disabled member to Manager and increments their roleRevision.
Return 409 CO_ADMIN_LIMIT when occupied, 403 for forbidden actions and
404 for missing or out-of-scope targets. Sessions and wedding access continue.

PATCH and DELETE require If-Match. The roster returns roleRevision (zero for
legacy users). Append a colon and the positive roleRevision to the joinedAt
timestamp or legacy marker before quoting it. Missing tags return 428 and
stale tags return 412, including after a role changes back.

**DELETE /api/v1/organizers/{id}** — A · 204

Remove manager and revoke access. Input: none. Output: no body.

Phase 3 uses the active Manager's account ID scoped to the Admin's wedding.
Use the membership tag described above. A missing or blank header returns 428
PRECONDITION_REQUIRED. A stale tag returns 412 MEMBERSHIP_CHANGED.
Missing, removed and out-of-scope targets return 404. Removal invalidates all
sessions and advances the wedding revision to reject concurrent stale writes.
GET /api/v1/auth/me returns 401 ACCESS_REVOKED for a removed session until
expiry. A normal sign-out clears the cookie and returns to login.

### 05 Events

**GET /api/v1/events** — O · 200

List event records. Optional q matches literal name or venue text, ignoring
case. Optional status accepts UPCOMING, COMPLETED or CANCELLED. Pagination
counts matching records. Completion follows the end instant or, without
an end time, the next midnight in the wedding time zone. Cancellation wins.

**POST /api/v1/events** — O · 201 *

Create event. Input: EventCreate. Output: Event.

Send a unique Idempotency-Key (1–128 letters, digits, hyphens or underscores)
per submission and the quoted wedding revision tag in If-Match. Reuse the key
on retries. Within the wedding, a matching actor and normalized payload replay
the created event even if the revision advanced after commit. Conflicting
reuse returns 409. A new write requires the current revision (428 if missing,
412 if stale). After a 412 confirm the updated wedding time zone before saving.

Phase 1 requires name, startsAt and location with venueName and city.
Optional fields are endsAt, location.addressLine1, location.mapsUrl (HTTPS
Google Maps), dressCode and description. Organizers enter times on one
wedding-local date. The API accepts UTC instants. New events are unpublished
and status is server-controlled. Lists sort by start then ID and include all
statuses. Overview counts all events.

Phase 4 accepts an optional coordinatorId on creation and edits. Use the
account ID of one active organizer in this wedding, including the caller.
On PATCH, omit to preserve or send null to unassign. An unavailable or
out-of-scope organizer returns 422 COORDINATOR_UNAVAILABLE. The normal
revision and event status checks still apply. Event responses include the
assigned ID only. Use the organizer roster for display names and roles.
Assignment grants no permissions and Manager removal clears assignments.

Phase 5 interim storage (until R2 is configured): authenticated organizers
POST raw JPEG, PNG or WebP bytes (up to 10 MiB, 40 MP) to
`/api/v1/events/covers`. Returns 201 with an id. GET the same path with
`?id=...` for a private WebP preview. Unattached covers expire after 24 hours.
Send coverMediaId on create or edit. Omit to keep, PATCH null to remove.
The default 16:9 frame fits the entire photo. For fill mode, coverPosition
is an integer percentage from 0 (top or left) to 100 (bottom or right).
PATCH null to restore fit. Replacing a cover resets framing unless specified.
Each upload can attach to one event in the same wedding. Invalid or expired
references return 422 COVER_UNAVAILABLE. Separately PATCH published alone
with If-Match. Only upcoming events can be published. Completed events may
be unpublished. Publication determines website eligibility only.

**GET /api/v1/events/{id}** — O · 200

Get event. Input: none. Output: Event including revision. For PATCH and DELETE
send If-Match with the quoted event ID, event revision and wedding revision
joined by hyphens. Missing or stale preconditions return 428 or 412.

**PATCH /api/v1/events/{id}** — O · 200

Update allowed fields. Input: EventPatch. Output: Event. Phase 2 accepts
the creation fields, merging supplied location fields. Null clears optional
end, address, map link, dress code or description. Send status CANCELLED
alone to cancel and unpublish an upcoming event. Only upcoming events can
be edited. Send status UPCOMING alone to reactivate a cancelled event while
canReactivate is true. This preserves its ID and linked records and leaves
it unpublished. Completion uses the same cutoff as the list. Disallowed
edits and status transitions return 409 EVENT_STATE_CONFLICT.

**DELETE /api/v1/events/{id}** — O · 204

Delete only when unlinked. Return 409 EVENT_LINKED with scoped dependency
counts otherwise. Input: none. Output: no body.

### 06 Tasks

Phase 5 adds POST /api/v1/tasks/starter. Send the usual task account and
wedding preconditions, a UUID Idempotency-Key and JSON `{ ids: string[] }`
containing 1–32 distinct catalogue IDs. In one wedding-scoped transaction,
add only unseen suggestions. Return 200 with `{ added, alreadyAdded }`
as ID arrays. Retry the same selection with the same key after a lost
response. Reusing a successful import key for different IDs returns 409,
including when the first request added no tasks.
Imports create ordinary unassigned To Do tasks without dates or events.
Match active wedding categories by name, otherwise leave uncategorized.
Manual tasks with similar titles are independent.

Wedding Overview reads counts for all nondeleted tasks. Overdue is a
subset of unfinished tasks before local midnight. Upcoming shows at most
five unfinished tasks due today through seven days ahead in wedding time.

Phase 4 uses the same task records and revision-checked PATCH route for
board moves. The organizer page accepts layout=list or board and an optional
column (TODO, IN_PROGRESS or COMPLETED). These are presentation preferences.
The server-rendered board includes all matching tasks in the selected sort
order. GET /api/v1/tasks remains paginated even with layout=board.
Moving a completed task requires reopening to IN_PROGRESS. There is no
manual rank or same-column reorder.

Phase 3 GET accepts q (literal title/description, up to 120 characters),
view=mine, comma-separated status, priority and categoryId, single assigneeId
and eventId, due (overdue, today, upcoming, none), and sort (newest, oldest,
earliest, latest, high, low, az, za). Use none for missing links and me for
the signed-in assignee. My Tasks takes precedence over assigneeId.
Upcoming starts tomorrow in the wedding zone. Undated tasks sort last by date.
The category filter accepts up to 100 selections, including `none`.
Selected archived categories remain filterable for historical tasks.
They cannot be assigned to new tasks or added to existing tasks.

Phase 1 lists newest first (page starts at 1, limit defaults to 10, maximum
100). POST requires an Idempotency-Key scoped to the wedding and creator.
Send X-Expected-Account-Id and X-Expected-Wedding-Id from the original form.
Missing preconditions return 428. A mismatch with the authenticated account
or wedding returns 412 before creation or replay. Only the authenticated
session determines access and wedding scope.
Reuse with a different payload returns 409. New tasks start in TODO and
default to MEDIUM. The form submits a date-only dueDate (YYYY-MM-DD);
the server stores dueAt at the end of that day in the wedding time zone.
API clients may instead send dueAt as a UTC instant. Referenced categories
must be active TASK categories, assignees active organizers and linked
events upcoming, all in the same wedding. Unavailable selections return
422 with the affected field. No automatic starter tasks are inserted.

**GET /api/v1/tasks** — O · 200

List task records. Input: none. Output: array of Task. Pagination: page.

**POST /api/v1/tasks** — O · 201

Create task. Input: TaskCreate. Output: Task.

**GET /api/v1/tasks/{id}** — O · 200

Phase 2 returns an ETag for each task revision. PATCH and DELETE require
the original expected account and wedding headers plus If-Match (428 when
missing, 412 when stale). A null optional field clears it. Omitted fields
are preserved. A date-only dueDate follows the creation rules.
Completed tasks allow deletion or a status-only change to IN_PROGRESS.
Deleted tasks return 404. Reusing their creation key returns 409.

Get task. Input: none. Output: Task.

**PATCH /api/v1/tasks/{id}** — O · 200

Update allowed fields. Input: TaskPatch. Output: Task.

**DELETE /api/v1/tasks/{id}** — O · 204

Delete or archive according to dependency rules. Input: none. Output: no body.

**POST /api/v1/tasks/default-checklist** — O · 202 · idempotent key required

Seed optional checklist once. Input: none. Output: JobReceipt.

### 07 Expenses

Phase 1 supports listing and recording actual spend. GET accepts page and
limit (10 by default, up to 100). Sort by expenseDate then ID descending.
Pagination includes totalPaise as an exact integer string across all pages.
Rows include category, optional event name and createdBy display name.
POST requires a UUID Idempotency-Key and the same expected account and
wedding headers as tasks. Identical retries return the original 201 response
even after edits. Use GET to retrieve the latest expense.
Changed input under the same key returns 409. Required fields are title
(160 characters), positive safe integer amountPaise, categoryId, local
expenseDate and paidBy (160 characters). Optional fields are notes (2,000
characters) and eventId. Completed events are eligible. Cancelled events
and archived categories reject new links with 422. Vendors and exports are deferred.

Phase 2 allows all organizers to read details. Only active Admins (including
the Co-Admin) may edit or delete, even for expenses a Manager added.
GET by ID and PATCH return an ETag of the form `"expense-<id>-<revision>"`.
PATCH and DELETE require If-Match and the same account and wedding headers
as POST. Missing preconditions return 428, stale ones return 412 and
insufficient permissions return 403. Removed and foreign records return 404.
PATCH accepts a nonempty subset of the implemented creation fields. Send
null to clear notes or eventId. Unchanged historical links are retained
regardless of the hexadecimal letter case of their IDs.
Replaying a deleted expense's creation key returns 409 without recreating it.

Phase 3 accepts q (up to 120 characters, literal case-insensitive search
across title, notes and paidBy), sort (newest, oldest, high or low),
inclusive local start and end dates, and comma-separated categoryId and
eventId lists (up to 100 each). The eventId value none matches unlinked
expenses. Combine alternatives within each list and require all filter
groups to match. Pagination total and totalPages describe matches.
matchingPaise sums matches across pages. overallTotal and totalPaise
cover the whole wedding. Both amounts are exact integer strings.

**GET /api/v1/expenses** — O · 200

List expense records. Input: none. Output: array of Expense. Pagination: page.

**POST /api/v1/expenses** — O · 201

Create expense. Input: ExpenseCreate. Output: Expense.

**GET /api/v1/expenses/{id}** — O · 200

Get expense. Input: none. Output: Expense.

**PATCH /api/v1/expenses/{id}** — A · 200

Update allowed fields. Input: ExpensePatch. Output: Expense.

**DELETE /api/v1/expenses/{id}** — A · 204

Delete or archive according to dependency rules. Input: none. Output: no body.

Phase 5 permits one optional image or PDF per expense. POST accepts receiptMediaId
and PATCH accepts a staged ID, the unchanged ID or null for removal.
Omitting the field on PATCH preserves the attachment. The existing expense
permissions, revision and replay rules apply. Unavailable uploads return 422.

**POST /api/v1/expenses/receipts** — O · 202 / 201

Send a JPEG, PNG, WebP (40 MP maximum) or unencrypted PDF (at least one
page, no scripts or embedded files). All formats allow up to 10 MiB. Use matching Content-Type,
percent-encoded X-Receipt-Name and expected account and wedding headers.
Send sequential 4 MiB chunks (last chunk may be smaller). X-Receipt-Size
is the total byte length and X-Receipt-Offset is the zero-based byte offset.
Both may be omitted for a single chunk. A 202 returns the ID for subsequent
requests in X-Receipt-Id. Only the final 201 permits preview or attachment.
The first chunk reserves the entire size for 24 hours or returns 409
STORAGE_QUOTA. Limit 30 chunk requests per minute per account in addition
to the organizer limit.

**GET /api/v1/expenses/receipts?id={id}** — O · 200

Private streamed attachment with validated original bytes and encoded filename.
Only the uploader can preview a staged file. Attached receipts are accessible
within the wedding. Foreign, expired and removed receipts return 404.

**GET /api/v1/expenses/summary** — O · 200

Phase 4 reports actual recorded spend. Optional inclusive ISO calendar dates
`start` and `end` filter expense dates. Optional `categoryId` and `eventId`
accept one ID each, including `none` for unlinked events. Invalid filters
return 400. The response includes totalPaise, count, averagePaise (nearest
paisa, half up), categories, events, days with spending, five largest expenses
and three most recently recorded expenses. Group and summary amounts use
integer strings. Exclude deleted expenses and retain archived categories and
cancelled events. Weeks start Monday. Vendor grouping awaits vendor links.

**POST /api/v1/expenses/export** — O · 202 · idempotent key required

Queue CSV export. Input: object (from, to, categoryId). Output: JobReceipt.

### 08 Vendors

**GET /api/v1/vendors** — O · 200

List vendor records. Input: none. Output: array of Vendor. Pagination: page.

**POST /api/v1/vendors** — O · 201

Create vendor. Input: VendorCreate. Output: Vendor.

**GET /api/v1/vendors/{id}** — O · 200

Get vendor. Input: none. Output: Vendor.

**PATCH /api/v1/vendors/{id}** — O · 200

Update allowed fields. Input: VendorPatch. Output: Vendor.

**DELETE /api/v1/vendors/{id}** — O · 204

Delete or archive according to dependency rules. Input: none. Output: no body.

### 09 Vendor discovery

**POST /api/v1/vendor-discovery/search** — O · 200

Search provider; no permanent copying of restricted fields. Input: object (category, latitude, longitude, radiusMeters, pageToken). Output: object (results, nextPageToken).

### 10 Guests

**GET /api/v1/guests** — O · 200

List guest records. Input: none. Output: array of Guest. Pagination: page.

**POST /api/v1/guests** — O · 201

Create guest. Input: GuestCreate. Output: Guest.

**GET /api/v1/guests/{id}** — O · 200

Get guest. Input: none. Output: Guest.

**PATCH /api/v1/guests/{id}** — O · 200

Update allowed fields. Input: GuestPatch. Output: Guest.

**DELETE /api/v1/guests/{id}** — O · 204

Delete or archive according to dependency rules. Input: none. Output: no body.

**POST /api/v1/guests/import** — O · 200 · idempotent key required

Validate or import up to 1000 rows; report row errors. Input: object (rows, dryRun). Output: object (validCount, createdCount, errors).

**POST /api/v1/guests/export** — O · 202 · idempotent key required

Queue guest CSV export. Input: object (side, eventId). Output: JobReceipt.

### 11 Invitations

**GET /api/v1/guests/{id}/invitation** — O · 200

Preview invitation and delivery state. Input: none. Output: PublicInvitation.

**POST /api/v1/guests/{id}/invitation/link** — O · 200

Retrieve or create shareable invitation URL. Input: none. Output: Link.

**POST /api/v1/guests/{id}/invitation/rotate** — O · 200

Revoke old link and generate replacement. Input: none. Output: Link.

**DELETE /api/v1/guests/{id}/invitation** — O · 204

Revoke invitation link. Input: none. Output: no body.

**POST /api/v1/guests/{id}/invitation/send** — O · 202 · idempotent key required

Queue single invitation or explicit resend. Input: none. Output: JobReceipt.

**POST /api/v1/invitations/bulk-send** — O · 202 · idempotent key required

Queue selected households. Input: object (guestIds). Output: JobReceipt.

**GET /api/v1/public/invitations/{token}** — T · 200

Get personalized invitation. Input: none. Output: PublicInvitation.

### 12 RSVP

**PUT /api/v1/public/invitations/{token}/rsvp** — T · 200

Replace household RSVP. Input: RSVP. Output: PublicInvitation.

**PUT /api/v1/guests/{id}/rsvp** — O · 200

Organizer replaces household RSVP. Input: RSVP. Output: Guest.

**GET /api/v1/rsvp/summary** — O · 200

Household and event headcounts. Input: none. Output: Dashboard.

### 13 Email

**POST /api/v1/emails/reminders** — O · 202 · idempotent key required

Queue selected reminder template. Input: object (guestIds, type, eventId, scheduledAt). Output: JobReceipt.

**GET /api/v1/emails/jobs** — O · 200

List delivery jobs. Input: none. Output: array of EmailJob. Pagination: page.

**POST /api/v1/emails/jobs/{id}/retry** — O · 202 · idempotent key required

Retry eligible failed job only. Input: none. Output: JobReceipt.

### 14 Website

**GET /api/v1/website** — O · 200

Get website settings. Input: none. Output: Website.

**PATCH /api/v1/website** — O · 200

Update theme and allowed sections. Input: object (theme, welcomeText, coverMediaId, eventIds, sections, visibility, locale). Output: Website.

**GET /api/v1/website/preview** — O · 200

Authenticated draft preview. Input: none. Output: PublicWedding.

**POST /api/v1/website/publish** — O · 200

Publish stable slug. Input: none. Output: Website.

**POST /api/v1/website/unpublish** — O · 200

Unpublish and invalidate cache. Input: none. Output: Website.

**GET /api/v1/public/weddings/{slug}** — P · 200

Published allowlisted website. Input: none. Output: PublicWedding.

### 15 Gallery

**GET /api/v1/albums** — O · 200

List album records. Input: none. Output: array of Album. Pagination: page.

**POST /api/v1/albums** — O · 201

Create album. Input: AlbumCreate. Output: Album.

**GET /api/v1/albums/{id}** — O · 200

Get album. Input: none. Output: Album.

**PATCH /api/v1/albums/{id}** — O · 200

Update allowed fields. Input: AlbumPatch. Output: Album.

**DELETE /api/v1/albums/{id}** — O · 204

Delete or archive according to dependency rules. Input: none. Output: no body.

**GET /api/v1/media** — O · 200

List authorized media. Input: none. Output: array of Media. Pagination: cursor.

**POST /api/v1/media/upload-urls** — O · 201 · idempotent key required

Reserve quota and sign staging PUTs. Input: object (files). Output: array of UploadTicket.

**POST /api/v1/media/{id}/complete-upload** — O · 202 · idempotent key required

Verify object and queue processing. Input: none. Output: Media.

**GET /api/v1/media/{id}** — O · 200

Get processing state. Input: none. Output: Media.

**PATCH /api/v1/media/{id}** — O · 200

Hide or move media. Input: object (hidden, albumId). Output: Media.

**DELETE /api/v1/media/{id}** — O · 202

Mark deleting and queue cleanup. Input: none. Output: Ack.

**GET /api/v1/media/{id}/download** — O · 200

Issue authorized signed GET. Input: none. Output: Download.

**GET /api/v1/public/gallery/{token}** — T · 200

List visible ready media for VIEW scope. Input: none. Output: array of Media. Pagination: cursor.

**POST /api/v1/public/gallery/{token}/upload-urls** — T · 201 · idempotent key required

Sign gallery-only uploads for UPLOAD scope. Input: object (files). Output: array of UploadTicket.

**POST /api/v1/public/gallery/{token}/media/{id}/complete-upload** — T · 202 · idempotent key required

Complete only upload owned by this link. Input: none. Output: Media.

**GET /api/v1/public/gallery/{token}/media/{id}/download** — T · 200

Issue original URL for DOWNLOAD scope. Input: none. Output: Download.

### 16 QR and access links

**GET /api/v1/access-links** — O · 200

List gallery links without raw tokens. Input: none. Output: array of AccessLink. Pagination: page.

**POST /api/v1/access-links** — O · 201

Create scoped gallery link. Input: object (label, albumId, guestId, scopes, expiresAt). Output: Link.

**POST /api/v1/access-links/{id}/share** — O · 200

Retrieve encrypted reusable link. Input: none. Output: Link.

**POST /api/v1/access-links/{id}/rotate** — O · 200

Rotate token and invalidate old QR. Input: none. Output: Link.

**DELETE /api/v1/access-links/{id}** — O · 204

Revoke link. Input: none. Output: no body.

### 17 Live streams

**GET /api/v1/live-streams** — O · 200

List livestream records. Input: none. Output: array of LiveStream. Pagination: page.

**POST /api/v1/live-streams** — O · 201

Create livestream. Input: LiveStreamCreate. Output: LiveStream.

**GET /api/v1/live-streams/{id}** — O · 200

Get livestream. Input: none. Output: LiveStream.

**PATCH /api/v1/live-streams/{id}** — O · 200

Update allowed fields. Input: LiveStreamPatch. Output: LiveStream.

**DELETE /api/v1/live-streams/{id}** — O · 204

Delete or archive according to dependency rules. Input: none. Output: no body.

### 18 Settings

**GET /api/v1/settings** — O · 200

Get wedding preferences. Input: none. Output: Settings.

**PATCH /api/v1/settings** — O · 200

Update wedding preferences. Input: Settings. Output: Settings.

**PATCH /api/v1/account/profile** — U · 200

Update own profile. Input: object (name, phone, profileMediaId). Output: User.

**POST /api/v1/wedding/delete** — X · 202 · idempotent key required

Creator-only deletion with password confirmation. Input: object (password, confirmation). Output: JobReceipt.

**POST /api/v1/wedding/export** — O · 202 · idempotent key required

Queue authorized wedding export. Input: none. Output: JobReceipt.

**GET /api/v1/categories** — O · 200

Use kind=TASK (default) or kind=EXPENSE for listing and specify kind on
creation. All organizers may read categories. The expense list includes
archived categories for historical filtering. Only Admins including Co-Admins
can create, rename or archive expense categories. Category IDs resolve
within the active wedding and determine the required permission for edits.
Normalized names must contain 1–80 characters for tasks or 1–50 for expenses.
Default categories are protected. Archived names remain reserved and
existing records keep their links. DELETE archives a custom category.
Send the expected account and wedding
preconditions on writes and the category ETag in If-Match for rename/archive.

List category records. Input: none. Output: array of Category. Pagination: page.

**POST /api/v1/categories** — O · 201

Create category. Input: CategoryCreate. Output: Category.

**GET /api/v1/categories/{id}** — O · 200

Get category. Input: none. Output: Category.

**PATCH /api/v1/categories/{id}** — O · 200

Update allowed fields. Input: CategoryPatch. Output: Category.

**DELETE /api/v1/categories/{id}** — O · 204

Delete or archive according to dependency rules. Input: none. Output: no body.

**GET /api/v1/jobs/{id}** — O · 200

Get own tenant job progress. Input: none. Output: object (id, status, downloadUrl, expiresAt, failureCode).

### 19 Internal

**GET /api/internal/cron/email** — C · 200

Claim bounded due jobs; recover expired leases. Input: none. Output: object (processed, failed).

**GET /api/internal/cron/media** — C · 200

Claim bounded due jobs; recover expired leases. Input: none. Output: object (processed, failed).

**GET /api/internal/cron/cleanup** — C · 200

Claim bounded due jobs; recover expired leases. Input: none. Output: object (processed, failed).

**POST /api/v1/webhooks/resend** — H · 200

Verify raw body signature; apply delivery event. Input: object (). Output: Ack.

## 3. Business rules and critical workflows

### Identity and organizer onboarding

Signup creates a session immediately; no verification email. Normalize email trim/lowercase, unique index, Argon2id hash (bcrypt fallback only after runtime review). Cookie mmm_session: Secure, HttpOnly, SameSite=Lax, Path=/, 7-day expiry; store SHA-256 token hash, check credentialVersion and expiry on every request. Rotate on login/password change; logout revokes. Origin/CSRF checks on cookie mutations; generic login/reset errors. Login and signup set cookie, never return session token in JSON.

Wedding creation transaction requires weddingId=null; create wedding, website draft, default categories and creator membership atomically. One co-admin default, Admin manages managers; creator-only deletion. Invite acceptance requires valid emailed token and matching normalized email, no automatic join by email. Existing unverified matching account must bind fresh credentials through emailed invite, revoke prior sessions, then atomically consume token and join. Never transfer an existing wedding during recovery; conflict goes to explicit ownership resolution. Manually forwarded conflicting invite requires Admin confirmation. Password reset token expires in 30 minutes, single use; no silent access to pre-registered wedding. Organizer invite expires in 7 days.

### Planning and guest consistency

Validate all foreign IDs within current wedding and active state. Event endsAt must follow startsAt. Cancel referenced events rather than silently removing historical attendance; prevent new invitations to cancelled events. Task completedAt set/cleared on status transitions; overdue computed in wedding timezone. Archive referenced categories; preserve vendor/actor snapshots when removing references. Vendor agreed cost never contributes to actual expense totals.

Guest import: dry-run returns row-level errors, commit only valid rows under explicit partial-import policy; duplicate normalized email within wedding rejected, no implicit merge. CSV export neutralizes formula prefixes; job result URL expires and requires tenant authorization. Guests represent households. Expected count = 1 + expectedCompanions per active invite; accepted count = 1 + companions for accepted active invite. Decline requires zero companions and no events; accepted event IDs must be subset of invited non-cancelled events. Household attends together; event totals not summed for unique headcount. Companion cap 10000 is a proposed technical bound, not a product limit. RSVP replacement is atomic, last valid write wins; organizer and guest share service.

### Website, gallery and QR

Generate normalized names/date slug, unique index and random suffix on collision; keep slug stable after date changes. UNLISTED means no indexing, not authentication. Public response only published sections and published events; never include guest names, private media, expenses or raw access tokens. Personalized invitation includes only invited events and household data. Private pages no-store and no-referrer; avoid third-party scripts and token-bearing logs. QR generated client-side from authorized website or gallery link; no QR collection. WhatsApp share is manual client-side URL sharing.

Upload sequence: reserve bytes and count atomically, sign unique staging PUT for five minutes, browser uploads directly to R2, complete endpoint verifies actual size and enqueues validation. Reject oversized/mismatched objects, validate magic bytes, MIME, decode/pixel limits; Sharp creates preview <=1600px and thumbnail <=400px, strip EXIF from display variants. Retain originals. Publish READY only after immutable final keys and counters commit; never serve staging. Cleanup abandoned uploads after PUT expiry; release quota exactly once. Gallery token scope and album/guest restrictions checked every time; upload-only cannot list/download; guest cannot delete. R2 PUT cannot alone enforce quota; cap outstanding reservations and signing frequency. Signed GET five minutes; revocation blocks new URLs, not already issued URLs. Profile uploads before membership need separate per-user quota and owner checks; PDF attachments deferred until safe validation.

### Email and background jobs

Bulk send creates durable emailJobs, returns 202 with operationId and count; no detached promises. Cron every minute on suitable Vercel plan; claim due jobs atomically with lease owner/fencing, batches of 50, up to five per invocation, three retries with backoff. Persist exact batch and stable provider idempotency key before send. Ambiguous provider outcome beyond idempotency window requires reconciliation, not blind resend. SENT means provider accepted, delivery status separate. Verify Resend webhook signature against raw bytes and timestamp; dedupe provider events and avoid regressing terminal delivery state. Respect opt-outs, bounce/complaint suppression and wedding quotas. Scheduled reminders remain provisional; manual send included.

### Vendor discovery and streaming

Validate latitude/longitude and radius, use Google Places field masks and server credentials, return provider attribution; save only permitted place IDs and independently supplied fields. Provider failures return 503 without blocking other modules. YouTube video IDs validated against allowed URL patterns, no arbitrary embed HTML; unlisted stream not truly private.

### Deletion and concurrency

Creator confirms password, mark wedding DELETING and enqueue resumable deletion; block new reads/writes and revoke access. Delete R2 objects and tenant records in batches, reconcile counters; preserve minimal job receipt as needed. No destructive GET except protected cron invocation. PATCH last-write-wins baseline; introduce conditional version checks if concurrent editing requires them.

## 4. Schema dictionary

The OpenAPI YAML is the authoritative machine-readable representation of structural constraints. R = required; optional fields omitted unless explicitly nullable. Output schemas are DTOs, not raw Mongoose documents. Inline endpoint-specific bodies are in the YAML.

### Location

| Field | Type | Required |
|---|---|---|
| addressLine1 | string | O |
| addressLine2 | string | O |
| venueName | string | O |
| city | string | R |
| state | string | R |
| country | string | R |
| postalCode | string | O |
| geo | object (type, coordinates) | O |
| googlePlaceId | string | O |
| mapsUrl | string | O |

### Contact

| Field | Type | Required |
|---|---|---|
| name | string | R |
| phone | string | O |
| email | email | O |

### Settings

| Field | Type | Required |
|---|---|---|
| guestUploadsEnabled | boolean | O |
| downloadsEnabled | boolean | O |
| emailRemindersEnabled | boolean | O |
| locale | en/hi | O |

### Sections

| Field | Type | Required |
|---|---|---|
| events | boolean | O |
| contact | boolean | O |
| gallery | boolean | O |
| streams | boolean | O |
| countdown | boolean | O |

### RSVP

| Field | Type | Required |
|---|---|---|
| status | ACCEPTED/DECLINED | R |
| companions | integer | R |
| attendingEventIds | array of string | R |

### Ack

| Field | Type | Required |
|---|---|---|
| accepted | boolean | R |

### JobReceipt

| Field | Type | Required |
|---|---|---|
| operationId | string | R |
| queuedCount | integer | R |
| status | QUEUED | R |

### Error

| Field | Type | Required |
|---|---|---|
| success | False | R |
| error | object (code, message, requestId, details) | R |

### Pagination

| Field | Type | Required |
|---|---|---|
| page | integer | R |
| limit | integer | R |
| total | integer | R |
| totalPages | integer | R |

### Cursor

| Field | Type | Required |
|---|---|---|
| nextCursor | ['string', 'null'] | R |
| hasMore | boolean | R |

### User

| Field | Type | Required |
|---|---|---|
| id | string | R |
| name | string | R |
| email | email | R |
| phone | string | O |
| weddingId | string or null | R |
| role | ADMIN/MANAGER/None | R |
| profileMediaId | string | O |

### Organizer

| Field | Type | Required |
|---|---|---|
| id | string | R |
| name | string | R |
| email | email | R |
| role | ADMIN/MANAGER | R |

### Invite

| Field | Type | Required |
|---|---|---|
| id | string | R |
| email | email | R |
| name | string | R |
| role | ADMIN/MANAGER | R |
| status | PENDING/ACCEPTED/REVOKED/EXPIRED | R |
| expiresAt | date-time | O |

### Link

| Field | Type | Required |
|---|---|---|
| id | string | R |
| url | string | R |
| expiresAt | date-time | O |

### Media

| Field | Type | Required |
|---|---|---|
| id | string | R |
| albumId | string | O |
| purpose | GALLERY/COVER/EVENT_COVER/RECEIPT/VENDOR_DOCUMENT/PROFILE | R |
| state | PENDING/PROCESSING/READY/FAILED/DELETING | R |
| hidden | boolean | O |
| originalName | string | O |
| actualBytes | integer | O |
| thumbnailUrl | string | O |
| previewUrl | string | O |
| failureCode | string | O |

### UploadItem

| Field | Type | Required |
|---|---|---|
| originalName | string | R |
| declaredBytes | integer | R |
| mimeType | image/jpeg/image/png/image/webp | R |
| purpose | GALLERY/COVER/EVENT_COVER/RECEIPT/VENDOR_DOCUMENT/PROFILE | R |
| albumId | string | O |

### UploadTicket

| Field | Type | Required |
|---|---|---|
| mediaId | string | R |
| uploadUrl | string | R |
| expiresAt | date-time | R |
| headers | object () | R |

### Download

| Field | Type | Required |
|---|---|---|
| url | string | R |
| expiresAt | date-time | R |

### AccessLink

| Field | Type | Required |
|---|---|---|
| id | string | R |
| label | string | R |
| albumId | string | O |
| guestId | string | O |
| scopes | array of VIEW/UPLOAD/DOWNLOAD | R |
| expiresAt | date-time | O |
| revokedAt | date-time | O |

### EmailJob

| Field | Type | Required |
|---|---|---|
| id | string | R |
| type | string | R |
| status | PENDING/PROCESSING/SENT/FAILED/CANCELLED | R |
| deliveryStatus | UNKNOWN/DELIVERED/BOUNCED/COMPLAINED | R |
| attempts | integer | R |
| guestId | string | O |
| lastErrorCode | string | O |

### PublicEvent

| Field | Type | Required |
|---|---|---|
| id | string | R |
| name | string | R |
| startsAt | date-time | R |
| endsAt | date-time | O |
| location | Location | R |
| description | string | O |
| dressCode | string | O |

### PublicWedding

| Field | Type | Required |
|---|---|---|
| brideName | string | R |
| groomName | string | R |
| weddingDate | date | R |
| timezone | string | R |
| theme | ROYAL_INDIAN/FLORAL_ROMANCE/MODERN_MINIMAL | R |
| welcomeText | string | O |
| events | array of PublicEvent | R |
| coverUrl | string | O |
| contact | Contact | O |
| sections | Sections | O |
| streams | array of object (videoId, title, scheduledAt) | O |

### PublicInvitation

| Field | Type | Required |
|---|---|---|
| guestName | string | R |
| expectedCompanions | integer | O |
| wedding | PublicWedding | R |
| rsvp | object (status, companions, attendingEventIds) | R |

### VendorResult

| Field | Type | Required |
|---|---|---|
| googlePlaceId | string | R |
| name | string | R |
| address | string | O |
| rating | number | O |
| phone | string | O |
| websiteUrl | string | O |
| mapsUrl | string | O |
| attribution | string | O |

### Dashboard

| Field | Type | Required |
|---|---|---|
| totalExpensesPaise | integer | R |
| expectedGuests | integer | R |
| confirmedGuests | integer | R |
| households | integer | R |
| acceptedHouseholds | integer | O |
| pendingHouseholds | integer | O |
| declinedHouseholds | integer | O |
| taskCounts | object (todo, inProgress, completed, overdue) | O |
| eventCounts | object (upcoming, completed, cancelled) | O |
| vendorCount | integer | O |
| organizerCount | integer | O |
| expenseByCategory | array of object (categoryId, amountPaise) | O |
| eventHeadcounts | array of object (eventId, confirmedGuests) | O |

### Wedding

| Field | Type | Required |
|---|---|---|
| id | string | R |
| creatorId | string | O |
| settings | Settings | O |
| status | ACTIVE/DELETING | O |
| name | string | R |
| brideName | string | R |
| groomName | string | R |
| weddingDate | date | R |
| timezone | string | O |
| location | Location | R |
| description | string | O |
| coverMediaId | string | O |
| contact | Contact | O |

### EventCreate

| Field | Type | Required |
|---|---|---|
| name | string | R |
| startsAt | date-time | R |
| endsAt | date-time | O |
| location | Location | R |
| description | string | O |
| dressCode | string | O |
| coverMediaId | string | O |
| coordinatorId | string | O |

### EventPatch

| Field | Type | Required |
|---|---|---|
| name | string | O |
| startsAt | date-time | O |
| endsAt | date-time | O |
| location | Location | O |
| description | string | O |
| dressCode | string | O |
| coverMediaId | string or null | O |
| coordinatorId | string or null | O |
| status | UPCOMING/CANCELLED (send alone) | O |
| published | boolean (send alone) | O |

### Event

| Field | Type | Required |
|---|---|---|
| id | string | R |
| createdAt | date-time | O |
| updatedAt | date-time | O |
| name | string | R |
| startsAt | date-time | R |
| endsAt | date-time | O |
| location | Location | R |
| description | string | O |
| dressCode | string | O |
| coverMediaId | string | O |
| coordinatorId | string | O |
| status | UPCOMING/COMPLETED/CANCELLED | O |
| canReactivate | boolean | R |
| published | boolean | O |

### TaskCreate

| Field | Type | Required |
|---|---|---|
| title | string | R |
| description | string | O |
| categoryId | string | O |
| eventId | string | O |
| assigneeId | string | O |
| dueDate | YYYY-MM-DD, wedding-local date | O |
| dueAt | UTC date-time, mutually exclusive with dueDate | O |
| priority | LOW/MEDIUM/HIGH | O |
| status | TODO only in Phase 1 | O |

### TaskPatch

| Field | Type | Required |
|---|---|---|
| title | string | O |
| description | string | O |
| categoryId | string | O |
| eventId | string | O |
| assigneeId | string | O |
| dueAt | date-time | O |
| priority | LOW/MEDIUM/HIGH | O |
| status | TODO/IN_PROGRESS/COMPLETED | O |

### Task

| Field | Type | Required |
|---|---|---|
| id | string | R |
| createdAt | date-time | O |
| updatedAt | date-time | O |
| title | string | R |
| description | string | O |
| categoryId | string | O |
| eventId | string | O |
| assigneeId | string | O |
| dueAt | date-time | O |
| priority | LOW/MEDIUM/HIGH | O |
| status | TODO/IN_PROGRESS/COMPLETED | O |

### ExpenseCreate

| Field | Type | Required |
|---|---|---|
| title | string | R |
| amountPaise | integer | R |
| categoryId | string | R |
| expenseDate | date | R |
| eventId | string | O |
| vendorId | string | O |
| paidBy | string | R |
| notes | string | O |
| receiptMediaId | string | O |

### ExpensePatch

| Field | Type | Required |
|---|---|---|
| title | string | O |
| amountPaise | integer | O |
| categoryId | string | O |
| expenseDate | date | O |
| eventId | string | O |
| vendorId | string | O |
| paidBy | string | O |
| notes | string | O |
| receiptMediaId | string | O |

### Expense

| Field | Type | Required |
|---|---|---|
| id | string | R |
| revision | integer | R |
| createdAt | date-time | O |
| updatedAt | date-time | O |
| title | string | R |
| amountPaise | integer | R |
| categoryId | string | R |
| expenseDate | date | R |
| eventId | string | O |
| vendorId | string | O |
| paidBy | string | R |
| notes | string | O |
| receiptMediaId | string | O |

### VendorCreate

| Field | Type | Required |
|---|---|---|
| name | string | R |
| categoryId | string | R |
| contactPerson | string | O |
| phone | string | O |
| email | email | O |
| location | Location | O |
| websiteUrl | string | O |
| googlePlaceId | string | O |
| eventIds | array of string | O |
| agreedCostPaise | integer | O |
| status | SHORTLISTED/CONTACTED/BOOKED/COMPLETED/CANCELLED | O |
| notes | string | O |
| attachmentMediaIds | array of string | O |

### VendorPatch

| Field | Type | Required |
|---|---|---|
| name | string | O |
| categoryId | string | O |
| contactPerson | string | O |
| phone | string | O |
| email | email | O |
| location | Location | O |
| websiteUrl | string | O |
| googlePlaceId | string | O |
| eventIds | array of string | O |
| agreedCostPaise | integer | O |
| status | SHORTLISTED/CONTACTED/BOOKED/COMPLETED/CANCELLED | O |
| notes | string | O |
| attachmentMediaIds | array of string | O |

### Vendor

| Field | Type | Required |
|---|---|---|
| id | string | R |
| createdAt | date-time | O |
| updatedAt | date-time | O |
| name | string | R |
| categoryId | string | R |
| contactPerson | string | O |
| phone | string | O |
| email | email | O |
| location | Location | O |
| websiteUrl | string | O |
| googlePlaceId | string | O |
| eventIds | array of string | O |
| agreedCostPaise | integer | O |
| status | SHORTLISTED/CONTACTED/BOOKED/COMPLETED/CANCELLED | O |
| notes | string | O |
| attachmentMediaIds | array of string | O |

### GuestCreate

| Field | Type | Required |
|---|---|---|
| name | string | R |
| email | email | R |
| phone | string | O |
| group | string | O |
| side | BRIDE/GROOM/COMMON | O |
| expectedCompanions | integer | O |
| invitedEventIds | array of string | O |
| notes | string | O |
| emailOptOut | boolean | O |

### GuestPatch

| Field | Type | Required |
|---|---|---|
| name | string | O |
| email | email | O |
| phone | string | O |
| group | string | O |
| side | BRIDE/GROOM/COMMON | O |
| expectedCompanions | integer | O |
| invitedEventIds | array of string | O |
| notes | string | O |
| emailOptOut | boolean | O |

### Guest

| Field | Type | Required |
|---|---|---|
| id | string | R |
| createdAt | date-time | O |
| updatedAt | date-time | O |
| name | string | R |
| email | email | R |
| phone | string | O |
| group | string | O |
| side | BRIDE/GROOM/COMMON | O |
| expectedCompanions | integer | O |
| invitedEventIds | array of string | O |
| notes | string | O |
| emailOptOut | boolean | O |
| rsvp | object (status, companions, attendingEventIds) | O |
| invitationStatus | string | O |

### Website

| Field | Type | Required |
|---|---|---|
| id | string | R |
| slug | string | R |
| status | DRAFT/PUBLISHED | R |
| theme | ROYAL_INDIAN/FLORAL_ROMANCE/MODERN_MINIMAL | O |
| welcomeText | string | O |
| coverMediaId | string | O |
| eventIds | array of string | O |
| sections | Sections | O |
| visibility | PUBLIC/UNLISTED | O |
| locale | en/hi | O |

### AlbumCreate

| Field | Type | Required |
|---|---|---|
| name | string | R |
| eventId | string | O |
| description | string | O |
| coverMediaId | string | O |
| guestUploadsEnabled | boolean | O |

### AlbumPatch

| Field | Type | Required |
|---|---|---|
| name | string | O |
| eventId | string | O |
| description | string | O |
| coverMediaId | string | O |
| guestUploadsEnabled | boolean | O |

### Album

| Field | Type | Required |
|---|---|---|
| id | string | R |
| createdAt | date-time | O |
| updatedAt | date-time | O |
| name | string | R |
| eventId | string | O |
| description | string | O |
| coverMediaId | string | O |
| guestUploadsEnabled | boolean | O |

### LiveStreamCreate

| Field | Type | Required |
|---|---|---|
| eventId | string | O |
| videoId | string | R |
| title | string | R |
| description | string | O |
| scheduledAt | date-time | O |
| visible | boolean | O |
| recordingVideoId | string | O |

### LiveStreamPatch

| Field | Type | Required |
|---|---|---|
| eventId | string | O |
| videoId | string | O |
| title | string | O |
| description | string | O |
| scheduledAt | date-time | O |
| visible | boolean | O |
| recordingVideoId | string | O |

### LiveStream

| Field | Type | Required |
|---|---|---|
| id | string | R |
| createdAt | date-time | O |
| updatedAt | date-time | O |
| eventId | string | O |
| videoId | string | R |
| title | string | R |
| description | string | O |
| scheduledAt | date-time | O |
| visible | boolean | O |
| recordingVideoId | string | O |

### CategoryCreate

| Field | Type | Required |
|---|---|---|
| kind | TASK/EXPENSE | R |
| name | string | R |

### CategoryPatch

| Field | Type | Required |
|---|---|---|
| name | string | R |

### Category

| Field | Type | Required |
|---|---|---|
| id | string | R |
| createdAt | date-time | O |
| updatedAt | date-time | O |
| kind | TASK/EXPENSE/VENDOR | R |
| name | string | R |
| archived | boolean | O |

## 5. Request examples

### Create expense

```json

{
  "title": "Catering advance",
  "amountPaise": 2500000,
  "categoryId": "507f1f77bcf86cd799439011",
  "expenseDate": "2027-02-10",
  "paidBy": "Bride family"
}

```

### Submit household RSVP

```json

{
  "status": "ACCEPTED",
  "companions": 3,
  "attendingEventIds": [
    "507f1f77bcf86cd799439012"
  ]
}

```

### Queue invitations

```json

{
  "guestIds": [
    "507f1f77bcf86cd799439013"
  ]
}

```

Response 202: {"success":true,"data":{"operationId":"bulk_123","queuedCount":1,"status":"QUEUED"}}. Send Idempotency-Key header.

## 6. Security and operational limits

| Scope | Initial limit |
|---|---|
| Signup | 5 / 15 min / IP |
| Login | 10 / 15 min / account and IP |
| Reset | 3 / hour / account and IP |
| Public website | 120 / min / IP |
| Invitation read | 60 / min / IP |
| RSVP | 10 / min / token |
| Gallery list | 60 / min / client |
| Upload signing | 30 / min / client |
| Organizer APIs | 120 / min / account |
| Discovery | 10 / min / organizer |
| Bulk send | 5 / min / organizer |

Atomic MongoDB counters with window key and TTL; expiry checked in code, not dependent on TTL deletion timing. Shared Wi-Fi/QR require layered limits rather than restrictive single-token ceilings. Normal JSON 256 KB, bulk 1 MB, import 1000 rows, photo 10 MB, 20 files/batch, 5000 photos/wedding, illustrative 20 GB quota. Enforce actual streamed byte count before JSON parsing; never trust Content-Length alone. Private responses no-store; structured logs redact tokens, signed URLs and PII.

## 7. Implementation and acceptance gates

- Route Handler → auth/rate limit → Zod → service → tenant repository → DTO. Use server-only imports, Node runtime and cached bounded Mongoose connections. RTK Query tags for Wedding, Event, Task, Expense, Guest, Dashboard, Vendor, Website, Media and Email; invalidate affected tags after mutation; clear cache on logout.

- Contract tests: every route success and invalid input; session expiry/revocation, role matrix, cross-tenant IDs and foreign references, token rotation/expiry, CSRF, enumeration, unverified-email conflict, concurrent signup/join, duplicate slug.

- Business tests: expense paise precision, RSVP household counts, event cancellation, import duplicates, pagination stability, cache isolation, upload quota races, invalid files, orphan cleanup, job retry/fencing, duplicate webhook, provider timeout and deletion recovery.

- Load-test 1000 guests and 5000 photos per wedding, 200 concurrent users and 100 uploads; p95 normal API under 1s target, not measured. Verify Vercel cron plan, Resend quotas, Atlas backups, R2 costs and Sharp runtime before launch.

- Open decisions: final storage quota, exact rate limits, companion technical cap, partial import semantics, optional scheduled reminders, export artifact metadata, durable idempotency storage, webhook event dedupe storage and profile quota. Reconcile these with database design before implementation.

## 8. Source baseline

Make My Marriage PRD V1.0; System Design Architecture V1.0; Database Design V1.0 (local project documents). API contracts supersede illustrative route names only, not product scope. OpenAPI is a design draft; runtime conformance and provider integration have not been tested.
