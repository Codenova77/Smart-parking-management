# ParkZen internals

## Request flow

```mermaid
flowchart TD
  A[Driver or owner] --> B[Browser]
  B --> C{Mode}
  C -->|Demo| D[Browser storage]
  C -->|Accounts| E[Node function]
  E --> F[User accounts]
  E --> G[Market revision]
  D --> H[Parking rules]
  G --> H
```

The browser calls `GET /api/parking` on load. With neither environment variable set, the response is `{"demo":true}`. The browser then uses a local market and a per-tab profile. Web Locks serialise local read-modify-write operations in supporting browsers.

In shared mode the browser receives a filtered view of the market. Every mutation checks the session on the server. An anonymous visitor can see active listings and time blocks. The driver sees their own tickets. The owner sees reservations on their listings with the code and driver ID removed.

## Data model

```mermaid
erDiagram
  USER ||--o{ LOT : owns
  USER ||--o{ BOOKING : reserves
  LOT ||--o{ BOOKING : receives
  USER {
    string id PK
    string email UK
    string role
    string name
    string hash
  }
  LOT {
    string id PK
    string owner FK
    string address
    number capacity
    number rate
    string vehicle
    boolean active
  }
  BOOKING {
    string id PK
    string driver FK
    string lot FK
    number bay
    number start
    number end
    string code
    number amount
  }
```

`users` contains one record per account, with a unique normalised email and a bcrypt password hash. The signed session lasts seven days in an HTTP-only cookie. A sign-out removes that cookie from the browser.

`markets` stores a single document with `_id` set to `campus`, a numeric revision and arrays of lots and bookings. An update checks the revision and increments it in the same MongoDB write. A conflict causes a fresh read and revalidation, up to six attempts. This design keeps the demo simple. Its limits are the maximum document size and contention between unrelated updates.

## HTTP contract

`GET /api/parking` returns `user`, `lots`, `tickets`, `blocks` and server time `now` in account mode. `POST /api/parking` accepts JSON with `X-ParkZen: 1` and an `action` property. The same filtered view is returned on success. Times are Unix milliseconds. The interface converts to and from IST.

| Action | Additional fields | Who |
| --- | --- | --- |
| `signup` | name, email, password, role (driver or host) | Visitor |
| `login` | email, password | Visitor |
| `logout` | None | Current user |
| `list` | name, address, lat, lng, capacity, vehicle, rate, open, close | Host |
| `toggle` | lot, active | Listing owner |
| `book` | lot, bay, vehicle, start, end | Driver |
| `cancel` | booking | Booking driver |
| `enter` | booking, code | Listing owner |
| `exit` | booking | Listing owner |

Errors have an `error` message. The API uses 400 for invalid inputs, 401 for failed authentication, 403 for insufficient permissions, 404 for missing records, 409 for conflicts and 503 for configuration or database failures.

## Booking states

```mermaid
stateDiagram-v2
  [*] --> Reserved
  Reserved --> Cancelled: Driver cancels
  Reserved --> Expired: End without check-in
  Reserved --> Parked: Owner verifies ticket
  Parked --> Completed: Checkout or scheduled end
```

Expiry is derived from timestamps when a view is read. No background process is required. The browser refreshes availability on focus and every 30 seconds while visible, outside dialogs. The server always rechecks a new booking even when the page shows an older snapshot.
