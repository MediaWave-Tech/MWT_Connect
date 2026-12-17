# MWT Connect – Internship & Client Management System
**Organization:** Media Wave Technologies  
**Document Version:** 1.0  
**Timezone Standard:** `Asia/Kolkata` (IST, UTC+05:30)

---

## 1. Complete System Architecture

### 1.1 High-Level Architecture Overview

MWT Connect follows a decoupled, layered client–server architecture with strict separation between presentation, API transport, domain business logic, scheduled jobs, and persistence.

```
┌───────────────────────────────────────────────────────────────────────────┐
│                         CLIENT TIER (React + Vite)                        │
│  React 19 + TypeScript + Tailwind CSS + React Router + React Hook Form    │
│  Zod Validation + Axios Interceptors + Recharts + Lucide Icons            │
└───────────────────────────────────┬───────────────────────────────────────┘
                                    │ HTTPS / REST (JSON + JWT Bearer)
                                    ▼
┌───────────────────────────────────────────────────────────────────────────┐
│                      API & SECURITY GATEWAY (Express)                     │
│  Helmet │ CORS │ Rate Limiter │ Body Size Limit │ Request Logger          │
│  JWT Auth Middleware │ Zod Request Validation │ Centralized Error Handler │
└───────────────────────────────────┬───────────────────────────────────────┘
                                    │
        ┌───────────────────────────┼───────────────────────────┐
        ▼                           ▼                           ▼
┌───────────────┐         ┌───────────────────┐       ┌──────────────────┐
│  Controllers  │────────▶│  Domain Services  │◀──────│  Cron Scheduler  │
│  (HTTP I/O)   │         │  (Business Rules, │       │  (node-cron IST  │
│               │         │   IST Date Logic, │       │   Reminders &    │
│               │         │   Audit Logging)  │       │   Status Sync)   │
└───────────────┘         └─────────┬─────────┘       └──────────────────┘
                                    │ Mongoose ODM
                                    ▼
┌───────────────────────────────────────────────────────────────────────────┐
│                         DATABASE TIER (MongoDB)                           │
│  Collections: admins, interns, internship_domains, clients, projects,     │
│               notifications, activity_logs                                │
└───────────────────────────────────────────────────────────────────────────┘
```

### 1.2 Architectural Layers & Responsibilities

1. **Presentation Layer (`frontend/`)**
   - **Routing & Guards**: `ProtectedRoute` verifies valid JWT session via `AuthContext`; expired or `401` responses trigger automatic session cleanup and redirect to `/login`.
   - **State & Data Fetching**: Dedicated service modules (`src/services/*.service.ts`) backed by a configured Axios instance with request token injection and standardized error normalization.
   - **Form & Schema Integrity**: React Hook Form integrated with `@hookform/resolvers/zod` enforces client-side validation matching backend Zod contracts, preventing invalid date ranges, payment overages, and duplicate submissions (`isSubmitting` button locks).
   - **UI Architecture**: Enterprise neutral palette (`#F8FAFC` canvas, `#FFFFFF` surfaces, `#E2E8F0` borders, `#065F46` / `#059669` emerald accents). Responsive collapsible sidebar, topbar with breadcrumbs, live notification bell, and admin profile menu.

2. **API & Middleware Layer (`backend/src/`)**
   - **Security Middleware**: `helmet` headers, strict origin `cors`, `express-rate-limit` (stricter limit on `/api/auth/login`), JSON body size caps, and MongoDB query-injection sanitization (stripping `$`-prefixed keys / strict Zod type parsing).
   - **Authentication & Authorization**: Stateless JWT signed with `HS256` (`JWT_SECRET`, configurable expiry e.g. `8h` or `1d`), `bcrypt` password hashing (cost factor 12), and `authMiddleware` checking token validity and `passwordChangedAt` invalidation.
   - **Standardized Response Envelope**:
     - Success: `{ success: true, message: string, data: T, meta?: PaginationMeta }`
     - Error: `{ success: false, message: string, code: string, errors?: FieldError[] }`

3. **Domain Service Layer (`backend/src/services/`)**
   - Encapsulates all business invariants:
     - **IST Timezone Engine (`utils/dateIST.js`)**: All "today", "start of day", "end of day", "days remaining", and monthly aggregation boundaries are computed explicitly in `Asia/Kolkata`.
     - **Intern Lifecycle Engine**: Computes `durationDays`, derives status (`Upcoming`, `Active`, `Expiring Soon`, `Completed`) from IST current date, and enforces `endDate >= startDate`.
     - **Project Financial Engine**: Computes `pendingAmount = projectCost - amountPaid`, blocks payments exceeding `projectCost` unless executed through the explicit cost-adjustment endpoint (`PATCH /api/projects/:id/adjust-cost`), and records immutable payment/adjustment history entries.
     - **Audit Trail Service**: Writes structured `ActivityLog` documents inside every state-mutating workflow.

4. **Background Job Layer (`backend/src/jobs/`)**
   - Scheduled `node-cron` task (runs daily at 00:05 IST and hourly check) + startup catch-up sync:
     - Syncs intern statuses (`Upcoming` → `Active` → `Expiring Soon` → `Completed`).
     - Evaluates intern and project dates against IST today and inserts deduplicated `Notification` documents via unique `eventKey`.

---

## 2. Database Schema Design (MongoDB + Mongoose)

All schemas enable `{ timestamps: true }` (`createdAt`, `updatedAt`) and strict schema validation.

### 2.1 `Admin` (`admins`)
| Field | Type | Constraints / Rules |
|---|---|---|
| `_id` | ObjectId | Primary key |
| `name` | String | Required, trimmed, 2–80 chars |
| `email` | String | Required, unique, lowercase, trimmed, valid email |
| `passwordHash` | String | Required, `select: false`, bcrypt hash |
| `role` | String | Enum `['super_admin', 'admin']`, default `'admin'` |
| `isActive` | Boolean | Default `true` |
| `lastLoginAt` | Date | Nullable |
| `passwordChangedAt` | Date | Used to invalidate older JWTs on password change |

- **Indexes**: `{ email: 1 }` (unique).

---

### 2.2 `InternshipDomain` (`internship_domains`)
| Field | Type | Constraints / Rules |
|---|---|---|
| `_id` | ObjectId | Primary key |
| `name` | String | Required, unique (case-insensitive collation or normalized slug), trimmed |
| `slug` | String | Required, unique, lowercase kebab-case |
| `description` | String | Optional, max 300 chars |
| `isActive` | Boolean | Default `true` |
| `createdBy` | ObjectId | Ref `Admin` |

- **Initial Seed**: `Junior Software Engineer`, `Digital Marketing`, `HR & Human Resources`.
- **Indexes**: `{ slug: 1 }` (unique), `{ name: 1 }` (unique), `{ isActive: 1 }`.
- **Integrity Rule**: Domains referenced by existing interns cannot be hard-deleted (returns `409 Conflict` prompting deactivation instead).

---

### 2.3 `Intern` (`interns`)
| Field | Type | Constraints / Rules |
|---|---|---|
| `_id` | ObjectId | Primary key |
| `internCode` | String | Auto-generated unique ID (e.g. `MWT-INT-2026-0001`) |
| `studentName` | String | Required, trimmed, 2–100 chars |
| `mobileNumber` | String | Required, trimmed, 10–15 digits |
| `email` | String | Required, lowercase, trimmed |
| `collegeName` | String | Required, trimmed |
| `academicYear` | String | Required (e.g. `1st Year`, `2nd Year`, `3rd Year`, `Final Year`, `Graduate`) |
| `department` | String | Required, trimmed (e.g. `Computer Science`, `Commerce`) |
| `domain` | ObjectId | Ref `InternshipDomain`, required |
| `city` | String | Required, trimmed |
| `startDate` | Date | Required (stored normalized to IST start-of-day UTC equivalent) |
| `endDate` | Date | Required, validated `endDate >= startDate` |
| `durationDays` | Number | Auto-calculated inclusive days: `diffDays(startDate, endDate) + 1` |
| `registrationDate` | Date | Automatic, defaults to `Date.now` |
| `status` | String | Enum `['Upcoming', 'Active', 'Expiring Soon', 'Completed']` (auto-computed) |
| `certificateStatus` | String | Enum `['Not Issued', 'In Progress', 'Issued']`, default `'Not Issued'` |
| `notes` | String | Optional, max 1000 chars |
| `statusHistory` | Array | `[{ status, changedAt, note }]` for internship history tracking |
| `createdBy` | ObjectId | Ref `Admin` |

- **Status Computation Rule (IST today)**:
  - `todayIST < startDateIST` → `Upcoming`
  - `todayIST > endDateIST` → `Completed`
  - `startDateIST <= todayIST <= endDateIST` and `(endDateIST - todayIST) <= 7 days` → `Expiring Soon`
  - Otherwise → `Active`
- **Indexes**:
  - `{ internCode: 1 }` (unique)
  - `{ email: 1, domain: 1, startDate: 1 }`
  - `{ status: 1, endDate: 1 }`
  - `{ domain: 1 }`, `{ collegeName: 1 }`, `{ department: 1 }`, `{ city: 1 }`, `{ registrationDate: -1 }`
  - Text/regex-friendly index on `{ studentName: 1, mobileNumber: 1, email: 1 }`

---

### 2.4 `Client` (`clients`)
| Field | Type | Constraints / Rules |
|---|---|---|
| `_id` | ObjectId | Primary key |
| `clientCode` | String | Auto-generated unique ID (e.g. `MWT-CLT-2026-0001`) |
| `clientName` | String | Required, trimmed, 2–120 chars |
| `contactNumber` | String | Required, trimmed, 10–15 digits |
| `email` | String | Required, lowercase, trimmed |
| `address` | String | Required, trimmed, max 400 chars |
| `registrationDate` | Date | Automatic, defaults to `Date.now` |
| `internalNotes` | String | Optional, max 1500 chars |
| `createdBy` | ObjectId | Ref `Admin` |

- **Design Note**: Project fields live in the `Project` collection (no duplicated project cost/status on `Client`), while client list endpoints aggregate project counts, totals, and primary/latest project metadata on query.
- **Indexes**: `{ clientCode: 1 }` (unique), `{ clientName: 1 }`, `{ contactNumber: 1 }`, `{ email: 1 }`, `{ registrationDate: -1 }`.

---

### 2.5 `Project` (`projects`)
| Field | Type | Constraints / Rules |
|---|---|---|
| `_id` | ObjectId | Primary key |
| `projectCode` | String | Auto-generated unique ID (e.g. `MWT-PRJ-2026-0001`) |
| `client` | ObjectId | Ref `Client`, required |
| `projectTitle` | String | Required, trimmed, 2–150 chars |
| `projectDescription` | String | Required, trimmed, max 2000 chars |
| `startDate` | Date | Required |
| `expectedCompletionDate` | Date | Required, validated `expectedCompletionDate >= startDate` |
| `actualCompletionDate` | Date | Nullable, set automatically when marked `Completed` |
| `durationDays` | Number | Auto-calculated from `startDate` and `expectedCompletionDate` |
| `projectCost` | Number | Required, `>= 0` |
| `amountPaid` | Number | Default `0`, `>= 0`, validated `<= projectCost` |
| `pendingAmount` | Number | Auto-calculated: `projectCost - amountPaid` |
| `status` | String | Enum `['Planning', 'In Progress', 'On Hold', 'Completed', 'Cancelled']`, default `'Planning'` |
| `internalNotes` | String | Optional, max 1500 chars |
| `paymentHistory` | Array | `[{ amount, paidAt, paymentMethod, note, recordedBy }]` |
| `costAdjustments` | Array | `[{ previousCost, newCost, reason, adjustedAt, adjustedBy }]` |
| `createdBy` | ObjectId | Ref `Admin` |

- **Financial Integrity Rules**:
  - `pendingAmount` is always recomputed server-side (`projectCost - amountPaid`).
  - Recording a payment verifies `amountPaid + paymentAmount <= projectCost`. Exceeding `projectCost` is rejected with `400 Bad Request` unless the admin first executes an explicit cost adjustment workflow (`PATCH /api/projects/:id/adjust-cost`) with a required reason.
- **Indexes**: `{ projectCode: 1 }` (unique), `{ client: 1, status: 1 }`, `{ status: 1, expectedCompletionDate: 1 }`, `{ projectCost: 1 }`, `{ startDate: 1 }`.

---

### 2.6 `Notification` (`notifications`)
| Field | Type | Constraints / Rules |
|---|---|---|
| `_id` | ObjectId | Primary key |
| `eventKey` | String | Required, unique (prevents duplicate alerts for the same event) |
| `category` | String | Enum `['intern', 'project']` |
| `type` | String | Enum: `INTERN_STARTING_SOON`, `INTERN_EXPIRING_SOON`, `INTERN_COMPLETION_TODAY`, `INTERN_OVERDUE`, `PROJECT_DEADLINE_UPCOMING`, `PROJECT_DEADLINE_TODAY`, `PROJECT_OVERDUE`, `PROJECT_COMPLETED` |
| `severity` | String | Enum `['info', 'warning', 'critical', 'success']` |
| `title` | String | Required |
| `message` | String | Required |
| `entityType` | String | Enum `['Intern', 'Project']` |
| `entityId` | ObjectId | Required |
| `triggerDateIST` | String | `YYYY-MM-DD` in `Asia/Kolkata` |
| `isRead` | Boolean | Default `false` |
| `readAt` | Date | Nullable |

- **Deduplication**: `eventKey` format e.g. `INTERN_EXPIRING_SOON:<internId>:<endDateIST>` or `PROJECT_OVERDUE:<projectId>:<expectedEndDateIST>`. Upserted with `$setOnInsert` so re-running the job never duplicates alerts or resets `isRead`.
- **Indexes**: `{ eventKey: 1 }` (unique), `{ isRead: 1, createdAt: -1 }`, `{ category: 1, createdAt: -1 }`.

---

### 2.7 `ActivityLog` (`activity_logs`)
| Field | Type | Constraints / Rules |
|---|---|---|
| `_id` | ObjectId | Primary key |
| `action` | String | Enum: `INTERN_CREATED`, `INTERN_UPDATED`, `INTERN_DELETED`, `CLIENT_CREATED`, `CLIENT_UPDATED`, `CLIENT_DELETED`, `PROJECT_CREATED`, `PROJECT_UPDATED`, `PROJECT_STATUS_CHANGED`, `PAYMENT_RECORDED`, `PROJECT_COST_ADJUSTED`, `DOMAIN_CREATED`, `DOMAIN_UPDATED`, `DOMAIN_DELETED`, `PASSWORD_CHANGED` |
| `entityType` | String | Enum `['Intern', 'Client', 'Project', 'InternshipDomain', 'Admin']` |
| `entityId` | ObjectId | Required |
| `entityLabel` | String | Snapshot label (e.g. student name or project title) for historical display even after deletion |
| `description` | String | Human-readable summary |
| `metadata` | Mixed | Optional structured diff / amounts |
| `performedBy` | ObjectId | Ref `Admin`, required |

- **Indexes**: `{ createdAt: -1 }`, `{ entityType: 1, entityId: 1 }`, `{ action: 1 }`.

---

## 3. API Endpoint Documentation

Base URL: `/api`  
Authentication: `Authorization: Bearer <jwt>` required on all endpoints except `GET /api/health` and `POST /api/auth/login`.

### 3.1 Health & Auth (`/api/health`, `/api/auth`)
| Method | Endpoint | Description | Request / Query |
|---|---|---|---|
| `GET` | `/api/health` | Service & DB readiness probe | — |
| `POST` | `/api/auth/login` | Admin login & JWT issuance | `{ email, password }` |
| `POST` | `/api/auth/logout` | Audit logout acknowledgement | — |
| `GET` | `/api/auth/me` | Get authenticated admin profile | — |
| `PUT` | `/api/auth/change-password` | Change admin password | `{ currentPassword, newPassword, confirmPassword }` |

### 3.2 Dashboard (`/api/dashboard`)
| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/api/dashboard/overview` | Returns all 8 live KPIs (IST today), monthly intern & client registration series (12 months), domain distribution, recent interns, recent clients, upcoming intern completion reminders, expired intern records, upcoming project completion reminders, and recent activity logs. |

### 3.3 Internship Domains (`/api/domains`)
| Method | Endpoint | Description | Query / Body |
|---|---|---|---|
| `GET` | `/api/domains` | List domains with intern counts | `?activeOnly=true\|false&search=` |
| `POST` | `/api/domains` | Create new domain | `{ name, description, isActive }` |
| `PUT` | `/api/domains/:id` | Update domain details | `{ name, description, isActive }` |
| `PATCH` | `/api/domains/:id/toggle` | Activate / deactivate domain | — |
| `DELETE` | `/api/domains/:id` | Delete domain (blocked if interns assigned) | — |

### 3.4 Interns (`/api/interns`)
| Method | Endpoint | Description | Query / Body |
|---|---|---|---|
| `GET` | `/api/interns` | Paginated, sorted, filtered list | `page, limit, sortBy, sortOrder, search, domain, college, department, academicYear, city, status, startFrom, startTo, endFrom, endTo, regFrom, regTo` |
| `GET` | `/api/interns/filters` | Distinct filter options (colleges, departments, cities, years) | — |
| `GET` | `/api/interns/export` | Export filtered intern records (CSV / JSON for Excel) | Same filter params + `format=csv\|xlsx` |
| `GET` | `/api/interns/:id` | Full intern profile + status history | — |
| `POST` | `/api/interns` | Register new intern | Intern fields (`endDate >= startDate` enforced) |
| `PUT` | `/api/interns/:id` | Update intern details & recalculate duration/status | Intern fields |
| `DELETE` | `/api/interns/:id` | Delete intern + log activity | — |

### 3.5 Clients (`/api/clients`)
| Method | Endpoint | Description | Query / Body |
|---|---|---|---|
| `GET` | `/api/clients` | Paginated client list with aggregated project & financial summaries | `page, limit, sortBy, sortOrder, search, projectStatus, minCost, maxCost, regFrom, regTo, startFrom, startTo, endFrom, endTo` |
| `GET` | `/api/clients/export` | Export filtered client records | Same filter params + `format=csv\|xlsx` |
| `GET` | `/api/clients/:id` | Client profile + all associated projects + financial summary | — |
| `POST` | `/api/clients` | Create client (optionally with initial project) | `{ clientName, contactNumber, email, address, internalNotes, initialProject? }` |
| `PUT` | `/api/clients/:id` | Update client details | Client fields |
| `DELETE` | `/api/clients/:id` | Delete client (blocked or cascades cleanly with confirmation if projects exist) | `?cascade=true\|false` |

### 3.6 Projects (`/api/projects`)
| Method | Endpoint | Description | Query / Body |
|---|---|---|---|
| `GET` | `/api/projects` | Paginated, filtered project list | `page, limit, sortBy, sortOrder, search, clientId, status, minCost, maxCost, startFrom, startTo, endFrom, endTo` |
| `GET` | `/api/projects/:id` | Project details, payment history, cost adjustments | — |
| `POST` | `/api/projects` | Create project linked to an existing client | Project fields (`amountPaid <= projectCost`, `expectedCompletionDate >= startDate`) |
| `PUT` | `/api/projects/:id` | Update project metadata/dates/status | Project fields |
| `PATCH` | `/api/projects/:id/status` | Update project status + record completion date/notification | `{ status, note? }` |
| `POST` | `/api/projects/:id/payments` | Record a payment (rejects if `amountPaid + amount > projectCost`) | `{ amount, paidAt?, paymentMethod?, note? }` |
| `PATCH` | `/api/projects/:id/adjust-cost` | Explicit project cost adjustment workflow | `{ newProjectCost, reason }` |
| `DELETE` | `/api/projects/:id` | Delete project + log activity | — |

### 3.7 Notifications (`/api/notifications`)
| Method | Endpoint | Description | Query / Body |
|---|---|---|---|
| `GET` | `/api/notifications` | List notifications + unread count | `page, limit, category, unreadOnly` |
| `POST` | `/api/notifications/sync` | Trigger manual reminder scan (admin convenience) | — |
| `PATCH` | `/api/notifications/:id/read` | Mark single notification as read | — |
| `PATCH` | `/api/notifications/read-all` | Mark all unread notifications as read | — |

### 3.8 Reports & Activity Logs (`/api/reports`, `/api/activity-logs`)
| Method | Endpoint | Description | Query |
|---|---|---|---|
| `GET` | `/api/reports/overview` | All internship, domain, college, monthly, client, project status, cost & pending payment reports | `from, to` (IST date range) |
| `GET` | `/api/reports/export` | Export selected report dataset as CSV/XLSX | `type, from, to, format` |
| `GET` | `/api/activity-logs` | Paginated audit trail | `page, limit, action, entityType` |

---

## 4. Folder Structure

```text
MWT_Connect/
├── docs/
│   └── ARCHITECTURE.md
├── backend/
│   ├── .env.example
│   ├── package.json
│   ├── vitest.config.js (or jest.config.js)
│   └── src/
│       ├── config/
│       │   ├── env.js
│       │   └── db.js
│       ├── models/
│       │   ├── Admin.js
│       │   ├── InternshipDomain.js
│       │   ├── Intern.js
│       │   ├── Client.js
│       │   ├── Project.js
│       │   ├── Notification.js
│       │   └── ActivityLog.js
│       ├── controllers/
│       │   ├── auth.controller.js
│       │   ├── dashboard.controller.js
│       │   ├── domain.controller.js
│       │   ├── intern.controller.js
│       │   ├── client.controller.js
│       │   ├── project.controller.js
│       │   ├── notification.controller.js
│       │   ├── report.controller.js
│       │   └── activityLog.controller.js
│       ├── routes/
│       │   ├── index.js
│       │   ├── auth.routes.js
│       │   ├── dashboard.routes.js
│       │   ├── domain.routes.js
│       │   ├── intern.routes.js
│       │   ├── client.routes.js
│       │   ├── project.routes.js
│       │   ├── notification.routes.js
│       │   ├── report.routes.js
│       │   └── activityLog.routes.js
│       ├── services/
│       │   ├── auth.service.js
│       │   ├── dashboard.service.js
│       │   ├── domain.service.js
│       │   ├── intern.service.js
│       │   ├── client.service.js
│       │   ├── project.service.js
│       │   ├── notification.service.js
│       │   ├── report.service.js
│       │   └── activityLog.service.js
│       ├── middleware/
│       │   ├── auth.middleware.js
│       │   ├── validate.middleware.js
│       │   ├── sanitize.middleware.js
│       │   └── error.middleware.js
│       ├── validators/
│       │   ├── auth.validator.js
│       │   ├── domain.validator.js
│       │   ├── intern.validator.js
│       │   ├── client.validator.js
│       │   ├── project.validator.js
│       │   └── report.validator.js
│       ├── jobs/
│       │   └── reminder.job.js
│       ├── scripts/
│       │   └── seed.js
│       ├── utils/
│       │   ├── ApiError.js
│       │   ├── ApiResponse.js
│       │   ├── asyncHandler.js
│       │   ├── dateIST.js
│       │   └── csvExport.js
│       ├── app.js
│       └── server.js
└── frontend/
    ├── .env.example
    ├── index.html
    ├── package.json
    ├── tsconfig.json
    ├── vite.config.ts
    └── src/
        ├── assets/
        ├── components/
        │   ├── ui/               (Button, Card, Modal, ConfirmDialog, Badge, EmptyState, Skeleton, Input, Select, Toast)
        │   ├── tables/           (DataTable, Pagination, ColumnVisibilityMenu)
        │   ├── layout/           (Sidebar, Topbar, Breadcrumbs, NotificationBell, ProfileDropdown)
        │   └── forms/            (InternForm, ClientForm, ProjectForm, PaymentModal, CostAdjustModal)
        ├── layouts/
        │   ├── DashboardLayout.tsx
        │   └── AuthLayout.tsx
        ├── pages/
        │   ├── auth/             (LoginPage.tsx)
        │   ├── dashboard/        (DashboardPage.tsx)
        │   ├── interns/          (InternListPage.tsx, InternDetailPage.tsx)
        │   ├── clients/          (ClientListPage.tsx, ClientDetailPage.tsx)
        │   ├── projects/         (ProjectListPage.tsx, ProjectDetailPage.tsx)
        │   ├── domains/          (DomainManagementPage.tsx)
        │   ├── reports/          (ReportsPage.tsx)
        │   ├── notifications/    (NotificationsPage.tsx)
        │   └── settings/         (SettingsPage.tsx)
        ├── hooks/
        │   ├── useDebounce.ts
        │   └── useAuth.ts
        ├── services/
        │   ├── api.ts
        │   ├── auth.service.ts
        │   ├── dashboard.service.ts
        │   ├── domain.service.ts
        │   ├── intern.service.ts
        │   ├── client.service.ts
        │   ├── project.service.ts
        │   ├── notification.service.ts
        │   └── report.service.ts
        ├── context/
        │   ├── AuthContext.tsx
        │   └── ToastContext.tsx
        ├── utils/
        │   ├── formatters.ts
        │   └── exportUtils.ts
        ├── validations/
        │   ├── auth.schema.ts
        │   ├── intern.schema.ts
        │   ├── client.schema.ts
        │   ├── project.schema.ts
        │   └── domain.schema.ts
        ├── routes/
        │   ├── AppRoutes.tsx
        │   └── ProtectedRoute.tsx
        ├── App.tsx
        └── main.tsx
```

---

## 5. Development Roadmap (10 Phases)

| Phase | Scope | Key Deliverables & Verification |
|---|---|---|
| **Phase 1** | Project setup, folder structure, DB connection & Admin Auth | Backend & Frontend scaffolding, `.env` config, MongoDB connection + health check, `Admin` model, env-driven seed script, `POST /api/auth/login`, `GET /api/auth/me`, `PUT /api/auth/change-password`, `POST /api/auth/logout`, JWT middleware, Login UI & ProtectedRoute. Verified with auth API tests + frontend build. |
| **Phase 2** | Dashboard layout, navigation & live KPI cards | Enterprise emerald/neutral SaaS shell (collapsible sidebar, topbar, breadcrumbs, profile dropdown, notification bell placeholder), `GET /api/dashboard/overview` with `Asia/Kolkata` KPI & chart queries, Recharts visualizations, recent lists & activity panel. |
| **Phase 3** | Internship Management & Domain Management | `InternshipDomain` & `Intern` models, default 3 domains seeded, IST duration & status engine (`Upcoming`, `Active`, `Expiring Soon`, `Completed`), full Intern & Domain CRUD, Intern Detail view with history, confirmation dialogs. |
| **Phase 4** | Client Management (CRUD & Profile) | `Client` model, Client registration supporting optional initial project, Client Profile view listing all client projects & financial rollups, edit & delete workflows. |
| **Phase 5** | Project Management & Payment Tracking | `Project` model, dedicated Project list & detail pages, `pendingAmount` auto-calculation, status transitions, Payment recording with over-payment guard, Explicit Cost Adjustment workflow. |
| **Phase 6** | Advanced Filtering, Searching, Sorting & Pagination | Reusable `DataTable` with debounced search, multi-filter panels (all required Intern & Client filters), column visibility toggles, server-side pagination/sorting, rows-per-page, clear all filters, CSV/Excel export. |
| **Phase 7** | Smart Notification System & Cron Scheduler | `Notification` model with deduplicated `eventKey`, `node-cron` IST reminder engine (intern starting/expiring/due/overdue + project upcoming/due/overdue/completed), topbar notification bell + unread badge + Notifications page. |
| **Phase 8** | Reports, Analytics & Exports | `GET /api/reports/overview` & export endpoints covering all 10 required reports, IST date-range filter controls, Recharts analytics, CSV/Excel downloads. |
| **Phase 9** | Activity Logs, Security Hardening & Validation | Full `ActivityLog` audit coverage across all mutations, Helmet/CORS/rate-limiting/sanitization audit, edge-case validation & error state polish, responsive mobile/tablet audit. |
| **Phase 10** | Complete Testing & Production Deployment | Comprehensive backend integration tests (`mongodb-memory-server`), frontend typecheck & production build, deployment scripts/docs (`README.md`, production env guide, `npm run build` verification). |
