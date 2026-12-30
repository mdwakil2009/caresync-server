
<div align="center">

# ⚙️ CareSync Backend

### Secure & Scalable Healthcare Management API

**Powering Connected Healthcare with Reliable Backend Architecture.**

A modular REST API backend for CareSync — a next-generation telehealth and specialist care booking platform.

<br />

[![Live API](https://img.shields.io/badge/Live%20API-CareSync%20Backend-2563EB?style=for-the-badge&logo=vercel&logoColor=white)](https://caresync-server-seven.vercel.app)

![Node.js](https://img.shields.io/badge/Node.js-339933?style=flat-square&logo=node.js&logoColor=white)
![Express](https://img.shields.io/badge/Express.js-000000?style=flat-square&logo=express&logoColor=white)
![MongoDB](https://img.shields.io/badge/MongoDB-47A248?style=flat-square&logo=mongodb&logoColor=white)
![Stripe](https://img.shields.io/badge/Stripe-635BFF?style=flat-square&logo=stripe&logoColor=white)
![JavaScript](https://img.shields.io/badge/JavaScript-ESM-F7DF1E?style=flat-square&logo=javascript&logoColor=black)

</div>

---

## 📖 About the Backend

CareSync Backend is the server-side foundation of the CareSync healthcare platform.

Built with **Node.js, Express.js, and MongoDB**, it provides RESTful APIs for authentication, user management, doctor verification, specialist discovery, appointment scheduling, payment processing, analytics, and AI-powered healthcare assistance.

The backend follows a modular architecture to separate application responsibilities and maintain organized API operations.

It supports three primary user roles:

- **Admin:** Manages doctors, users, departments, appointments, and platform analytics.
- **Operator:** Manages professional profiles and consultation schedules.
- **User:** Discovers specialists and manages healthcare appointments.

The backend also integrates Stripe for secure appointment payments and Google Gemini for AI-powered health assistance.

## 🌐 Live Backend

| Resource | Link |
|:---|:---|
| Live Backend API | https://caresync-server-seven.vercel.app |
| Frontend Application | https://caresync-seven-neon.vercel.app |
| Frontend Repository | Add Frontend GitHub URL |
| Backend Repository | Add Backend GitHub URL |

**API Status:** `https://caresync-server-seven.vercel.app/`

---

## ✨ Core Backend Features

### 🔐 Authentication & Authorization

- Better Auth integration.
- Role-based access control.
- Admin, Operator, and User roles.
- JWT-based protected API authorization.
- Better Auth JWKS-based token verification.
- Protected administrative endpoints.
- Secure access to authenticated user resources.

### 👨‍⚕️ Doctor Management

- Doctor registration and profile management.
- Doctor verification workflow.
- Pending doctor application management.
- Approve and reject doctor applications.
- Doctor account status management.
- Public specialist listing.
- Doctor profile details retrieval.

### 🔎 Specialist Search & Filtering

- Search medical specialists.
- Filter by department and specialization.
- Filter by minimum and maximum consultation fees.
- Location-based filtering.
- Sorting support.
- Server-side pagination.
- Efficient MongoDB query operations.

### 📅 Appointment & Slot Management

- Create consultation availability slots.
- Retrieve available doctor slots.
- Update and delete consultation slots.
- Online and in-person consultation modes.
- Appointment booking.
- Appointment cancellation.
- Appointment status management.
- Booking collision validation.
- Prevention of conflicting confirmed bookings.

### 💳 Stripe Payment Integration

- Stripe Test Mode integration.
- Secure checkout session creation.
- Appointment payment verification.
- Stripe webhook handling.
- Payment status management.
- Transaction record storage.
- Booking reference management.
- Payment and appointment synchronization.

### 📊 Analytics & Reporting

- Admin dashboard analytics.
- Operator dashboard analytics.
- Total registered users.
- Pending doctor verifications.
- Active appointment statistics.
- Total platform revenue.
- Monthly appointment volume.
- Doctor revenue calculations.
- Patient rating aggregation where rating data is available.

### 🤖 AI Health Assistant

- Backend AI integration.
- Google Gemini API integration.
- Healthcare-related conversational requests.
- Initial health guidance.
- Medical department suggestions.
- Secure server-side AI API configuration.

---

## 🛠️ Technology Stack

| Technology | Purpose |
|:---|:---|
| Node.js | Server-side JavaScript runtime |
| Express.js | REST API framework |
| JavaScript ES Modules | Modular code organization |
| MongoDB | Database management |
| MongoDB Driver | Database connectivity |
| Better Auth | Authentication integration |
| JWT / JWKS | Token verification |
| Stripe | Payment processing |
| Google Gemini | AI integration |
| dotenv | Environment configuration |
| CORS | Cross-origin request management |
| Nodemon | Development server monitoring |

---

## 🏗️ Backend Architecture

CareSync Backend uses a modular Express.js architecture.

The application separates different backend responsibilities into dedicated modules.

### Main Backend Modules

| Module | Responsibility |
|:---|:---|
| Configuration | Database and service configuration |
| Middleware | Authentication and authorization |
| Users | User profile and account management |
| Doctors | Doctor registration and verification |
| Departments | Medical department management |
| Slots | Consultation availability management |
| Appointments | Appointment booking and management |
| Payments | Stripe checkout and payment verification |
| Analytics | Admin and Operator statistics |
| AI | AI Health Assistant integration |

---

## 🔌 API Documentation

All API endpoints use the following production base URL:

```text
https://caresync-server-seven.vercel.app
```

For local development:

```text
http://localhost:5000
```

### 01. Doctor APIs

Base Route: `/api/doctors`

| Method | Endpoint | Description |
|:---|:---|:---|
| GET | `/api/doctors` | Retrieve doctors |
| GET | `/api/doctors/details/:id` | Retrieve doctor details |
| GET | `/api/doctors/admin` | Admin doctor management |
| GET | `/api/doctors/pending` | Retrieve pending doctors |
| POST | `/api/doctors/register` | Doctor registration |
| PATCH | `/api/doctors/:id/approve` | Approve doctor |
| PATCH | `/api/doctors/:id/reject` | Reject doctor |

### 02. User APIs

Base Route: `/api/users`

| Method | Endpoint | Description |
|:---|:---|:---|
| PATCH | `/api/users/me/profile` | Update current user profile |
| PATCH | `/api/users/:id/role` | Update user role |
| PATCH | `/api/users/:id/status` | Update account status |

### 03. Department APIs

Base Route: `/api/departments`

| Method | Endpoint | Description |
|:---|:---|:---|
| GET | `/api/departments` | Retrieve medical departments |

### 04. Slot APIs

Base Route: `/api/slots`

| Method | Endpoint | Description |
|:---|:---|:---|
| GET | `/api/slots/doctor/:doctorId` | Retrieve available doctor slots |

The slot management module also supports authenticated slot creation, updating, and deletion.

### 05. Appointment APIs

Base Route: `/api/appointments`

| Method | Endpoint | Description |
|:---|:---|:---|
| POST | `/api/appointments` | Create appointment |
| GET | `/api/appointments/my` | Retrieve personal appointments |
| POST | `/api/appointments/checkout` | Initiate checkout |
| POST | `/api/appointments/checkout-session` | Create Stripe checkout session |
| PATCH | `/api/appointments/:id/cancel` | Cancel appointment |
| POST | `/api/appointments/webhook` | Handle Stripe webhook events |

### 06. Analytics APIs

Base Route: `/api/analytics`

| Method | Endpoint | Description |
|:---|:---|:---|
| GET | `/api/analytics/admin` | Admin dashboard analytics |
| GET | `/api/analytics/operator` | Operator dashboard analytics |

### 07. AI Assistant API

Base Route: `/api/ai`

| Method | Endpoint | Description |
|:---|:---|:---|
| POST | `/api/ai/chat` | Process AI chat requests |

**Note:** The endpoint list summarizes the implemented API modules. Protected routes require the appropriate authentication and authorization. Verify exact route methods and parameter names against the current source code before using this table as a formal API contract.

---

## 🧠 Mandatory Technical Challenges

CareSync implements the four technical challenges specified in Assignment-10_CAT_0001.

### 01. MongoDB Aggregation Pipeline

The Operator analytics endpoint:

```http
GET /api/analytics/operator
```

Uses MongoDB aggregation operations, including:

- `$match`
- `$group`
- `$project`

Designed to calculate:

- Total revenue.
- Monthly appointment volume.
- Doctor-related performance statistics.
- Average patient ratings where available.

### 02. Slot Collision & Double-Booking Prevention

Before accepting an appointment booking, the backend validates the requested doctor, date, and time slot.

The validation prevents conflicting confirmed bookings.

This helps maintain appointment consistency and prevents multiple patients from booking the same confirmed consultation slot.

### 03. Role-Based Token Middleware

Protected API endpoints validate authentication and authorization.

Access control ensures that:

- Patients can access their own protected resources.
- Operators can manage their authorized professional resources.
- Administrators can access administrative operations.

Unauthorized requests receive appropriate HTTP responses, including `401 Unauthorized` and `403 Forbidden`.

### 04. Compound Query, Filtering & Pagination

Doctor search supports multiple filtering conditions.

Supported filtering criteria include:

- Department.
- Minimum consultation fee.
- Maximum consultation fee.
- Location.
- Sorting.
- Pagination.

MongoDB query operations use server-side `.skip()` and `.limit()` for paginated results.

---

## 💳 Payment Workflow

CareSync uses Stripe Test Mode for appointment payments.

### Payment Process

1. Patient selects an available consultation slot.
2. Backend validates appointment availability.
3. A pending appointment is created.
4. Backend creates a Stripe Checkout Session.
5. Patient completes payment through Stripe.
6. Stripe sends the payment event to the backend webhook.
7. Backend verifies the payment event.
8. Appointment and transaction records are updated.
9. The confirmed appointment becomes available in the patient's appointment history.

### Payment Information

The backend manages:

- Transaction IDs.
- Booking references.
- Payment status.
- Payment timestamps.
- Appointment payment information.

Stripe secret keys and webhook secrets must remain server-side.

---

## 🤖 AI Health Assistant Integration

The backend provides an API integration for the CareSync AI Health Assistant.

**AI Endpoint:**

```http
POST /api/ai/chat
```

The AI service processes healthcare-related questions and returns informational responses.

Its purpose includes:

- General health guidance.
- Initial symptom-related information.
- Relevant medical department suggestions.
- Specialist discovery assistance.

AI responses are informational and do not replace professional medical diagnosis or treatment.

---

## 🚀 Getting Started

Follow these instructions to run the backend locally.

### Prerequisites

Make sure you have installed:

- Node.js
- npm
- Git
- MongoDB Atlas account or MongoDB instance

### Step 01 — Clone the Repository

```bash
git clone <YOUR_BACKEND_REPOSITORY_URL>
```

### Step 02 — Navigate to the Project

```bash
cd caresync-server
```

### Step 03 — Install Dependencies

```bash
npm install
```

### Step 04 — Configure Environment Variables

Create a `.env` file in the backend root directory.

```env
PORT=5000

MONGODB_URL=your_mongodb_connection_string

CLIENT_URL=http://localhost:3000

STRIPE_SECRET_KEY=your_stripe_secret_key

GEMINI_API_KEY=your_gemini_api_key
GEMINI_MODEL=your_configured_gemini_model

CHATBOT_REQUIRE_AUTH=true
```

**Environment Variable Description**

| Variable | Description |
|:---|:---|
| `PORT` | Backend server port |
| `MONGODB_URL` | MongoDB connection string |
| `CLIENT_URL` | Frontend application origin |
| `STRIPE_SECRET_KEY` | Stripe secret API key |
| `GEMINI_API_KEY` | Google Gemini API key |
| `GEMINI_MODEL` | Configured Gemini model |
| `CHATBOT_REQUIRE_AUTH` | AI chatbot authentication setting |

Make sure these variable names match your actual backend configuration.

Do not commit `.env` or publish private credentials.

### Step 05 — Start Development Server

```bash
npm run dev
```

### Step 06 — Access Backend API

```text
http://localhost:5000
```

Expected response:

```json
{
  "success": true,
  "message": "Welcome to CareSync Backend API"
}
```

---

## 🔒 Security & Best Practices

CareSync follows security-focused backend practices.

- Environment-based secret management.
- Better Auth integration.
- JWKS-based token verification.
- Role-based authorization.
- Protected API routes.
- MongoDB connection management.
- Stripe webhook verification.
- Server-side payment processing.
- CORS configuration.
- Appointment booking validation.
- Secure AI API key handling.

Sensitive credentials must never be hardcoded or committed to GitHub.

---

## ☁️ Deployment

The CareSync backend is deployed on Vercel.

**Production API:**

https://caresync-server-seven.vercel.app

### Deployment Checklist

1. Connect the backend repository to Vercel.
2. Configure production environment variables.
3. Set the production MongoDB connection string.
4. Configure the frontend origin through `CLIENT_URL`.
5. Configure Better Auth JWKS integration.
6. Configure Stripe production or test-mode credentials as required.
7. Configure Stripe webhook endpoint.
8. Verify API responses and protected routes.
9. Test appointment booking and payment verification.
10. Verify frontend-backend communication.

---

## 📦 Frontend Integration

CareSync Backend provides the API services used by the CareSync frontend.

**Frontend Application:**

https://caresync-seven-neon.vercel.app

The frontend communicates with the backend through:

```env
NEXT_PUBLIC_API_URL=https://caresync-server-seven.vercel.app
```

The backend must allow the deployed frontend origin through its CORS configuration.

---

## 📋 Assignment Information

| Information | Details |
|:---|:---|
| Assignment ID | `Assignment-10_CAT_0001` |
| Project Name | CareSync |
| Project Type | Healthcare Management API |
| Backend Runtime | Node.js |
| Backend Framework | Express.js |
| Database | MongoDB |
| Authentication | Better Auth |
| Authorization | JWT / JWKS |
| Payment Gateway | Stripe |
| AI Integration | Google Gemini |
| Deployment | Vercel |

### GitHub Commit Requirements

| Repository | Minimum Meaningful Commits |
|:---|---:|
| Frontend | 20+ |
| Backend | 12+ |

Maintain meaningful commit history documenting actual implementation changes.

---

## ⚠️ Medical Disclaimer

CareSync is an educational healthcare platform developed for Assignment-10_CAT_0001.

The AI Health Assistant provides general informational guidance only. It is not a substitute for qualified medical professionals, clinical diagnosis, or emergency healthcare services.

---

<div align="center">

## 💙 CareSync Backend

### Powering Better Healthcare Through Technology.

Secure APIs. Reliable Bookings. Connected Healthcare.

**Live API:** [caresync-server-seven.vercel.app](https://caresync-server-seven.vercel.app)

Developed for Assignment-10_CAT_0001.

</div>
