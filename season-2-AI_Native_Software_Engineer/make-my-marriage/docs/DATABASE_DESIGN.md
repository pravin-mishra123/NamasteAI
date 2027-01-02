# Make My Marriage — Database Design
**Version 1.0 | 12 December 2026 | Implementation baseline**

Companion to PRD V1.0 and System Design V1.0. Later architecture decisions override PRD email verification requirements. This design is proposed for implementation review; no database has been provisioned.

## 1. Design conventions
One Atlas database per environment; shared collections, one wedding per organizer account at a time. Guests are households, not users. Use Mongoose on the Node runtime, bounded connection pools and server-only repositories. All tenant documents carry required immutable weddingId (ObjectId); weddings themselves use _id. Global identity, recovery and rate-limit records are exceptions. All collections have _id:ObjectId and createdAt/updatedAt:Date unless explicitly stated. Dates are UTC instants; weddingDate and expenseDate are local YYYY-MM-DD strings validated as calendar dates. Store INR amounts as safe integer paise (positive for expenses, nonnegative for agreed costs). Validate all inputs with Zod and Mongoose; use strict schemas, runValidators on updates, and explicit update allowlists. Never trust client-supplied tenant IDs. Optional fields are omitted, not null, except membership fields which use null for no membership.

### Shared embedded types
- Location: addressLine1?, addressLine2?, venueName?, city, state, country (default IN), postalCode?, geo?: {type: "Point", coordinates: [longitude, latitude]}, googlePlaceId?, mapsUrl?. Validate longitude -180..180 and latitude -90..90; independently supplied coordinates only unless provider terms permit persistence.
- Token: hash (SHA-256 of random 32-byte token), encryptedValue? (AES-GCM ciphertext, nonce, tag, keyVersion), expiresAt?, revokedAt?, version (integer >=1). Encryption only for reusable links; one-time recovery/session tokens are hash-only. Never expose hashes or ciphertext to clients.
- Actor: userId?:ObjectId, displayName:string snapshot. Retain snapshot after account removal; never use it for authorization.
- MediaVariant: key:string, bytes:integer, mimeType:string, width?:integer, height?:integer. Keys are generated server-side, never public URLs.
- All strings trimmed with bounded lengths; names 120, titles 200, notes 4000, email 254, URLs 2048 characters as initial defaults. Arrays bounded by applicable product limits. R = required, O = optional, D = default. Unique indexes are database constraints, not Mongoose validators.

## 2. Logical relationship diagram
```mermaid
erDiagram
  WEDDINGS ||--o{ USERS : membership
  USERS ||--o{ SESSIONS : authenticates
  USERS ||--o{ PASSWORD_RESET_TOKENS : recovers
  WEDDINGS ||--o{ ORGANIZER_INVITATIONS : invites
  WEDDINGS ||--o{ EVENTS : schedules
  WEDDINGS ||--o{ TASKS : tracks
  WEDDINGS ||--o{ EXPENSES : records
  WEDDINGS ||--o{ VENDORS : saves
  WEDDINGS ||--o{ GUESTS : invites
  WEDDINGS ||--|| WEBSITES : configures
  WEDDINGS ||--o{ ALBUMS : contains
  ALBUMS o|--o{ MEDIA : groups
  WEDDINGS ||--o{ MEDIA : owns
  WEDDINGS ||--o{ ACCESS_LINKS : authorizes
  WEDDINGS ||--o{ LIVE_STREAMS : publishes
  WEDDINGS ||--o{ CATEGORIES : defines
  WEDDINGS ||--o{ EMAIL_JOBS : queues
  WEDDINGS ||--o{ JOBS : processes
  EVENTS o|--o{ TASKS : relates
  EVENTS o|--o{ EXPENSES : relates
  VENDORS o|--o{ EXPENSES : relates
  EVENTS o|--o{ ALBUMS : relates
  EVENTS o|--o{ LIVE_STREAMS : relates
  USERS o|--o{ TASKS : assigned
```
Guest invitedEventIds and vendor eventIds represent bounded many-to-many references; RSVP and invitation state are embedded in guests. Access links optionally reference an album or guest. rateLimits is independent. Users may have zero or one wedding; emailJobs may be global for password recovery. No database foreign keys: enforce references in services and transactions.

## 3. Collection dictionary
Each collection below specifies fields, indexes, invariants and a representative JSON document. Sample IDs are shortened aliases for BSON ObjectIds, and ISO strings represent BSON Dates except local date fields. Common timestamps and _id are implicit in examples. Index notation follows MongoDB key order; U = unique, TTL = expireAfterSeconds:0, P = partial filter. Indexes are initial candidates to validate using explain().

### 3.1 `users`
Organizer identity and single membership.

| Field | BSON / logical type | Requirement |
|---|---|---|
| name | string | R |
| email | string | R normalized unique |
| passwordHash | string | R select:false |
| emailOwnershipProvenAt | Date | O internal recovery evidence |
| weddingId | ObjectId | null D null |
| role | ADMIN/MANAGER | null D null |
| roleRevision | integer | D 0, absent on legacy accounts until a role change |
| profileMediaId | ObjectId | O |
| phone | string | O |
| status | ACTIVE/DISABLED | D ACTIVE |
| credentialVersion | integer | D 1 |

**Indexes:** {email:1} U; {weddingId:1,role:1}.

**Rules:** Membership and role both null or both set. No mandatory email verification. Never auto-join by email. Credential changes increment version and revoke sessions. Profile media must be authorized for current user.

**Example**
```json
{
  "name": "Priya",
  "email": "priya@example.com",
  "passwordHash": "<redacted>",
  "weddingId": "w1",
  "role": "ADMIN",
  "status": "ACTIVE",
  "credentialVersion": 1
}
```

### 3.2 `sessions`
Opaque custom login sessions.

| Field | BSON / logical type | Requirement |
|---|---|---|
| userId | ObjectId | R |
| tokenHash | string | R |
| credentialVersion | integer | R |
| expiresAt | Date | R |
| revokedAt | Date | O |
| lastSeenAt | Date | O |

**Indexes:** {tokenHash:1} U; {userId:1}; {expiresAt:1} TTL.

**Rules:** Check expiry, revocation, current user status/version and live membership on each protected request. Proposed absolute expiry 7 days. Secure HttpOnly cookie; no raw token stored.

**Example**
```json
{
  "userId": "u1",
  "tokenHash": "<hash>",
  "credentialVersion": 1,
  "expiresAt": "2027-01-08T00:00:00Z"
}
```

### 3.3 `passwordResetTokens`
Single-use password recovery.

| Field | BSON / logical type | Requirement |
|---|---|---|
| userId | ObjectId | R |
| tokenHash | string | R |
| credentialVersion | integer | R |
| expiresAt | Date | R |
| usedAt | Date | O |

**Indexes:** {tokenHash:1} U; {userId:1}; {expiresAt:1} TTL.

**Rules:** Proposed 30 minute expiry. Consume and change password atomically; revoke sessions. Generic reset response. Queue payload containing raw reset link must be encrypted and erased after delivery.

**Example**
```json
{
  "userId": "u1",
  "tokenHash": "<hash>",
  "credentialVersion": 1,
  "expiresAt": "2027-01-01T00:30:00Z"
}
```

### 3.4 `weddings`
Tenant root and shared settings.

Wedding setup accepts a single location string in location.city. State and
country are optional on weddings and retained for existing structured records.

| Field | BSON / logical type | Requirement |
|---|---|---|
| name | string | R |
| brideName | string | R |
| groomName | string | R |
| creatorId | ObjectId | R |
| weddingDate | string | R local date |
| timezone | string | D Asia/Kolkata |
| location | Location | R |
| description | string | O |
| coverMediaId | ObjectId | O |
| contact | {name,phone?,email?} | O |
| status | ACTIVE/DELETING | D ACTIVE |
| settings | {guestUploadsEnabled,downloadsEnabled,emailRemindersEnabled,locale} | R defaults true,true,true,en |
| storage | {quotaBytes,usedBytes,reservedBytes,photoCount,reservedPhotoCount,photoLimit} | R counters initially 0 |
| schemaVersion | integer | D 1 |

**Indexes:** {creatorId:1}; {status:1}.

**Rules:** Creator is Admin. At most one additional active Admin is allowed. Under the transactional root write, promotion also demotes any disabled non-creator Admin and increments their roleRevision. Reactivation preserves the stored role, so only an unreplaced Co-Admin resumes Admin access. Date past state derived. Quota configurable, proposed photoLimit 5000. No wedding deletion by Manager.

**Example**
```json
{
  "name": "Priya and Rahul",
  "brideName": "Priya",
  "groomName": "Rahul",
  "creatorId": "u1",
  "weddingDate": "2027-02-14",
  "timezone": "Asia/Kolkata",
  "location": {
    "city": "Varanasi",
    "state": "Uttar Pradesh",
    "country": "IN"
  },
  "status": "ACTIVE",
  "settings": {
    "guestUploadsEnabled": true,
    "downloadsEnabled": true,
    "emailRemindersEnabled": true,
    "locale": "en"
  },
  "storage": {
    "quotaBytes": 20000000000,
    "usedBytes": 0,
    "reservedBytes": 0,
    "photoCount": 0,
    "reservedPhotoCount": 0,
    "photoLimit": 5000
  }
}
```

### 3.5 `organizerInvitations`
Admin-issued membership grants.

Phase 1 stores token hashes and expiry. The invitation and encrypted email
payload are written in one transaction. A wedding invitationSequence counter
serializes writes without changing the wedding edit revision. Email jobs
retain the dedupe key as a resend receipt. Token rotation and revocation
invalidate outstanding jobs. After the response, the server attempts only
the newly queued job. A protected cron worker retries pending jobs.

| Field | BSON / logical type | Requirement |
|---|---|---|
| weddingId | ObjectId | R |
| email | string | R normalized |
| name | string | R |
| role | ADMIN/MANAGER | D MANAGER |
| token | Token | R |
| status | PENDING/ACCEPTED/REVOKED/EXPIRED | D PENDING |
| invitedBy | ObjectId | R |
| acceptedBy | ObjectId | O |
| acceptedAt | Date | O |

**Indexes:** {token.hash:1} U; {weddingId:1,email:1} U P status=PENDING; {weddingId:1,status:1,createdAt:-1}.

**Rules:** Expiry checked at read; proposed 7 days. Mark expired before reissue; no TTL on history. Consume once with membership transaction. Existing unverified account conflict requires secure credential rebinding or admin-confirmed alternate account; never grant by email alone.

**Example**
```json
{
  "weddingId": "w1",
  "email": "family@example.com",
  "name": "Family member",
  "role": "MANAGER",
  "token": {
    "hash": "<hash>",
    "version": 1,
    "expiresAt": "2027-01-08T00:00:00Z"
  },
  "status": "PENDING",
  "invitedBy": "u1"
}
```

### 3.6 `events`

New events store a private idempotencyKey and requestHash with the creator
and event in one transaction. A partial unique index on weddingId and
idempotencyKey covers string keys so older events remain valid. The transaction
increments weddings.eventSequence under the active wedding revision to
serialize creation with timezone changes without changing the wedding edit tag.

Phase 2 uses the event version (__v) for optimistic writes. Completion is
calculated when reading. Cancelled records remain in the schedule. Deletion
checks scoped references and removes the unlinked event in one transaction.
Only a wedding-scoped hash of the retired creation key remains in
deletedEventKeys to prevent late retries recreating it. Future linked-record
writes must serialize on the same wedding document and verify event eligibility.
Ceremony schedule.

| Field | BSON / logical type | Requirement |
|---|---|---|
| weddingId | ObjectId | R |
| name | string | R |
| startsAt | Date | R |
| endsAt | Date | O |
| location | Location | R |
| description | string | O |
| dressCode | string | O |
| coverMediaId | ObjectId | O |
| coordinatorId | ObjectId | O |
| coverPosition | integer | O, 0–100 for fill, absent for full-image fit |
| status | UPCOMING/COMPLETED/CANCELLED | D UPCOMING |
| published | boolean | D false |
| createdBy | Actor | R |

**Indexes:** {weddingId:1,startsAt:1,_id:1}; {weddingId:1,status:1,startsAt:1}.

**Rules:** End after start. Coordinator belongs to wedding. Cancellation excludes event from active RSVP counts. Archive/cancel linked events rather than destructive deletion; hard delete only when no references.

**Temporary Phase 5 storage.** Until R2 migration, event coverMediaId refers
to a private eventCovers document (_id, weddingId, bytes as WebP binary,
optional expiresAt). A TTL index on expiresAt removes abandoned previews
after 24 hours. Event writes claim staged previews by unsetting expiresAt
in the event transaction. References cannot be reused across events.
Replacement and deletion retire the previous cover in that transaction.

**Example**
```json
{
  "weddingId": "w1",
  "name": "Haldi",
  "startsAt": "2027-02-13T04:30:00Z",
  "location": {
    "city": "Varanasi",
    "state": "UP",
    "country": "IN"
  },
  "status": "UPCOMING",
  "published": true,
  "createdBy": {
    "userId": "u1",
    "displayName": "Priya"
  }
}
```

### 3.7 `tasks`
Checklist and assignments.

| Field | BSON / logical type | Requirement |
|---|---|---|
| weddingId | ObjectId | R |
| title | string | R |
| description | string | O |
| categoryId | ObjectId | O |
| eventId | ObjectId | O |
| assigneeId | ObjectId | O |
| dueAt | Date | O |
| priority | LOW/MEDIUM/HIGH | D MEDIUM |
| status | TODO/IN_PROGRESS/COMPLETED | D TODO |
| completedAt | Date | O |
| createdBy | Actor | R |
| idempotencyKey | string | Required for manual creation, scoped to the wedding and creator |
| requestHash | string | Fingerprint of validated input for retry comparisons |
| revision | integer | Starts at zero, including legacy records. Increment on edits and automatic unassignment. |
| deletedAt | Date | Exclude deleted tasks from reads and clear links. Retain the creation key to prevent duplicate retries. |

**Indexes:** {weddingId:1,status:1,dueAt:1}; {weddingId:1,assigneeId:1,status:1,dueAt:1}; {weddingId:1,eventId:1}.

Newest-first pagination uses {weddingId:1,createdAt:-1,_id:-1}. A partial unique
index on {weddingId:1,"createdBy.userId":1,idempotencyKey:1} covers string keys.
Creation increments the wedding's internal taskSequence in the same transaction
to serialize validation with organizer removal and event changes. Date-only
deadlines use the end of the selected day in the wedding time zone.

**Rules:** CompletedAt set only when completed; overdue derived from dueAt and status. Unassign removed organizers. Starter checklist inserts ordinary tasks.

Optional starterId is a stable catalogue slug. A partial unique index on
(weddingId, starterId) for string values prevents duplicates even after
edits and soft deletion. Reserve the starter: prefix for internal task
idempotency keys. Every successful starter import writes a taskStarterReceipts
document in the task transaction, even when no tasks are added. The unique
key is (weddingId, userId, idempotencyKey). Store the canonical selection
hash and original added and alreadyAdded arrays for exact replay.
Run npm run db:indexes before production rollout.

**Example**
```json
{
  "weddingId": "w1",
  "title": "Book photographer",
  "priority": "HIGH",
  "status": "TODO",
  "assigneeId": "u1",
  "createdBy": {
    "displayName": "Priya"
  }
}
```

### 3.8 `expenses`
Actual expenditure only.

| Field | BSON / logical type | Requirement |
|---|---|---|
| weddingId | ObjectId | R |
| title | string | R |
| amountPaise | integer | R positive |
| currency | string | D INR |
| categoryId | ObjectId | R |
| expenseDate | string | R local date |
| eventId | ObjectId | O |
| vendorId | ObjectId | O |
| vendorNameSnapshot | string | O |
| paidBy | string | R |
| notes | string | O |
| receiptMediaId | ObjectId | O |
| createdBy | Actor | R |
| revision | integer | Starts at zero, including legacy rows with no revision |
| creationSnapshot | object | Immutable original payment fields saved with new expenses for POST retries |
| deletedAt | Date | O. Exclude from active reads, totals and event dependencies |

**Indexes:** {weddingId:1,expenseDate:-1,_id:-1}; {weddingId:1,categoryId:1,expenseDate:-1}; {weddingId:1,eventId:1}; {weddingId:1,vendorId:1}.

**Rules:** No budget or unpaid fields. Preserve expense and vendor snapshot on vendor deletion; unlink vendorId. Validate receipt purpose and tenant.

Temporary Phase 5 storage uses a separate expenseReceipts collection with
weddingId, uploaderId, name, mime, bytes, sizeBytes, received, pending and
a TTL index on expiresAt. Under the wedding write lock, count attached
bytes as used and unexpired staged sizes as reserved, including incomplete
uploads. Backfill missing sizes from legacy binaries. Index weddingId,
sizeBytes and expiresAt together. Track receiptUsedBytes and
receiptReservedBytes under wedding storage to preserve other media usage
when refreshing totals. Check the full new reservation against quotaBytes
in the insertion transaction. Reconcile on receipt changes and before each
reservation, even if TTL cleanup has already deleted the expired files.
Every five minutes the protected cron also reconciles up to 25 weddings
ordered by indexed storage.nextReceiptExpiry.
Expense saves claim a live upload once by removing expiresAt in the same
transaction. Replacing, unlinking or deleting removes the former document
in that transaction. Keep receiptMediaId stable when migrating to private R2.

Phase 1 stores idempotencyKey and requestHash with the expense. A unique
index on weddingId, createdBy.userId and idempotencyKey prevents duplicate
submissions. The wedding expenseSequence serializes expense creation with
membership and event changes. Sum integer paise as Decimal128 for exact totals.

Phase 2 edits and soft deletions use the same wedding lock and recheck
active Admin membership and the original revision within the transaction.
Increment revision on each change. Keep the original creator, creation time
and idempotency key. Replay uses the snapshot, original creator, creation
time for both timestamps and revision zero. For older records, the matching
request hash verifies the original payment fields supplied on retry.
There is no user-facing restore action.

**Example**
```json
{
  "weddingId": "w1",
  "title": "Flowers",
  "amountPaise": 1500000,
  "currency": "INR",
  "categoryId": "c1",
  "expenseDate": "2027-02-12",
  "paidBy": "Priya",
  "createdBy": {
    "displayName": "Priya"
  }
}
```

### 3.9 `vendors`
Saved provider contacts and agreed cost.

| Field | BSON / logical type | Requirement |
|---|---|---|
| weddingId | ObjectId | R |
| name | string | R |
| categoryId | ObjectId | R |
| contactPerson | string | O |
| phone | string | O |
| email | string | O |
| location | Location | O |
| websiteUrl | string | O |
| googlePlaceId | string | O |
| eventIds | ObjectId[] | D [] |
| agreedCostPaise | integer | O nonnegative |
| status | SHORTLISTED/CONTACTED/BOOKED/COMPLETED/CANCELLED | D SHORTLISTED |
| notes | string | O |
| attachmentMediaIds | ObjectId[] | D [] |
| createdBy | Actor | R |

**Indexes:** {weddingId:1,status:1,categoryId:1}; {weddingId:1,eventIds:1}; {weddingId:1,googlePlaceId:1} U P googlePlaceId is string.

**Rules:** Provider data storage subject to terms; no automatic expense. Deduplicate saved place ID; manual records may share names. Validate event references.

**Example**
```json
{
  "weddingId": "w1",
  "name": "Example florist",
  "categoryId": "c2",
  "eventIds": [
    "e1"
  ],
  "agreedCostPaise": 3000000,
  "status": "BOOKED",
  "createdBy": {
    "displayName": "Priya"
  }
}
```

### 3.10 `guests`
One household, current invitation and RSVP.

| Field | BSON / logical type | Requirement |
|---|---|---|
| weddingId | ObjectId | R |
| name | string | R |
| email | string | R normalized |
| phone | string | O |
| group | string | O |
| side | BRIDE/GROOM/COMMON | D COMMON |
| expectedCompanions | integer | D 0 |
| invitedEventIds | ObjectId[] | D [] |
| notes | string | O |
| invitation | {token:Token,status,lastSentAt?,lastEmailJobId?} | R |
| rsvp | {status,companions,attendingEventIds,respondedAt?,source?} | R default PENDING,0,[] |
| emailOptOut | boolean | D false |
| createdBy | Actor | R |

**Indexes:** {weddingId:1,createdAt:-1,_id:-1}; {weddingId:1,email:1}; {invitation.token.hash:1} U; {weddingId:1,rsvp.status:1}; {weddingId:1,invitedEventIds:1}.

**Rules:** Invitation status NOT_SENT/QUEUED/SENT/FAILED; RSVP PENDING/ACCEPTED/DECLINED; source GUEST/ORGANIZER. Email not unique: shared addresses possible, flag duplicates. Accepted household count=1+companions; declined/pending zero confirmed. Selected events subset of active invited events. Companion limit technical only (proposed 1000).

**Example**
```json
{
  "weddingId": "w1",
  "name": "Ramesh Sharma",
  "email": "ramesh@example.com",
  "side": "BRIDE",
  "expectedCompanions": 3,
  "invitedEventIds": [
    "e1"
  ],
  "invitation": {
    "token": {
      "hash": "<hash>",
      "version": 1
    },
    "status": "NOT_SENT"
  },
  "rsvp": {
    "status": "ACCEPTED",
    "companions": 3,
    "attendingEventIds": [
      "e1"
    ],
    "source": "GUEST"
  },
  "emailOptOut": false,
  "createdBy": {
    "displayName": "Priya"
  }
}
```

### 3.11 `websites`
Stable slug and published configuration.

| Field | BSON / logical type | Requirement |
|---|---|---|
| weddingId | ObjectId | R |
| slug | string | R |
| theme | ROYAL_INDIAN/FLORAL_ROMANCE/MODERN_MINIMAL | D ROYAL_INDIAN |
| welcomeText | string | O |
| coverMediaId | ObjectId | O |
| eventIds | ObjectId[] | D [] |
| sections | {events,contact,gallery,streams,countdown} | R booleans |
| visibility | PUBLIC/UNLISTED | D UNLISTED |
| status | DRAFT/PUBLISHED | D DRAFT |
| publishedAt | Date | O |
| locale | en/hi | D en |

**Indexes:** {weddingId:1} U; {slug:1} U.

**Rules:** Slug generated from names/date plus random suffix on duplicate key; stable after sharing. Unlisted is not private. Public DTO allowlist; no guest data or unrestricted gallery token. Truly private site requires scoped token if later approved.

**Example**
```json
{
  "weddingId": "w1",
  "slug": "rahul-weds-priya-2027-02-14",
  "theme": "ROYAL_INDIAN",
  "eventIds": [
    "e1"
  ],
  "sections": {
    "events": true,
    "contact": false,
    "gallery": false,
    "streams": true,
    "countdown": true
  },
  "visibility": "UNLISTED",
  "status": "DRAFT",
  "locale": "en"
}
```

### 3.12 `albums`
Event or custom photo group.

| Field | BSON / logical type | Requirement |
|---|---|---|
| weddingId | ObjectId | R |
| name | string | R |
| eventId | ObjectId | O |
| description | string | O |
| coverMediaId | ObjectId | O |
| guestUploadsEnabled | boolean | D true |
| status | ACTIVE/DELETING | D ACTIVE |
| createdBy | Actor | R |

**Indexes:** {weddingId:1,createdAt:-1}; {weddingId:1,eventId:1}.

**Rules:** No embedded photo array. Album deletion blocks access and queues media cleanup or explicitly moves photos. Album cover must belong to album.

**Example**
```json
{
  "weddingId": "w1",
  "name": "Haldi photos",
  "eventId": "e1",
  "guestUploadsEnabled": true,
  "status": "ACTIVE",
  "createdBy": {
    "displayName": "Priya"
  }
}
```

### 3.13 `media`
R2 object metadata and upload lifecycle.

| Field | BSON / logical type | Requirement |
|---|---|---|
| weddingId | ObjectId | R for wedding media |
| ownerUserId | ObjectId | O for profile only |
| albumId | ObjectId | O |
| purpose | GALLERY/COVER/EVENT_COVER/RECEIPT/VENDOR_DOCUMENT/PROFILE | R |
| state | PENDING/PROCESSING/READY/FAILED/DELETING | D PENDING |
| hidden | boolean | D false |
| originalName | string | R |
| declaredBytes | integer | R |
| reservedBytes | integer | R |
| actualBytes | integer | O |
| stagingKey | string | R |
| variants | {original?,preview?,thumbnail?} | O MediaVariant |
| uploader | {userId?,accessLinkId?} | R |
| uploadExpiresAt | Date | R |
| failureCode | string | O |
| quotaReleasedAt | Date | O |

**Indexes:** {stagingKey:1} U; {weddingId:1,albumId:1,state:1,hidden:1,createdAt:-1,_id:-1}; {state:1,uploadExpiresAt:1}; {ownerUserId:1,purpose:1}.

**Rules:** Profile media is user-scoped exception and not wedding quota. Gallery requires album. No manual moderation; only READY and not hidden visible. Stage, validate actual bytes and decoded image, strip EXIF in derivatives, copy to immutable final key, delete staging after signed PUT expiry. Quota includes all retained variants. No TTL before object cleanup.

**Example**
```json
{
  "weddingId": "w1",
  "albumId": "a1",
  "purpose": "GALLERY",
  "state": "PENDING",
  "hidden": false,
  "originalName": "photo.jpg",
  "declaredBytes": 3000000,
  "reservedBytes": 4000000,
  "stagingKey": "staging/w1/m1/random",
  "uploader": {
    "accessLinkId": "l1"
  },
  "uploadExpiresAt": "2027-02-13T05:05:00Z"
}
```

### 3.14 `accessLinks`
Revocable gallery and QR permissions.

| Field | BSON / logical type | Requirement |
|---|---|---|
| weddingId | ObjectId | R |
| albumId | ObjectId | O |
| guestId | ObjectId | O |
| label | string | R |
| token | Token | R |
| scopes | string[] | R VIEW/UPLOAD/DOWNLOAD |
| createdBy | Actor | R |

**Indexes:** {token.hash:1} U; {weddingId:1,createdAt:-1}; {weddingId:1,albumId:1}; {weddingId:1,guestId:1}.

**Rules:** Download requires VIEW and wedding setting; upload requires wedding and album settings. No guest delete. QR generated on demand from application link; no separate QR collection. Guest deletion revokes guest-specific links.

**Example**
```json
{
  "weddingId": "w1",
  "albumId": "a1",
  "label": "Haldi QR",
  "token": {
    "hash": "<hash>",
    "version": 1
  },
  "scopes": [
    "UPLOAD"
  ],
  "createdBy": {
    "displayName": "Priya"
  }
}
```

### 3.15 `liveStreams`
External YouTube configuration.

| Field | BSON / logical type | Requirement |
|---|---|---|
| weddingId | ObjectId | R |
| eventId | ObjectId | O |
| videoId | string | R |
| title | string | R |
| description | string | O |
| scheduledAt | Date | O |
| visible | boolean | D false |
| recordingVideoId | string | O |
| createdBy | Actor | R |

**Indexes:** {weddingId:1,visible:1,scheduledAt:1}; {weddingId:1,eventId:1}.

**Rules:** Validate YouTube ID and construct allowlisted URLs; no arbitrary embed HTML. Provider controls actual visibility.

**Example**
```json
{
  "weddingId": "w1",
  "eventId": "e1",
  "videoId": "abcdefghijk",
  "title": "Wedding live",
  "visible": true,
  "createdBy": {
    "displayName": "Priya"
  }
}
```

### 3.16 `categories`
Wedding-local configurable classifications.

| Field | BSON / logical type | Requirement |
|---|---|---|
| weddingId | ObjectId | R |
| kind | TASK/EXPENSE/VENDOR | R |
| name | string | R |
| normalizedName | string | R |
| archived | boolean | D false |
| isDefault | boolean | D false |

**Indexes:** {weddingId:1,kind:1,normalizedName:1} U; {weddingId:1,kind:1,archived:1}.

**Rules:** Seed defaults at wedding creation. Archive referenced categories; never remove historical expense classification. Validate kind on use.

Expense category writes share the wedding expenseSequence lock with
expense creation and updates. Verify active Admin membership inside the
transaction. Increment __v on rename and archive. The unique name index
also covers archived categories. Usage counts exclude deleted expenses.

**Example**
```json
{
  "weddingId": "w1",
  "kind": "EXPENSE",
  "name": "Decoration",
  "normalizedName": "decoration",
  "archived": false,
  "isDefault": true
}
```

### 3.17 `emailJobs`
Durable personalized email queue.

| Field | BSON / logical type | Requirement |
|---|---|---|
| weddingId | ObjectId | O only global recovery |
| userId | ObjectId | O |
| guestId | ObjectId | O |
| organizerInvitationId | ObjectId | O |
| type | string | R allowlisted template |
| recipient | string | R |
| payloadEncrypted | string | O |
| sender | string | Fixed on first organizer mail claim and reused on retries |
| firstAttemptAt | Date | Start of the organizer email retry window |
| dedupeKey | string | R |
| batchId | string | O |
| status | PENDING/PROCESSING/SENT/FAILED/CANCELLED | D PENDING |
| deliveryStatus | UNKNOWN/DELIVERED/BOUNCED/COMPLAINED | D UNKNOWN |
| attempts | integer | D 0 |
| nextAttemptAt | Date | R |
| leaseUntil | Date | O |
| leaseOwner | string | O |
| providerMessageId | string | O |
| lastErrorCode | string | O |
| sentAt | Date | O |
| purgeAt | Date | O |

**Indexes:** {dedupeKey:1} U; {status:1,nextAttemptAt:1}; {status:1,leaseUntil:1}; {weddingId:1,createdAt:-1}; {providerMessageId:1} P string; {purgeAt:1} TTL.

**Rules:** One job per recipient/action. Batch manifest in jobs preserves exact ordered payload and idempotency key across retries. Sent means provider accepted. Recheck eligibility before first send; suppress opted-out reminders and bounced addresses. Erase sensitive payload after terminal state; proposed terminal retention 90 days.

**Example**
```json
{
  "weddingId": "w1",
  "guestId": "g1",
  "type": "WEDDING_INVITATION",
  "recipient": "ramesh@example.com",
  "dedupeKey": "action1:g1",
  "status": "PENDING",
  "deliveryStatus": "UNKNOWN",
  "attempts": 0,
  "nextAttemptAt": "2027-01-01T00:00:00Z"
}
```

### 3.18 `jobs`
Durable media, deletion, export and email batch work.

| Field | BSON / logical type | Requirement |
|---|---|---|
| weddingId | ObjectId | O global cleanup/recovery batch |
| type | MEDIA_PROCESS/MEDIA_DELETE/WEDDING_DELETE/EXPORT/EMAIL_BATCH | R |
| dedupeKey | string | R |
| payload | object | R type-specific allowlist |
| status | PENDING/PROCESSING/COMPLETED/FAILED | D PENDING |
| attempts | integer | D 0 |
| nextAttemptAt | Date | R |
| leaseUntil | Date | O |
| leaseOwner | string | O |
| checkpoint | object | O type-specific |
| lastErrorCode | string | O |
| purgeAt | Date | O |

**Indexes:** {dedupeKey:1} U; {status:1,nextAttemptAt:1}; {status:1,leaseUntil:1}; {weddingId:1,type:1}; {purgeAt:1} TTL.

**Rules:** Payload discriminated by type: mediaId, wedding deletion phase/cursor, export kind/requester, or ordered emailJobIds + encrypted immutable batch payload. Fenced lease updates. Never TTL active work. Delete jobs survive tenant removal until complete.

**Example**
```json
{
  "weddingId": "w1",
  "type": "MEDIA_PROCESS",
  "dedupeKey": "process:m1",
  "payload": {
    "mediaId": "m1"
  },
  "status": "PENDING",
  "attempts": 0,
  "nextAttemptAt": "2027-02-13T05:00:00Z"
}
```

### 3.19 `rateLimits`
Distributed fixed-window counters.

| Field | BSON / logical type | Requirement |
|---|---|---|
| key | string | R HMAC of scope and identity |
| windowStart | Date | R |
| count | integer | D 0 |
| expiresAt | Date | R |

**Indexes:** {key:1,windowStart:1} U; {expiresAt:1} TTL.

**Rules:** Atomic increment with upsert and duplicate-key retry. Window key determines reset, not TTL. No raw IP or tokens. Separate account, IP, token, wedding scopes; generous shared QR limits.

**Example**
```json
{
  "key": "<hmac>:upload",
  "windowStart": "2027-02-13T05:00:00Z",
  "count": 3,
  "expiresAt": "2027-02-13T05:02:00Z"
}
```

## 4. Query and index strategy
| Query | Index / approach |
|---|---|
| Organizer login | users.email unique |
| Session / bearer link | unique token hash; explicit expiry and revocation |
| Dashboard expenses | match weddingId first; group amountPaise by categoryId/eventId/vendorId |
| Upcoming events | weddingId, status, startsAt |
| My tasks | weddingId, assigneeId, status, dueAt |
| RSVP summary | weddingId, rsvp.status; sum 1 + companions only for accepted |
| Event attendance | match accepted, unwind attendingEventIds, intersect active invited events, group |
| Gallery | weddingId, albumId, state, hidden, createdAt, _id; cursor pair |
| Email worker | status, nextAttemptAt; lease expiry index for recovery |
| Rate limits | key + windowStart unique; TTL expiry |

Use bounded page pagination for planning tables (default 20, max 100), cursor pagination for media (default 30). Stable sort includes _id; validate cursor and tenant. Use projections and lean reads; avoid N+1 populate; tenant-scope lookup pipelines. For initial small wedding datasets use escaped bounded search on selected fields, never raw regex or user-provided operators; introduce normalized prefix/search indexes only after measuring. No sharding or Atlas Search initially. Geo 2dsphere index deferred until local geospatial query exists. Avoid compound indexes over multiple array fields. Disable autoIndex in production; apply named indexes via controlled migration and inspect explain executionStats.

## 5. Atomic workflows and consistency
| Operation | Atomic boundary / recovery |
|---|---|
| Create wedding | Transaction: conditionally set user membership only if null, create wedding, website and default categories; retry slug collision with new suffix. |
| Join wedding | Transaction: check active root, invite hash/status/expiry, matching email and secure credential binding; consume invite and conditionally update membership. Serialize co-Admin count through root write. |
| Remove Manager | Transaction: clear membership and role, unassign tasks/coordinator, revoke sessions; keep shared records. |
| Change organizer role | Transaction checks creator, active membership and revision. Serialize on wedding invitationSequence and increment roleRevision on promotion or demotion. Keep credentialVersion and sessions unchanged. |
| RSVP | Single guest update with token hash/version and invited-event revision or transaction for event eligibility; cancellation always excluded from aggregate. |
| Bulk invitations | Idempotent action ID plus recipient ID; bounded inserts, resume missing jobs; status derived from latest job only. |
| Reserve upload | Transaction: conditional root quota/count increment plus pending media insert; reserve derivatives too. |
| Complete upload | Verify actual object outside transaction; atomically transition PENDING to PROCESSING and enqueue unique job. |
| Publish media | Validate bytes and immutable final keys; transaction releases reservation and increments actual usage/count once. Reject if quota exceeded. |
| Delete media | Mark DELETING immediately; durable job removes all keys, then releases actual usage once and deletes metadata. |
| Delete wedding | Creator reauth; mark DELETING and enqueue job atomically. All access guards reject root state. Delete children and R2 objects in bounded pages, clear memberships/revoke sessions, delete root last. |

MongoDB transactions require replica-set support; test on Atlas-compatible environment. Use transaction retry semantics and no external API calls inside transaction callbacks. For concurrent deletion or membership changes, sensitive writes must recheck root/membership within transaction and use a shared guard write where strict serialization is needed. For ordinary edits use optimistic concurrency (version field / __v with conditional update); return conflict instead of silent overwrite. Do not treat Mongoose populate as authorization.

## 6. Security and identity
- Signup does not verify email ownership. Normalize email consistently (trim/lowercase, no provider-specific alias collapsing). Hash passwords with Argon2id, bcrypt fallback only after runtime review. No password hash in normal projections.
- A pre-registered unverified email is not proof of identity. For emailed organizer invite acceptance into an existing unverified account, bind fresh credentials through the single-use emailed link and revoke all prior sessions before granting membership. For manually forwarded invites with conflicting identity, require Admin confirmation and a safe alternate account. Password reset must not silently expose a pre-registered account's existing wedding; isolate conflict recovery and require explicit ownership resolution before transferring any existing membership. These are launch-gate flows, not mandatory signup verification.
- Hash random session and bearer tokens; use encrypted recoverable tokens only where copy/resend is required. Rotate and revoke on regeneration. Scope guest tokens to one household or gallery; no user role for guests. Do not log raw tokens or signed URLs.
- Every tenant query includes weddingId from verified server context, including updates, aggregation and foreign references. Verify wedding ACTIVE and current user membership. Use public DTO allowlists, no-store for private responses and CSRF origin checks for cookie mutations.
- Rate-limit by endpoint and scope. Initial HLD limits: signup 5/15 min/IP, login 10/15 min/account and IP, reset 3/hour, RSVP 10/min/token, upload signing 30/min/client, discovery 10/min/organizer. JSON 256 KB normal, 1 MB bulk, 20 photos per batch, 10 MB per photo. R2 signed PUT does not by itself guarantee size enforcement; verify actual size, reject and clean up, cap outstanding reservations and signing requests.

## 7. Background processing and media
Vercel Cron invokes protected endpoints; no persistent process or in-memory queue. Claim jobs atomically using status, due time and expiring lease; increment attempts and use unique lease owner/fencing token. Recover expired leases; updates require matching lease. Proposed email batches 50, up to 5 per invocation, 3 retries with exponential backoff, bounded by runtime and provider quota. Persist immutable batch order/payload and stable provider idempotency key before sending; retry exact batch only within provider idempotency window. Ambiguous outcomes outside window require reconciliation, not blind resend. Webhooks verify signature and apply monotonic delivery status; duplicate events are harmless. Provider plan and cron cadence require verification before launch.

Media uses direct R2 PUT to unique staging key. Validate file signature, actual size, decode and pixel bounds, MIME and purpose; allow JPEG/PNG/WebP for gallery, evaluate HEIC; PDF attachments only if safe validation is implemented. Sharp creates preview <=1600px and thumbnail <=400px; originals retained by default. Use immutable final keys and signed GET URLs after authorization. Never serve staging objects. Use scheduled cleanup for abandoned uploads and orphan objects; wait for PUT expiry before final staging cleanup. Reconcile counters against metadata and R2 periodically. No manual photo approval; technical validation remains mandatory.

## 8. Data lifecycle and operational controls
| Record | Retention / deletion policy |
|---|---|
| Sessions / reset tokens | Explicit expiry checks; TTL removes expired records asynchronously |
| Rate counters | TTL after window plus short buffer |
| Organizer invites | Keep status history until wedding deletion; proposed expiry 7 days |
| Guests and planning | Until authorized deletion; no automatic post-wedding purge by default |
| Media | Until deletion within configurable quota; delete R2 before removing metadata |
| Email / general jobs | Proposed 90 days terminal retention; erase sensitive payload early; never purge active work |
| Export | Short-lived private object, proposed 24 hours; cleanup job |

Deletion of guest removes invitation and guest-specific links, cancels pending emails, preserves shared photos unless separately removed. Vendor deletion preserves expenses and snapshots. Category archive preserves history. Account removal clears membership and sessions; creator must delete wedding or use an explicitly approved ownership transfer flow (not in V1). Data export is tenant-scoped, excludes credential hashes, tokens and private keys. Backups may retain deleted data until expiry; document policy and test restoration of MongoDB and R2 together. Proposed RPO 24h/RTO 8h, not verified. No external analytics or activity-log collection. Operational logs are structured Vercel logs, sanitized.

## 9. Capacity and deployment
| Metric | Planning envelope |
|---|---|
| Weddings | 1,000 initial scenario; 10,000+ future |
| Per wedding | 10 organizers, 20 events, 500 tasks, 1,000 expenses, 100 vendors |
| Guest households / photos | 1,000 / 5,000 |
| At 1,000 full weddings | 1M guests, 5M media records, 1M expenses |
| At 10,000 full weddings | 10M guests, 50M media records |
| Storage example | 17.5 GB per wedding at 3 MB original + 0.5 MB derivatives |
| Load test | 200 concurrent users, 100 simultaneous uploads; normal API p95 <1s |

These are scenarios, not verified capacity. Measure actual BSON and index sizes, working set, connections, queue lag and query latency before selecting Atlas tier. Separate development, preview and production databases/credentials/buckets; no production access from preview. Use least-privilege Atlas roles, TLS, network restrictions compatible with Vercel, and bounded pools. Use schemaVersion and expand/migrate/contract migrations; no destructive migrations on serverless startup. Backup before destructive changes; restore drill before launch.

## 10. Mongoose implementation pattern
```typescript
import 'server-only';
import { Schema, model, models, Types } from 'mongoose';
const expenseSchema = new Schema({
  weddingId: { type: Schema.Types.ObjectId, required: true, immutable: true },
  title: { type: String, required: true, trim: true, maxlength: 200 },
  amountPaise: { type: Number, required: true, min: 1,
    validate: Number.isSafeInteger },
  currency: { type: String, enum: ['INR'], default: 'INR' },
  categoryId: { type: Schema.Types.ObjectId, required: true },
  expenseDate: { type: String, required: true },
  paidBy: { type: String, required: true },
  // Add remaining fields from the collection dictionary.
}, { timestamps: true, strict: 'throw', optimisticConcurrency: true });
expenseSchema.index({ weddingId: 1, expenseDate: -1, _id: -1 });
export const Expense = models.Expense || model('Expense', expenseSchema, 'expenses');
export function findExpense(weddingId: Types.ObjectId, id: Types.ObjectId) {
  return Expense.findOne({ _id: id, weddingId }).lean();
}
```
Illustrative partial model, not complete production code. Services validate real calendar dates, cross-tenant references and authorization before repository calls. For updateOne/findOneAndUpdate use explicit version predicates and increments; optimisticConcurrency on save alone does not cover those methods.

## 11. Verification checklist and open decisions
- Test duplicate signup, concurrent create/join, expired and replayed invites, unverified email pre-registration and recovery, Manager removal and cross-tenant references.
- Test household counts, event cancellation, vendor deletion, money precision, stable slug collisions and public field leakage.
- Test concurrent upload reservations, oversized objects, malformed images, expired PUT replay, duplicate completion, quota release, orphan cleanup and revoked gallery links.
- Test concurrent queue claims, expired leases, partial batch failures, webhook replay, provider ambiguity and rate-limit window rollover.
- Test index plans with representative data, migration rollback, backup restore, deletion and wedding-day burst traffic.

Design defaults adopted without separate approval: 7-day sessions/invites, 30-minute reset, one co-Admin maximum, technical companion cap 1000, 90-day terminal job retention, 24-hour exports, 20 GB illustrative quota, original retention and public/unlisted website options. Final storage quota, retention economics, true private website access, email conflict recovery UX, file formats, provider plan limits and actual load capacity remain launch gates. Scheduled reminders are supported by nextAttemptAt but automatic reminder policy remains provisional. No separate dashboard, QR, RSVP, vendor-discovery, analytics or activity-log collections are necessary. The 19 collections include passwordResetTokens and jobs as explicit additions to the earlier conceptual list.

## 12. Reference baseline
- Make_My_Marriage_PRD_v1.0.md — functional requirements FR-01 through FR-18.
- Make_My_Marriage_System_Design_v1.0.md — architecture, security and operational baseline.
- Implementation references (verify current provider behavior): https://www.mongodb.com/docs/manual/indexes/ ; https://www.mongodb.com/docs/manual/core/transactions/ ; https://mongoosejs.com/docs/guide.html ; https://developers.cloudflare.com/r2/api/s3/presigned-urls/ ; https://resend.com/docs/ ; https://vercel.com/docs/cron-jobs .
