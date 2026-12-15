# EduFlow — Education Management System

React/Vite admin dashboard and an Express REST API backed by PostgreSQL and Prisma 6.19.3. Teacher and student profiles are stored in separate Prisma models and have separate API endpoints.

## Run locally (Windows PowerShell)

1. Make sure PostgreSQL is running and `beckand/.env` contains a valid `DATABASE_URL` and a private `JWT_SECRET` (at least 32 characters). Do not commit `.env`; use `beckand/.env.example` as a reference.
2. Apply database migrations and generate Prisma Client:

   ```powershell
   Set-Location "C:\Users\user\Desktop\nima dur\beckand"
   npm install
   npm run db:generate
   npm run db:migrate
   ```

3. In a separate terminal, start the API:

   ```powershell
   Set-Location "C:\Users\user\Desktop\nima dur\beckand"
   npm run dev
   ```

4. In another terminal, configure the frontend API URL and start Vite:

   ```powershell
   Set-Location "C:\Users\user\Desktop\nima dur\frontend"
   Copy-Item .env.example .env
   npm install
   npm run dev
   ```

5. Open the Vite URL (normally `http://localhost:5173`). On an empty database, create the first administrator from the setup screen; otherwise sign in with an existing admin/staff account.

## Checks

```powershell
# backend
Set-Location "C:\Users\user\Desktop\nima dur\beckand"
npm test
npm run db:generate

# frontend
Set-Location "C:\Users\user\Desktop\nima dur\frontend"
npm run lint
npm run build
```

The API is available under `/api`: `/auth`, `/dashboard`, `/analytics`, `/teachers`, `/students`, `/parents`, `/courses`, `/groups`, `/enrollments`, `/lessons`, `/attendance` (also `/attendances`), and `/payments`. Authenticated requests use an HTTP-only JWT cookie. No demo records are seeded.
The versioned API is also available at `/api/v1`. It includes five roles (`ADMIN`, `TEACHER`, `STUDENT`, `PARENT`, `MANAGER`) and `/tests/:id/start`, `/tests/:id/submit`, `/reports/:type/export/:format`, refresh-token logout, manager profiles, grades, homework, notifications and Telegram chat binding under `/auth/telegram`.
