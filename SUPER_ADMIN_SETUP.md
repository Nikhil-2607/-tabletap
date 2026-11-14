# Super Admin setup

1. Back up your current `tabletap_mvp` folder.
2. Extract this upgraded ZIP to a NEW folder, then copy your existing `backend/.env` and `frontend/.env` into the matching folders. Do not overwrite the new `.env.example` files.
3. From `backend`, run `npm install` only if dependencies are missing, then `npm run db:init`.
4. Add `SUPER_ADMIN_PASSWORD` and `SUPER_ADMIN_SECRET` to `backend/.env`. Choose private, unique values (secret should be a long random string).
5. Restart backend: `npm run dev`.
6. In another terminal, run frontend `npm run dev`.
7. Open `http://localhost:5173/super-admin`.

The database initializer uses `CREATE TABLE IF NOT EXISTS` and `ALTER TABLE ... ADD COLUMN IF NOT EXISTS`; it preserves existing restaurant/menu/order records and adds status/contact fields. Still keep a backup before running it.

This is an MVP admin tool, not production-ready multi-tenant SaaS. The existing owner endpoints still use the demo-cafe model and shared password. Restaurant-specific owner authentication and authorization must be implemented before real tenants are given access. Never use real payment credentials with this starter.
