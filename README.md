# LeaveOps - Employee Leave Management System

[![React](https://img.shields.io/badge/React_18-61DAFB?style=for-the-badge&logo=react&logoColor=black)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![FastAPI](https://img.shields.io/badge/FastAPI-009688?style=for-the-badge&logo=fastapi&logoColor=white)](https://fastapi.tiangolo.com/)
[![Docker](https://img.shields.io/badge/Docker-2496ED?style=for-the-badge&logo=docker&logoColor=white)](https://www.docker.com/)
[![MySQL](https://img.shields.io/badge/MySQL_8.0-4479A1?style=for-the-badge&logo=mysql&logoColor=white)](https://www.mysql.com/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-06B6D4?style=for-the-badge&logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)

A production-ready full-stack employee leave management system with enterprise-grade security, real-time balance tracking, and fully containerized deployment.

> **⭐ | 🔒 Security Hardened | 🚀 Scalable Architecture**

---

## Table of Contents

- [Features](#-features)
- [Tech Stack](#️-tech-stack)
- [Architecture](#️-architecture)
- [Project Structure](#-project-structure)
- [Quick Start](#-quick-start)
- [Default Login](#-default-login)
- [Monitoring & Health](#-monitoring--health)
- [Testing](#-testing)
- [Security Features](#-security-features)
- [API Documentation](#-api-documentation)
- [Docker Commands](#-docker-commands)
- [Development Commands](#️-development-commands)
- [Roadmap](#-roadmap)
- [Known Limitations](#-known-limitations)
- [Contributing](#-contributing)
- [License](#-license)

---

## ✨ Features

### 🔐 Authentication & Security
- **JWT-based auth** with `httpOnly`, `SameSite=Lax` cookies (XSS-proof)
- **Invite-only onboarding** with cryptographically secure tokens
- **Two-factor email verification** for email changes
- **Step-up re-authentication** for sensitive operations
- **Rate limiting** on all auth endpoints (5/min login, 10/hr invites)
- **Session invalidation** on password reset

### 👥 Role-Based Access Control
- **HR (Superuser)** and **Employee** roles with server-side enforcement
- **Field-level allowlisting** — employees can't elevate permissions
- **Safe deletion** — employees with leave history can't be deleted
- **IDOR protection** with 404 vs 403 response strategy

### 📋 Leave Management
- Apply, approve, reject, and withdraw leave requests
- **Smart balance tracking** — deduction only on approval
- **Overlap detection** — no double-booking
- **Concurrency-safe** with `SELECT FOR UPDATE` row locks
- **Immutable approvals** — audit trail preservation

### ⏱️ Attendance (Phase 2)
- **Punch in / punch out** with a live session timer
- **Server-side timestamps only** — the client never sends a time, so punches can't be backdated
- **Late and half-day detection** from configurable office hours and time zone
- **One record per employee per day**, enforced by a unique DB constraint plus a row lock
- Punch-in **blocked on approved leave days**; weekends and holidays are flagged
- **HR Team Attendance board** — who's in, late, on leave or not checked in, a 14-day trend and the punch-in IP
- **Personal monthly stats** — attendance rate, average day, late count

### 🛡️ Audit Log (Phase 2)
- Append-only log of sign-ins, failed sign-ins, lockouts, approvals, employee changes and punches
- HR-only, read-only view; no edit or delete endpoint exists

### 📊 Dashboard & Analytics
- **Role-aware dashboards** — HR sees org-wide stats
- **Real analytics endpoints** — monthly trend, leave mix and department headcount computed on the server
- **Interactive 3D column chart** (react-three-fiber) for monthly leave volume
- **Global search** with role-based filtering

### 🔔 Notifications
- In-app notifications with polling (20s interval)
- Real-time notifications via WebSocket (coming soon)
- Email notifications for invites and approvals

### 🎨 Modern UI/UX
- **3D interface** — WebGL hero scene, attendance orb and 3D charts (lazy-loaded, paused when off-screen, static fallback without WebGL)
- **Glassmorphism + 3D tilt cards**, animated page transitions (framer-motion)
- Respects **prefers-reduced-motion**
- **Dark/Light theme** support
- **Responsive design** for all devices
- **Skeleton loading** states
- **Error boundaries** for graceful failures
- **TypeScript** for type safety

---

## 🛠️ Tech Stack

### Frontend
| Technology | Version | Purpose |
|------------|---------|---------|
| React | 18.x | UI Framework |
| TypeScript | 5.x | Type Safety |
| Vite | 5.x | Build Tool |
| Tailwind CSS | 3.x | Styling |
| React Hook Form | 7.x | Form Handling |
| Zod | 3.x | Validation |
| Axios | 1.x | HTTP Client |
| Recharts | 2.x | Charts |

### Backend
| Technology | Version | Purpose |
|------------|---------|---------|
| FastAPI | 0.115.x | API Framework |
| SQLAlchemy | 2.0.x | ORM |
| Pydantic | 2.9.x | Data Validation |
| Python-Jose | 3.3.x | JWT Handling |
| Passlib | 1.7.x | Password Hashing |
| SlowAPI | 0.1.x | Rate Limiting |
| Alembic | 1.13.x | Migrations |

### Infrastructure
| Technology | Purpose |
|------------|---------|
| Docker | Containerization |
| Docker Compose | Orchestration |
| Nginx | Reverse Proxy |
| MySQL 8.0 | Database |

---

## 🏗️ Architecture

```
Browser ───────► ┌───────────────────────────────────────┐
                  │   Nginx (Port 80/443)                  │
                  │   - Serves React static files          │
                  │   - Proxies /api/* to backend           │
                  │   - SSL/TLS termination                │
                  └───────────────────┬─────────────────────┘
                                       │
                  ┌────────────────────▼─────────────────────┐
                  │   FastAPI Backend (Port 8000)              │
                  │   - Route handlers (app/api/v1/*)           │
                  │   - Rate Limiting                          │
                  │   - JWT Auth                               │
                  └───────────────────┬─────────────────────┘
                                       │
                  ┌────────────────────▼─────────────────────┐
                  │   MySQL 8.0 (Port 3306)                     │
                  │   - Leave requests                          │
                  │   - Employee data                           │
                  │   - Audit logs                              │
                  └────────────────────────────────────────────┘
```

**Key Architectural Decisions:**
- ✅ **Versioned Codebase Layout** — routes organized under `app/api/v1/` for future API versioning (not yet reflected in the URL path itself)
- ✅ **Global Exception Handling** — Consistent error responses
- ✅ **Dependency Injection** — Decoupled, testable code (FastAPI `Depends`)
- ✅ **Alembic Migrations** — Schema changes tracked and versioned

---

## 📁 Project Structure

```
Employee-leave-Management-System/
├── backend/
│   ├── app/
│   │   ├── api/
│   │   │   ├── v1/                # API version 1 routes
│   │   │   └── middleware/        # Custom middleware
│   │   ├── core/
│   │   │   ├── config.py          # App configuration
│   │   │   ├── exceptions.py      # Global exception handlers
│   │   │   └── security.py        # Auth, JWT, password
│   │   ├── models/                # SQLAlchemy models
│   │   ├── schemas/                # Pydantic schemas
│   │   ├── tasks/                  # Background tasks
│   │   └── main.py                # FastAPI app entry
│   ├── alembic/                   # Database migrations
│   ├── tests/                     # Unit & integration tests (scaffolded, not yet written)
│   ├── requirements.txt
│   ├── entrypoint.sh              # Runs `alembic upgrade head` then starts uvicorn
│   ├── Dockerfile
│   └── .env.example
├── frontend/
│   ├── src/
│   │   ├── components/            # Reusable UI components
│   │   ├── context/                # AuthContext (auth state)
│   │   ├── layouts/                # Page layout wrappers
│   │   ├── pages/                 # Route pages
│   │   ├── routes/                 # Route guards (ProtectedRoute, etc.)
│   │   ├── services/              # API client
│   │   ├── styles/                 # Global styles
│   │   └── utils/                 # Utilities & helpers
│   ├── tests/                     # Frontend tests
│   ├── package.json
│   └── Dockerfile
├── nginx/
│   ├── nginx.conf
│   └── Dockerfile
├── scripts/
│   ├── healthcheck.sh
│   └── backup.sh
├── docker-compose.yml
└── README.md
```

---

## 🚀 Quick Start

### Prerequisites
- **Docker** & **Docker Compose** (recommended)
- OR Python 3.12+, Node.js 20+ (local development)

### Option A: Docker (Production-Ready) ⭐

```bash
# 1. Clone the repository
git clone https://github.com/inayat-engineer/Employee-leave-Management-System.git
cd Employee-leave-Management-System

# 2. Create environment file
cat > .env << 'EOF'
MYSQL_ROOT_PASSWORD=change_this_root_password
MYSQL_DATABASE=leave_db
MYSQL_USER=leave_user
MYSQL_PASSWORD=change_this_db_password
JWT_SECRET=change_this_secret_64_chars_minimum
SMTP_USERNAME=your_email@gmail.com
SMTP_PASSWORD=your_app_password_here
SMTP_FROM_EMAIL=your_email@gmail.com
BOOTSTRAP_SUPERUSER_EMAIL=admin@company.com
BOOTSTRAP_SUPERUSER_PASSWORD=Admin@123
BOOTSTRAP_SUPERUSER_FULL_NAME=System Administrator
DEBUG=False
ENABLE_DOCS=False
EOF

# 3. Build and start services
docker compose up -d --build

# 4. Wait for initialization (15 seconds)
sleep 15

# 5. Run health check
./scripts/healthcheck.sh

# 6. Access the application
# Frontend: http://localhost
# Backend:  http://localhost:8000
# API Docs: http://localhost:8000/docs
```

### Option B: Local Development

**Backend:**

```bash
cd backend
python3.12 -m venv venv
source venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
# Edit .env with your values
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

**Frontend (new terminal):**

```bash
cd frontend
npm install
npm run dev
```

---

## 🔑 Default Login

After first startup, use these credentials:

- **Email:** `admin@company.com`
- **Password:** `Admin@123`

> ⚠️ **IMPORTANT:** Change these credentials immediately after first login!

---

## 📊 Monitoring & Health

### Health Check

```bash
# Run health check
./scripts/healthcheck.sh

# Check all service status
docker compose ps

# View logs
docker compose logs -f
```

---

## 🎬 Demo data (local only)

```bash
cd backend
# Empty, throwaway database only: the script refuses to run otherwise.
DEMO_SEED=1 python -m scripts.seed_demo
```

---

## ☁️ Public demo on Vercel

The public demo runs the same code on Vercel with Neon Postgres. `vercel.json`
uses Vercel Services (Beta): `frontend/` serves the Vite build, and `/api/*`
goes to the FastAPI app through `backend/vercel_app.py`.

The demo deployment sets `DEMO_MODE=True`, which:

- turns off actions that would let one visitor lock others out of the shared
  sample accounts (password/email changes, editing, deleting or inviting
  employees, "sign out everywhere") and every flow that sends email;
- adds `GET /api/demo/reset`, which Vercel Cron calls nightly (00:00 UTC) with
  `CRON_SECRET` to wipe and reseed the sample data.

The login page shows one-click demo accounts when built with `VITE_DEMO_MODE=true`.

Schema changes are not applied on deploy. After adding a migration, run
`alembic upgrade head` against the Neon `DATABASE_URL_UNPOOLED`.

Never enable `DEMO_MODE` on a real deployment.

---

## 🧪 Testing

```bash
# Backend tests
cd backend
source venv/bin/activate
pytest tests/ -v --cov=app

# Frontend tests
cd frontend
npm run test
```

---

## 🔒 Security Features

| Security Control | Implementation |
|---|---|
| Authentication | JWT in HttpOnly cookies |
| Authorization | Role-based (HR/Employee) |
| Rate Limiting | 5/min login, 10/hr invites, 10/min punches; nginx edge limit on `/api/auth/` |
| Brute-force lockout | Account locked 15 min after 5 failed logins |
| User enumeration | Constant-cost login (dummy bcrypt on unknown emails) |
| Password policy | 8–72 bytes, letter + number (bcrypt truncation guarded) |
| Proxy trust | `X-Forwarded-For` honoured only from trusted proxies |
| SQL Injection | Parameterized queries |
| XSS Protection | HttpOnly cookies, CSP |
| CSRF Protection | SameSite=Lax cookies + Origin/Referer check on every state-changing request |
| Password Hashing | bcrypt |
| Input Validation | Server-side with Pydantic |
| Audit Trail | Append-only audit log (logins, lockouts, approvals, employee changes, punches) |
| Session Invalidation | Token version bumped on password reset/change, deactivation and "sign out everywhere" |
| Network isolation | Backend port not published; only nginx is reachable |
| Response headers | nosniff, frame DENY, `Cache-Control: no-store` on API responses |

---

## 📈 API Documentation

When `ENABLE_DOCS=True` (in `.env`), access:

- **Swagger UI:** http://localhost:8000/docs
- **ReDoc:** http://localhost:8000/redoc
- **OpenAPI Schema:** http://localhost:8000/openapi.json

### Key Endpoints

> Note: the `v1` in `app/api/v1/` is just the folder name — routes are **not**
> actually prefixed with `/v1`. The public path (through nginx) is `/api/<router>/...`.

```http
POST   /api/auth/login              # Login
POST   /api/auth/logout             # Logout
POST   /api/auth/forgot-password    # Forgot password
POST   /api/auth/reset-password     # Reset password
POST   /api/auth/accept-invite      # Accept invite

GET    /api/employees               # List employees (HR)
GET    /api/employees/me            # My profile
GET    /api/employees/{id}          # Get employee (HR)

GET    /api/leaves                  # List leaves
POST   /api/leaves                  # Apply for leave
POST   /api/leaves/{id}/approve     # Approve leave (HR)
POST   /api/leaves/{id}/reject      # Reject leave (HR)

GET    /api/dashboard                # Org dashboard stats (HR)
GET    /api/dashboard/me             # Personal dashboard stats
GET    /api/notifications           # My notifications

POST   /api/auth/logout-all         # Revoke every session for this account

GET    /api/attendance/today        # Today's status + server time
POST   /api/attendance/punch-in     # Punch in (server time)
POST   /api/attendance/punch-out    # Punch out
GET    /api/attendance/me           # My records (date range)
GET    /api/attendance/me/stats     # My month stats
GET    /api/attendance/             # All records (HR, filter by date/status)
GET    /api/attendance/summary      # Today's headcount + 14-day trend (HR)

GET    /api/audit-logs/             # Audit trail (HR, read-only)
```

---

## 🐳 Docker Commands

```bash
# Start all services
docker compose up -d

# Rebuild and start
docker compose up -d --build

# Stop services
docker compose down

# Stop and remove volumes (reset database)
docker compose down -v

# View logs
docker compose logs -f

# Check service status
docker compose ps

# Execute command in container
docker compose exec backend bash
```

---

## 🛠️ Development Commands

### Backend

```bash
# Activate virtual environment
source venv/bin/activate

# Run migrations
alembic upgrade head

# Create new migration
alembic revision --autogenerate -m "Description"

# Run development server
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000

# Run tests
pytest tests/ -v --cov=app

# Code formatting
black app/
ruff check .
```

### Frontend

```bash
# Install dependencies
npm install

# Development server
npm run dev

# Build for production
npm run build

# Preview production build
npm run preview

# Run linter
npm run lint

# Run type check
npm run type-check
```

---

## 🌟 Roadmap

- [x] Docker containerization
- [x] Database migrations (Alembic)
- [x] API versioning
- [x] Online attendance tracking (punch in / punch out)
- [x] Audit log
- [x] Backend integration test suite (`pytest backend/tests`)
- [ ] CI/CD pipeline
- [ ] HTTPS/SSL support
- [ ] WebSocket real-time notifications
- [ ] File upload for profile pictures
- [ ] Email digest notifications
- [ ] Multi-tenancy support
- [ ] Mobile app (React Native)

---

## 📝 Known Limitations

- **HTTPS** — Requires Let's Encrypt setup (instructions available separately)
- **Email** — Needs SMTP configuration for production
- **WebSockets** — Currently using polling (WebSocket support coming)
- **File Upload** — No file upload for profile pictures yet

---

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'Add amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

---

## 📄 License

This project is open source and available under the [MIT License](LICENSE).

---

## 🙏 Acknowledgments

- Built as a 3-week internship portfolio project
- Special thanks to the security audit team
- Inspired by real-world enterprise leave management systems

---

## 📧 Contact

**Inayat Ali**

- GitHub: [@inayat-engineer](https://github.com/inayat-engineer)
- Project Link: [Employee-leave-Management-System](https://github.com/inayat-engineer/Employee-leave-Management-System)

---

⭐ **If you found this project useful, please give it a star!**

[![Stars](https://img.shields.io/github/stars/inayat-engineer/Employee-leave-Management-System?style=social)](https://github.com/inayat-engineer/Employee-leave-Management-System)
[![Forks](https://img.shields.io/github/forks/inayat-engineer/Employee-leave-Management-System?style=social)](https://github.com/inayat-engineer/Employee-leave-Management-System)