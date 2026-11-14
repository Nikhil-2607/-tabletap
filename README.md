# TableTap MVP

Beginner-friendly local demo built with React + Vite, Express, and PostgreSQL.

## Requirements
- Node.js LTS
- PostgreSQL Server + pgAdmin
- Git

## 1. Create the database
In pgAdmin, create a database named `tabletap`, owner `postgres`.

## 2. Backend
Open a terminal:
```powershell
cd backend
Copy-Item .env.example .env
```
Edit `backend/.env` and replace `YOUR_PASSWORD` with your PostgreSQL password.
Then:
```powershell
npm install
npm run db:init
npm run seed
npm run dev
```
Backend: http://localhost:5000
Health check: http://localhost:5000/api/health

## 3. Frontend
Open a second terminal from the project root:
```powershell
cd frontend
Copy-Item .env.example .env
npm install
npm run dev
```
Open http://localhost:5173

Owner dashboard: http://localhost:5173/owner
Demo password: `tabletap123`

## Notes
This is a learning/demo starter, not production-ready. It uses a shared demo password and does not include hardened authentication, payment webhook reconciliation, refunds, production tenant isolation, or security review. Do not take real customer payments with this starter. Razorpay fields are optional and intended for test mode only.


## Super Admin dashboard (new)

1. Run the database initializer again (it is designed to be re-run):
   ```powershell
   cd backend
   npm run db:init
   ```
2. Open `backend/.env` and add:
   ```env
   SUPER_ADMIN_PASSWORD=UseAUniqueLongPassword
   SUPER_ADMIN_SECRET=UseALongRandomSecretAtLeast32Characters
   ```
   Use your own values. Do not share them or commit `.env`.
3. Stop and restart the backend (`Ctrl+C`, then `npm run dev`).
4. Open `http://localhost:5173/super-admin`.
5. Sign in using the `SUPER_ADMIN_PASSWORD` value.
6. Add restaurants and set their initial status to Pending or Active. Each new restaurant receives five demo table QR tokens.

Suspending a restaurant blocks its public menu and new order placement. The existing legacy owner dashboard is still only a demo-cafe prototype and is NOT safe for separate real restaurant accounts. Do not onboard real restaurants or take live payments yet. Before production, implement individual owner/staff accounts, enforce restaurant-scoped authorization on every owner API, add rate limiting/audit logs, and review payment/webhook handling.
