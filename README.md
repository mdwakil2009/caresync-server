# CareSync — Backend API

Express 5 + MongoDB REST API for CareSync. It serves the public site, role-based dashboards, Stripe Checkout/webhooks, support tickets, and the CareSync AI chat integration. The Next.js frontend lives in the sibling `caresync` repository.

## Tech Stack

- **Runtime:** Node.js (ES modules), Express 5
- **Database:** MongoDB (`mongodb` driver)
- **Auth:** JWT verification via `jose` (`verifyToken`), role checks via `verifyRole`
- **Payments:** Stripe (`stripe` SDK, Checkout Sessions + webhook)
- **AI:** `@google/genai` using `GEMINI_API_KEY`
- **Config:** `dotenv`

## Getting Started

### Prerequisites

- Node.js 20+ (Node 24 used during development)
- MongoDB database
- Stripe test account/keys (for booking payments)
- Gemini API key (for AI replies; the server still runs without it, but `/api/ai/chat` returns an error)

### Setup

1. Install dependencies:

   ```bash
   npm install
   ```

2. Create `.env` from `.env.example` and fill in real values. Never commit `.env`.

3. Start the server:

   ```bash
   npm run dev
   ```

   The API listens on `PORT` (default `5000`).

### Environment Variables

| Variable | Purpose |
| --- | --- |
| `PORT` | HTTP port (default `5000`) |
| `DB_NAME` | MongoDB database name (e.g. `CareSync`) |
| `MONGODB_URL` | MongoDB connection string |
| `CLIENT_URL` | Frontend origin allowed by CORS and used for Stripe redirect URLs |
| `STRIPE_SECRET_KEY` | Stripe secret key |
| `STRIPE_WEBHOOK_SECRET` | Stripe webhook signing secret |
| `GEMINI_API_KEY` | Google Gemini API key for CareSync AI |
| `ADMIN_EMAIL` | Email used by `npm run seed:admin` |
| `ADMIN_PASSWORD` | Password used/synced by `npm run seed:admin` |

### Optional: Create/Seed an Admin

```bash
npm run seed:admin
```

This creates the admin user if missing, grants the `Admin` role, and syncs the credential password from `ADMIN_PASSWORD`. It only modifies that admin account.

## Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Start with nodemon |
| `npm start` | Start with node |
| `npm run seed:admin` | Create/update the admin account from env |
| `npm run lint` | Run ESLint |
| `npm run lint:fix` | Run ESLint with fixes |
| `npm run lint:check` | Fail on any warning |

## API Overview

Base URL: `http://localhost:5000`. All `/api/*` routes (except public and health/support create) require `Authorization: Bearer <jwt>`.

### App

- `GET /` — API health/welcome response
- `POST /api/appointments/webhook` — Stripe webhook (raw body, registered before `express.json()`)

### Doctors — `/api/doctors`

- Public approved doctor listing/details and doctor onboarding/verification endpoints
- Admin verification and doctor management endpoints (`verifyToken`, `verifyRole("Admin")`)
- Operator doctor-profile update endpoints

### Slots — `/api/slots`

- `POST /` — Operator creates a slot
- `GET /` — Operator lists own slots
- `PATCH /:id`, `DELETE /:id` — Operator updates/deletes own slots
- `GET /doctor/:doctorId` — Public available slots for a doctor
- `GET /:id` — Public slot details

Overlap validation rejects any overlapping active slot (available/reserved/booked); only cancelled slots are ignored.

### Appointments — `/api/appointments`

- Patient: create appointment, list own appointments, create Stripe Checkout Session, verify checkout session, cancel, payment history
- Operator: list own patients, analytics/earnings, mark a confirmed appointment completed (`PATCH /:id/complete`)
- Admin: list all appointments and payments

### Users — `/api/users`

- `PATCH /me/profile` — Logged-in user updates own profile
- Admin: `GET /admin/manage`, `PATCH /:id/role`, `PATCH /:id/status`

### Departments — `/api/departments`

- Public list; Admin create/update/delete

### Support / Contact — `/api/support`

- `POST /` — Public contact form creates a ticket (`name`, `email`, `subject`, `message`); stored with `status: "New"`, `isRead: false`
- `GET /` — Admin list tickets (supports `status`, `unread`, pagination/search)
- `GET /:id` — Admin full ticket detail (includes full message)
- `PATCH /:id/read` — Admin mark read/unread (`isRead`, `readAt`)
- `PATCH /:id/status` — Admin update status (`New`, `In Progress`, `Resolved`)

### Analytics — `/api/analytics`

- Public aggregate stats plus admin analytics (revenue from paid appointments, confirmed/completed counts, etc.)

### AI — `/api/ai`

- `POST /api/ai/chat` — Public chat proxy that sends conversation messages to Gemini and returns a reply. No API key is exposed to the frontend.

## Project Structure

```text
server.js                 Entry point: loads env, connects DB, starts Express
src/
  app.js                  Express app, CORS, middleware, route mounts, 404/error handlers
  config/                 DB and Stripe configuration
  middleware/             databaseMiddleware, verifyToken, verifyRole
  module/
    ai/                   Gemini chat controller + routes
    analytics/            Public/admin analytics
    appointment/          Booking, Stripe checkout/webhook, completion, admin/operator views
    department/           Department CRUD
    doctor/               Doctor onboarding, verification, public listing
    slot/                 Slot CRUD, reservation, overlap checks
    support/              Contact/support ticket CRUD + read/status
    user/                 User profile, roles, account status, admin listing
scripts/
  seed-admin.js           Admin account seeding
```

## Notes

- Payments are **Stripe only**; no other gateway is implemented.
- Stripe webhook verification requires the raw request body; it is mounted before JSON parsing.
- `GET /api/appointments/test-payment` is a simple test endpoint and is not used by the frontend.
- Keep `.env` secret and out of version control.
