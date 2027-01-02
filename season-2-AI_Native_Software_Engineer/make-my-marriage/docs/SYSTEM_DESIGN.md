# Make My Marriage — System Design Architecture

**Version 1.0 | 12 December 2026 | High-Level Design**

Architecture baseline for implementation · Companion to PRD V1.0

## Contents
- 01 | Architecture baseline
- 02 | System topology
- 03 | Domain modules and ownership
- 04 | Persistence and tenant isolation
- 05 | Identity, access and guest flows
- 06 | REST and frontend design
- 07 | Private media and R2
- 08 | Email and background processing
- 09 | Website, location and integrations
- 10 | Security and abuse controls
- 11 | Deployment and operations
- 12 | Scale, quality and decision register

# 01 | Architecture baseline

## Purpose and scope
This high-level design implements the approved Make My Marriage PRD V1.0 and the subsequent architecture discussion. It is the engineering baseline for database design, API contracts and implementation, not a final low-level specification.

## Architecture decisions
| Area | Decision |
|---|---|
| Application | Full-stack Next.js App Router modular monolith; one repository and deployment |
| Runtime and API | Node.js LTS, TypeScript, versioned REST Route Handlers |
| Persistence | MongoDB Atlas, Mongoose, shared collections scoped by weddingId |
| Identity | Custom email/password authentication; no signup email verification |
| Media | Private Cloudflare R2, S3-compatible SDK, direct signed uploads |
| Communication | Resend, React Email, MongoDB queue, Vercel Cron |
| Hosting | Vercel, GitHub integration, isolated environments |
| Discovery and streaming | Google Places API, YouTube embeds |
| UI defaults | Tailwind, shadcn/ui, Redux Toolkit, RTK Query, Zod, React Hook Form |
| Operations | Structured application logs; no external monitoring or analytics |

## Product boundaries
One account belongs to at most one wedding; multiple organizers collaborate. Admin and Manager share normal management privileges; Admin manages organizers. Guests have no accounts. Expenses are visible to all organizers; no budgeting or payment schedules. No accommodation, travel, SMS/automated WhatsApp, real-time collaboration, manual photo approval or native streaming. Manual WhatsApp sharing is supported for organizer invitations.

# 02 | System topology

## Component diagram
```text
 Organizers / Guests (browser)
           | HTTPS
           v
 +---------------------------------------+
 | Vercel: one Next.js application       |
 | UI / SSR / REST Route Handlers        |
 | Auth / Validation / Domain services   |
 | Repositories / Integrations / Cron    |
 +---------------------------------------+
     |          |          |         |
     v          v          v         v
 MongoDB      R2 API     Resend    Google Places
 Atlas        signing    email     discovery

 Browser <---- signed PUT/GET ----> Private R2
 Browser <---- embedded player ---> YouTube
 Vercel Cron ---> protected job endpoints
```

## Runtime boundaries
The monolith is a logical codebase, not a single persistent process. Vercel may execute routes independently. No durable state, timers, queues or locks may depend on process memory. Use Node runtime for Mongoose, cryptography and Sharp. Reuse connections within warm instances, with bounded pools and timeouts. Server components call authorized services directly rather than loopback HTTP. Browser mutations use REST. External integrations are wrapped behind narrow adapters.

## Repository layout
```text
src/app/                 pages, layouts, api/v1, api/internal
src/components/          shared UI and wedding themes
src/features/            feature UI, hooks and API slices
src/store/               Redux store and RTK Query
src/server/modules/      domain services, repositories, models
src/server/auth/         sessions, credentials and guards
src/server/database/     connection and index management
src/server/integrations/ R2, Resend, Places
src/server/jobs/         queue processing and cleanup
src/server/security/     rate limits and request guards
src/lib/                 shared safe utilities and schemas
tests/                   unit, integration and E2E
docs/                    PRD, HLD, database and API specifications
```
Server modules must be marked server-only. No database models, credentials or private configuration in client bundles.

# 03 | Domain modules and ownership

| PRD module | Service responsibility |
|---|---|
| 01 Authentication | Signup, login, sessions, password recovery |
| 02 Wedding workspace | Create/join, one membership invariant, wedding metadata |
| 03 Dashboard | Tenant-scoped aggregate counts and expense totals |
| 04 Organizers | Admin invites, removes and manages Managers |
| 05 Events | Ceremony dates, venues, schedules and event CRUD |
| 06 Tasks | Checklists, assignments, deadlines and status |
| 07 Expenses | Actual expenditure, categories, optional receipts |
| 08 Vendors | Saved vendor details, event links and costs |
| 09 Discovery | Nearby search, provider quotas and attribution |
| 10 Guests | Household records, contacts and invited events |
| 11 Invitations | Unique links, email and delivery state |
| 12 RSVP | Household response, companions and attendance |
| 13 Email | Templates, reminders, batches and retries |
| 14 Website | Publish/unpublish, stable slug and 2–3 themes |
| 15 Gallery | Albums, upload authorization, media lifecycle |
| 16 QR | Generate and revoke scoped gallery links |
| 17 Streaming | Validate YouTube identifiers and embed player |
| 18 Settings | Wedding/account preferences and deletion |

## Layering and dependencies
Route Handler → request guard → service → repository → Mongoose. Route handlers own HTTP mapping, services enforce business rules, repositories enforce tenant scope. Cross-module operations call service interfaces; avoid circular imports. Dashboard reads source records via aggregation, not duplicate counters. RSVP counts distinguish households from attendees; accepted headcount is one plus companions. Vendor estimates must not be counted as actual expenses unless recorded as an expense.

# 04 | Persistence and tenant isolation

## Conceptual collections
| Collections | Purpose and key constraints |
|---|---|
| users, sessions | Unique normalized email; session token hash and expiry |
| weddings, organizerInvitations | Workspace, owner, single-use invite and expiry |
| events, tasks, expenses, vendors | Wedding-scoped planning records |
| guests | Household, invited events, embedded current RSVP and invite state |
| websites, liveStreams | Published configuration, unique slug, video identifiers |
| albums, media, accessLinks | R2 keys, state, sizes, scope, token hashes |
| emailJobs, jobs | Durable email and media processing, leases and retries |
| categories, rateLimits | Wedding categories, atomic window counters |

## Data integrity
All tenant-owned documents include weddingId. Derive it from the verified membership or scoped guest token, never from a trusted-looking client field. Every read, update, delete, aggregation and referenced ID check includes tenant scope. Enforce one wedding per user using conditional updates and transactions for create/join. Use unique indexes for normalized email, slug and token hashes. Use compound indexes such as (weddingId, status, dueDate) for tasks and (weddingId, albumId, createdAt, _id) for media. Use cursor pagination for large galleries; bounded page pagination for smaller tables.

Store amounts in integer paise, dates as UTC instants and wedding timezone separately (default Asia/Kolkata). Store local wedding date separately for slug generation. Embed bounded RSVP and venue objects; reference growing collections. Use GeoJSON Point [longitude, latitude] for independently supplied coordinates, validating ranges. Add 2dsphere indexes only for actual local geospatial queries.

## Data lifecycle
Use transactions for membership and invitation consumption, quota reservation and job creation when atomicity is required. TTL indexes clean expired sessions and counters but guards must check expiry explicitly. Use resumable deletion jobs for R2 and MongoDB; block access immediately when deletion begins. Production backup and restore capability must be verified before launch.

# 05 | Identity, access and guest flows

## Custom authentication
Default: database-backed opaque sessions in secure HttpOnly SameSite cookies. Generate cryptographically random session tokens, store hashes, rotate at login/password reset, enforce expiry and revoke at logout or credential change. Hash passwords with Argon2id (bcrypt fallback after runtime validation). Apply CSRF origin checks and explicit authorization to mutations. Email/password only; validate email syntax, not ownership at signup. Password reset uses a short-lived single-use email token; return generic responses to prevent enumeration.

## Unverified-email risk
Signup can proceed directly to wedding creation or joining. Never auto-join by matching email. Organizer invite acceptance requires a valid single-use token and authenticated matching account; consume atomically. For an existing unverified matching account, require credential reset or a fresh credential binding through the emailed invite before granting membership, revoking previous sessions. For manually shared invites, do not treat possession as proof of email ownership; require admin confirmation for a conflicting account. This is a proposed launch safeguard, not a general verification requirement. Test pre-registration takeover and recovery explicitly.

| Action | Admin | Manager | Guest |
|---|---|---|---|
| Planning, guests, website and viewing or adding expenses | Yes | Yes | No |
| Editing or deleting expenses and managing expense categories | Yes | No | No |
| Manage organizers | Yes | No | No |
| Delete wedding | Creator only (default) | No | No |
| View published website | Yes | Yes | Public |
| RSVP | Manage | Manage | Own invitation token |
| Private gallery | Yes | Yes | Scoped token |

## Guest links
Use independent high-entropy tokens for invitation, gallery view/upload and organizer invite. Store hashes; use encrypted token retrieval or rotation for resend/copy. Check expiry, scope, revocation and wedding status on every request. Avoid token leakage in logs, referrers and caches; use no-store and no-referrer on private pages. A forwarded link confers its scoped access; QR links are shared bearer credentials. Revocation stops new signed URLs; existing URLs expire naturally.

# 06 | REST and frontend design

## API conventions
| Namespace | Examples |
|---|---|
| /api/v1/auth | POST signup, login, logout, forgot/reset-password |
| /api/v1/wedding | GET, POST, PATCH workspace |
| /api/v1/organizers | GET, POST invite, DELETE manager |
| /api/v1/events, tasks, expenses, vendors | GET/POST collection; PATCH/DELETE resource |
| /api/v1/guests | CRUD, import, invitation bulk-send |
| /api/v1/dashboard | GET summary |
| /api/v1/website, albums, media, live-streams | Configuration and media operations |
| /api/v1/public | Wedding slug, invitation RSVP, gallery token routes |
| /api/internal/cron | Protected email, media and cleanup jobs |

Use Zod schemas, consistent JSON errors with code/message/requestId, correct HTTP status (201 create, 202 queued, 400 invalid, 401 unauthenticated, 403 forbidden, 404 absent or cross-tenant, 409 conflict, 429 throttled). Use idempotency for bulk sends and upload completion. Reject unknown fields and unsafe MongoDB operators. Define OpenAPI contracts in the next design phase.

## UI and caching
Use App Router route groups for marketing, auth, organizer and guest pages. Tailwind + shadcn/ui, React Hook Form + Zod, Redux Toolkit + RTK Query for API state, local React state for UI, URL parameters for filters. Proposed supporting libraries: Lucide, date-fns, TanStack Table, Recharts, Sonner and qrcode. Use SSG for marketing, dynamic rendering for private pages, SSR or controlled ISR for published websites. Invalidate public cache on publication changes; never share cached private responses or signed media URLs. Clear client caches on logout and membership change. Use accessible mobile-first guest screens and simple themes.

# 07 | Private media and R2

## Upload sequence
```text
Browser -> API: request upload (token/session, size, type)
API -> MongoDB: reserve quota, create pending media
API -> Browser: short-lived signed PUT for staging key
Browser -> R2: direct upload
Browser -> API: complete upload (idempotent)
API -> MongoDB: enqueue verification/processing
Cron -> R2: inspect bytes, decode, validate and optimize
Cron -> MongoDB: mark READY or FAILED; settle quota
Browser -> API: authorized gallery listing / signed GET
Browser -> R2: fetch authorized media
```
Use private buckets, restricted CORS, server-generated object keys and least-privilege credentials. Never proxy full photos through Vercel. Signed PUT alone is not a hard size cap: verify actual size and file signature, reject malformed or oversized objects, bound decoding pixels/memory and clean abandoned uploads. Use staging keys and publish to distinct final keys so replay of a PUT cannot overwrite validated media. Reserve quotas atomically; reconcile actual bytes and derivative sizes. Limit signing abuse; assess an upload gateway if hard pre-upload byte enforcement is needed.

Until private R2 is configured, expense receipts use temporary MongoDB
storage. The browser splits each image or PDF into requests of at most 4 MiB.
The server reserves the declared total, validates the assembled file
and streams authorized downloads in 64 KiB chunks. Keep receipt IDs
stable when switching to direct private object transfers.

| Proposed default | Value |
|---|---|
| Photos per wedding | 5,000 design target |
| Individual photo | 10 MB; JPEG, PNG, WebP |
| Selection / parallel uploads | 20 / 3–5 |
| Preview / thumbnail | 1600px / 400px maximum |
| Signed PUT/GET | 5 minutes each |
| Storage | Retain originals; configurable quota pending cost analysis |

Use Sharp for orientation, optimized variants and EXIF removal from displayed versions. No manual moderation; publish automatically after technical validation. Organizers can remove photos; guests cannot. Keep originals private; disclose original metadata risks on download. Use bounded jobs, not unbounded processing in a request. Validate HEIC support separately. Provide a reporting/contact and removal path before public launch.

# 08 | Email and background processing

## Lightweight durable queue
Bulk invitation endpoint validates recipients, creates persistent jobs and returns 202. Vercel Cron invokes a protected handler every minute on a suitable plan. Claim up to 50 jobs atomically with an expiring lease, persist a stable batch identity and payload, send through Resend Batch API, and store provider IDs and results. Process at most five batches per invocation, bounded by runtime and provider limits. No detached promises, long-lived workers or Redis required.

```text
PENDING -> PROCESSING -> ACCEPTED -> DELIVERED (webhook)
                 |          |----> BOUNCED / COMPLAINED
                 v
            RETRY_WAIT -> PENDING
                 |----> FAILED (retry exhausted)
```
Use three retry attempts with exponential backoff and jitter for transient failures; honor Retry-After. Reuse the same provider idempotency key and exact payload for ambiguous retries within provider retention. Reconcile ambiguous outcomes rather than blindly resending after expiry. Verify webhook signatures, deduplicate events, suppress bounced/complained recipients. Expired leases allow recovery; prevent concurrent processing of the same batch. Prioritize password resets and organizer invites over bulk guest messages.

## Communication scope
Resend + React Email for organizer invitations, password recovery, guest invitations and email reminders. RSVP confirmations and event/gallery notices are optional template defaults subject to product scope. No signup verification, SMS or automated WhatsApp. Configure verified sending domain, SPF/DKIM/DMARC, sender quotas and abuse controls. Cron also runs bounded media processing, abandoned upload cleanup and deletion jobs. Protect cron endpoints with a secret and reject unauthorized calls.

Minute-level cron and commercial deployment require a suitable Vercel plan; verify Resend quotas and current provider limits before launch. Free plans are for development, not a promise of production throughput.

# 09 | Website, location and integrations

## Website and slug lifecycle
Generate a normalized slug such as rahul-weds-priya-2027-02-14 using couple names and local wedding date. Use a unique MongoDB index and retry with a random suffix on collision. Handle empty, reserved, long and non-Latin names with safe fallbacks. Keep the published slug stable when dates or names change. Public pages show only explicitly published information; unpublish invalidates caches. An unlisted URL is not a private access control mechanism. Personalized invitations and gallery tokens are independent of the slug.

## Location and vendor discovery
Store structured address, city, state, country, postal code and optional GeoJSON coordinates. Accept browser location only with permission, or use a manually chosen wedding/event venue. Search nearby categories through Google Places API (New), using appropriate text or nearby search and radius. Return relevant permitted fields, attribution and map links. Restrict keys, field masks, per-user quotas and billing alerts. Persist place IDs and independently supplied data; do not permanently store restricted provider data. No vendor booking, marketplace or vendor accounts.

## Streaming and QR
Validate YouTube video/live identifiers and construct embeds from an allowlisted host; do not accept arbitrary HTML. Streaming bandwidth is handled by YouTube. Public/unlisted YouTube visibility is governed by YouTube, not by our gallery access controls. QR codes encode revocable application gallery links, never R2 signed URLs. Organizer may regenerate or revoke shared links. Guest-facing pages must work on mobile without signup.

## Failure isolation
Resend failure must not block wedding planning. Places failure shows a retryable discovery error while saved vendors remain available. R2 failure leaves uploads pending or failed with retry; never mark incomplete objects ready. YouTube failure shows an unavailable player and permitted fallback link.

# 10 | Security and abuse controls

| Control | Proposed starting policy |
|---|---|
| Signup / login | 5 per 15 min per IP / 10 per 15 min per account and IP |
| Password reset | 3 per hour per account and IP |
| Public website / invite | 120 / 60 per minute per IP |
| RSVP | 10 per minute per invitation token |
| Gallery listing / upload signing | 60 / 30 per minute per client |
| Organizer API / discovery | 120 / 10 per minute per account |
| Bulk send | 5 per minute per organizer plus daily wedding quota |
| JSON body | 256 KB normal, 1 MB bulk |
| Import / pagination | 1,000 records / 100 maximum |

Implement distributed MongoDB counters with atomic increments, window keys and TTL cleanup. Never rely on TTL timing to reset windows. Use trusted platform IP extraction and combine IP, account, token and wedding quotas. Shared wedding Wi-Fi and QR tokens require generous aggregate limits to avoid blocking legitimate guests. Return 429 with Retry-After. Use platform request filtering where available; consider Redis only if measured counter load warrants it.

## Threat model and mitigations
Cross-tenant IDOR: scope every query and relationship. Credential abuse: secure hashing, session rotation, throttling and recovery safeguards. Guest token leakage: no-referrer, no-store, redaction, short signed URL lifetimes. Upload abuse: staging, quotas, content validation, decompression limits and cleanup. Email spam: sending quotas, suppression and authenticated initiation. Injection: strict schemas, no raw query operators, output escaping and CSP. CSRF: origin validation and secure cookies. Secrets: server-only environment variables and restricted provider credentials. Require HTTPS and secure headers. Do not log secrets, private links, passwords or raw sensitive payloads.

## Privacy
Minimize guest contact data and public fields; provide organizer deletion and guest photo removal request mechanisms. Document consent, retention and privacy terms before launch. No external analytics or user-facing activity log.

# 11 | Deployment and operations

## Environments and delivery
| Environment | Configuration |
|---|---|
| Local | Separate development Atlas/R2, test email recipients |
| Preview | Isolated non-production data and credentials; cron disabled |
| Production | Vercel commercial plan, production Atlas/R2/Resend |

GitHub pull requests run lint, typecheck, unit and integration tests; preview deployments support review. Main branch deploys after checks. Use versioned, backward-compatible schema/index changes and rollback-compatible releases. Never run destructive migrations automatically on function startup. Set function region near Atlas where available; restrict database access using supported network controls, least privilege and TLS. Do not expose database credentials to browsers.

Environment variable names (no values): MONGODB_URI, SESSION_SECRET, TOKEN_ENCRYPTION_KEY, R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, R2_BUCKET, RESEND_API_KEY, RESEND_FROM_EMAIL, RESEND_WEBHOOK_SECRET, GOOGLE_PLACES_API_KEY, CRON_SECRET, APP_URL.

## Logging and recovery
Use structured console/Pino logs with level, timestamp, requestId, module, operation, duration and sanitized error code. Use Vercel runtime logs; retention is plan-dependent. Track queue failures and upload states in their own records, not a general activity log. No Sentry or analytics in MVP. Set provider billing alerts and review failures operationally.

Proposed recovery targets: RPO 24 hours, RTO 8 hours; not guaranteed until restore drills. Select Atlas backup tier accordingly. R2 deletion and backup policy must be agreed before launch; test restoration of media metadata and objects together. Roll back code via Vercel; reconcile queued jobs and database compatibility. Document incident steps for leaked links, compromised credentials and provider outages.

# 12 | Scale, quality and decision register

## Capacity and performance targets
| Metric | Planning envelope |
|---|---|
| Weddings | 1,000 initial design scenario; 10,000+ future |
| Per wedding | 10 organizers, 1,000 household invites, 5,000 photos |
| Planning records | 20 events, 500 tasks, 1,000 expenses, 100 vendors |
| Concurrent users / uploads | 200 / 100 initial test targets |
| Normal API latency | p95 under 1 second, excluding external operations |

At 1,000 fully populated weddings: 1 million guest records and 5 million media records. At 3 MB original plus 0.5 MB derivatives, storage is about 17.5 GB per wedding or 17.5 TB total. These are scenarios, not forecasts or verified capacity. Use indexed queries, cursor pagination, bounded connections, direct R2 traffic and bounded jobs. Upgrade Atlas and provider plans based on measured usage; retain the monolith. Free development tiers cannot be assumed sufficient.

## Release verification
Unit tests: business rules, token expiry, money and slug generation. Integration: real MongoDB transactions, tenant isolation, queue leases, retries, R2 upload verification and webhook signatures. E2E: signup/create/join, admin removal, events/tasks/expenses, invitation/RSVP, website publish, QR gallery upload/download, stream embed. Security tests: cross-tenant IDs, pre-registered email takeover, token replay, CSRF, oversized files, rate limits and shared Wi-Fi. Load test wedding-day bursts and provider failure; test backup restore and deployment rollback.

## Defaults and launch gates
The overall architecture is approved. Defaults inferred from the prior recommendation: database sessions, email/password only, RTK Query, originals retained, MongoDB rate limits, MongoDB/Cron queue, data retained until deletion within quota, development free tiers and paid production as needed. No separate confirmation of each default was supplied. Finalize quota and retention economics, unverified-email conflict flow, image processing runtime, provider plan/region limits, backup policy and load tests before launch. Detailed schema, API contracts, UI design and LLD are separate deliverables.

## Reference documentation (verify current limits during implementation)
Next.js: https://nextjs.org/docs/app/building-your-application/routing/route-handlers
Vercel: https://vercel.com/docs/functions/limitations ; https://vercel.com/docs/cron-jobs
MongoDB: https://www.mongodb.com/docs/atlas/ ; https://mongoosejs.com/docs/connections.html
R2: https://developers.cloudflare.com/r2/api/s3/presigned-urls/
Resend: https://resend.com/docs/api-reference/emails/send-batch-emails
Places: https://developers.google.com/maps/documentation/places/web-service/policies
OWASP: https://cheatsheetseries.owasp.org/
