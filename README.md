# Finance Dashboard

Shared finance records for a team, where each role sees and changes only what it should.

**[Try the demo](https://finance-dashboard-indol-mu.vercel.app/demo)** (sample data, no account needed) or [sign in](https://finance-dashboard-indol-mu.vercel.app) with Google or email.

[![Dashboard with totals, a monthly income and expenses chart, and category breakdowns](docs/dashboard.png)](https://finance-dashboard-indol-mu.vercel.app/demo)

In the demo you can switch between the three roles to see what each one can do. New accounts start as viewers.

| Role | Read records and charts | Add and edit | Delete | Manage users |
|---|:-:|:-:|:-:|:-:|
| Viewer | ✓ | | | |
| Analyst | ✓ | ✓ | | |
| Admin | ✓ | ✓ | ✓ | ✓ |

## How it works

```text
Next.js (Vercel)  ->  Firebase Auth  ->  FastAPI (Hugging Face Spaces)  ->  PostgreSQL (Neon)
```

1. Firebase signs the user in and issues an ID token.
2. FastAPI verifies the token against Firebase's public keys.
3. The user's role and status come from PostgreSQL, so a change applies on the next request.
4. `require_roles()` on each route decides whether the request goes through.

Some choices worth knowing:

- **Roles live in the database, not the token.** An email address alone never grants a role. The first admin comes from `ADMIN_ROLE_EMAILS`, and only once Firebase has verified the address.
- **Deletes are soft.** Records are flagged and hidden, so history can be recovered.
- **Amounts are `NUMERIC`,** never floats, so totals are exact.
- **Totals and trends are computed in SQL,** close to the data.
- **The demo is not a separate app.** It answers the same requests from sample data in your browser tab, so every screen runs unchanged.

## Run it locally

You need Python 3.11+, Node.js 20+, PostgreSQL and a Firebase project with Google sign-in enabled.

```bash
git clone https://github.com/nisschay/finance-dashboard.git
cd finance-dashboard

# API, on http://localhost:8000
cd backend
python -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env            # then fill in your values
psql "$DATABASE_URL" -f schema.sql
uvicorn main:app --reload --port 8000

# Web app, on http://localhost:3000 (in a second terminal)
cd frontend
npm install
cp .env.example .env.local      # then fill in your values
npm run dev
```

Both `.env.example` files explain every setting.

## Tests

The API tests run against a real PostgreSQL database. Point them at an empty one, because they drop and recreate the tables.

```bash
cd backend
pip install -r requirements-dev.txt
export TEST_DATABASE_URL="postgresql://user:pass@localhost/finance_test"
pytest -q
```

The browser tests run the demo on desktop and phone sizes, and need only Chrome installed.

```bash
cd frontend
npm run build
npm test
```

## API

Every endpoint except `/health` needs `Authorization: Bearer <firebase_id_token>`.

### User Management

| Method | Endpoint | Roles Allowed | Description | Request Body (if any) |
|---|---|---|---|---|
| POST | /users/sync | viewer, analyst, admin | Creates local user on first login or refreshes the existing one | { "firebase_uid": "...", "email": "...", "name": "..." } |
| GET | /users/me | viewer, analyst, admin | Returns authenticated user profile | None |
| GET | /users | admin | Lists all users | None |
| PATCH | /users/{id}/role | admin | Updates another user's role | { "role": "viewer, analyst or admin" } |
| PATCH | /users/{id}/status | admin | Updates another user's account status | { "status": "active or inactive" } |

### Financial Records

| Method | Endpoint | Roles Allowed | Description | Request Body (if any) |
|---|---|---|---|---|
| POST | /records | analyst, admin | Creates a financial record | { "amount": 120.50, "type": "income or expense", "category": "...", "date": "YYYY-MM-DD", "notes": "..." } |
| GET | /records | viewer, analyst, admin | Lists records with optional filters and pagination. `X-Total-Count` holds the number of matches | Query: type, category, from_date, to_date, page, limit |
| GET | /records/{id} | viewer, analyst, admin | Returns one active record by id | None |
| PATCH | /records/{id} | analyst, admin | Partially updates a record | Any subset of amount, type, category, date, notes |
| DELETE | /records/{id} | admin | Soft-deletes a record by setting is_deleted=true | None |

### Dashboard

| Method | Endpoint | Roles Allowed | Description | Request Body (if any) |
|---|---|---|---|---|
| GET | /dashboard/summary | viewer, analyst, admin | Returns totals for income, expenses, net balance, and active record count | None |
| GET | /dashboard/by-category | viewer, analyst, admin | Returns grouped totals by category | None |
| GET | /dashboard/trends | viewer, analyst, admin | Returns monthly trend data (income, expenses, net) | Query: months (default 6) |
| GET | /dashboard/recent | viewer, analyst, admin | Returns most recent active records | Query: limit (default 10) |

## Known limits

- The API sleeps when idle on its free host, so the first request can be slow.
- There is no rate limiting or migration tool yet.
