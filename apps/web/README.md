# Epiqora Africa web

## Run locally

1. Copy `.env.example` to `.env.local` and set the Keycloak and API URLs for
   your local environment.
2. In Keycloak, open **Clients → epiqora-web → Settings**. Set the client to
   public, enable Standard Flow (Authorization Code), and use PKCE `S256`.
   Add `http://localhost:3000/` and `http://localhost:3000/*` to **Valid
   redirect URIs**, and `http://localhost:3000` to **Web origins**. Use the
   equivalent `NEXT_PUBLIC_WEB_URL` origin outside local development.
3. Ensure the access token issued to `epiqora-web` includes the `epiqora-api`
   audience, which the API validates.
4. Start the API and frontend:

   ```bash
   npm run start:dev --prefix apps/api
   npm run dev --prefix apps/web
   ```

Open [http://localhost:3000](http://localhost:3000) and sign in through
Keycloak. After sign-in, the web app reads the authenticated user's active
organization-role assignments from `GET /api/v1/organizations/my-dashboard-context`.
Users with one supported assignment go directly to that dashboard; users with
multiple assignments choose from only their assigned organizations and roles.

The dashboard pages are role-specific routes. Their metric values remain
placeholders until each dashboard's data endpoints are integrated.
