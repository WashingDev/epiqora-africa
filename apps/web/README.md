# Epiqora Africa web

## Run locally

1. Copy `.env.example` to `.env.local` and configure `NEXT_PUBLIC_API_URL` and
   `NEXT_PUBLIC_WEB_URL` for your local environment.
2. Ensure the backend API (`apps/api/.env`) has PostgreSQL running and
   `CORS_ORIGIN`, `CSRF_ALLOWED_ORIGIN`, and `CSRF_SECRET` configured.
3. Start the API and frontend:

   ```bash
   npm run start:dev --prefix apps/api
   npm run dev --prefix apps/web
   ```

Open [http://localhost:3000](http://localhost:3000) and navigate to `/login` to
sign in with Epiqora's native cookie-based session authentication. After sign-in,
the web app reads the authenticated user's active organization-role assignments
from `GET /api/v1/organizations/my-dashboard-context` using the HTTP-only
`epiqora_session` cookie and attaches `x-csrf-token` on mutating requests.
Users with one accessible organization go directly to `/dashboard/org/[organizationId]`;
users with multiple assignments choose from their active organizations.
