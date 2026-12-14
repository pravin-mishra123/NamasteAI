# Make My Marriage — Logical ERD v1.0

Source: Database Design v1.0. Selected attributes, not a replacement for the schema dictionary.

```mermaid
erDiagram
  users {
    ObjectId _id PK
    string name
    ObjectId weddingId
    enum role
    ObjectId profileMediaId
    enum status
  }
  sessions {
    ObjectId _id PK
    ObjectId userId
    Date expiresAt
  }
  passwordResetTokens {
    ObjectId _id PK
    ObjectId userId
    Date expiresAt
  }
  weddings {
    ObjectId _id PK
    string name
    ObjectId creatorId
    string weddingDate
    ObjectId coverMediaId
    enum status
    object settings
  }
  organizerInvitations {
    ObjectId _id PK
    ObjectId weddingId
    string name
    enum role
    enum status
    ObjectId invitedBy
    ObjectId acceptedBy
  }
  events {
    ObjectId _id PK
    ObjectId weddingId
    string name
    ObjectId coverMediaId
    ObjectId coordinatorId
    enum status
  }
  tasks {
    ObjectId _id PK
    ObjectId weddingId
    ObjectId categoryId
    ObjectId eventId
    ObjectId assigneeId
    enum status
  }
  expenses {
    ObjectId _id PK
    ObjectId weddingId
    integer amountPaise
    ObjectId categoryId
    ObjectId eventId
    ObjectId vendorId
    ObjectId receiptMediaId
  }
  vendors {
    ObjectId _id PK
    ObjectId weddingId
    string name
    ObjectId categoryId
    ObjectIdArray eventIds
    enum status
    ObjectIdArray attachmentMediaIds
  }
  guests {
    ObjectId _id PK
    ObjectId weddingId
    string name
    ObjectIdArray invitedEventIds
    object invitation
    object rsvp
  }
  websites {
    ObjectId _id PK
    ObjectId weddingId
    string slug
    ObjectId coverMediaId
    ObjectIdArray eventIds
    enum status
  }
  albums {
    ObjectId _id PK
    ObjectId weddingId
    string name
    ObjectId eventId
    ObjectId coverMediaId
    enum status
  }
  media {
    ObjectId _id PK
    ObjectId weddingId
    ObjectId ownerUserId
    ObjectId albumId
    object variants
    object uploader
  }
  accessLinks {
    ObjectId _id PK
    ObjectId weddingId
    ObjectId albumId
    ObjectId guestId
  }
  liveStreams {
    ObjectId _id PK
    ObjectId weddingId
    ObjectId eventId
  }
  categories {
    ObjectId _id PK
    ObjectId weddingId
    string name
  }
  emailJobs {
    ObjectId _id PK
    ObjectId weddingId
    ObjectId userId
    ObjectId guestId
    ObjectId organizerInvitationId
    string type
    enum status
  }
  jobs {
    ObjectId _id PK
    ObjectId weddingId
    enum type
    object payload
    enum status
  }
  rateLimits {
    ObjectId _id PK
    string key
    Date expiresAt
  }
  weddings o|--o{ users : "weddingId"
  weddings ||--o{ organizerInvitations : "weddingId"
  weddings ||--o{ events : "weddingId"
  weddings ||--o{ tasks : "weddingId"
  weddings ||--o{ expenses : "weddingId"
  weddings ||--o{ vendors : "weddingId"
  weddings ||--o{ guests : "weddingId"
  weddings ||--o| websites : "weddingId"
  weddings ||--o{ albums : "weddingId"
  weddings o|--o{ media : "weddingId"
  weddings ||--o{ accessLinks : "weddingId"
  weddings ||--o{ liveStreams : "weddingId"
  weddings ||--o{ categories : "weddingId"
  weddings o|--o{ emailJobs : "weddingId"
  weddings o|--o{ jobs : "weddingId"
  users ||--o{ weddings : "creatorId"
  users ||--o{ sessions : "userId"
  users ||--o{ passwordResetTokens : "userId"
  users o|--o{ organizerInvitations : "invitedBy / acceptedBy"
  users o|--o{ events : "coordinatorId"
  users o|--o{ tasks : "assigneeId"
  events o|--o{ tasks : "eventId"
  events o|--o{ expenses : "eventId"
  vendors o|--o{ expenses : "vendorId"
  categories o|--o{ tasks : "categoryId"
  categories ||--o{ expenses : "categoryId"
  categories ||--o{ vendors : "categoryId"
  events }o--o{ vendors : "eventIds"
  events }o--o{ guests : "invitedEventIds / RSVP"
  events }o--o| websites : "eventIds"
  events o|--o{ albums : "eventId"
  events o|--o{ liveStreams : "eventId"
  albums o|--o{ media : "albumId"
  albums o|--o{ accessLinks : "albumId"
  guests o|--o{ accessLinks : "guestId"
  users o|--o{ media : "ownerUserId / uploader"
  accessLinks o|--o{ media : "uploader.accessLinkId"
  users o|--o{ emailJobs : "userId"
  guests o|--o{ emailJobs : "guestId"
  organizerInvitations o|--o{ emailJobs : "organizerInvitationId"
```

## Notes

- A user can exist without a wedding; a wedding has at least its creator in normal operation. Website configuration is at most one per wedding (created during setup).
- Guest invitation and RSVP are embedded; event arrays are many-to-many references.
- Profile media, global recovery email jobs and cleanup jobs can lack a weddingId. rateLimits is independent.
- Cover, receipt and attachment media references are omitted from the diagram for readability; see the database dictionary.
- MongoDB does not enforce foreign keys; services enforce tenant ownership and reference integrity.
- API design follow-up storage additions are not included until the database baseline is revised.
