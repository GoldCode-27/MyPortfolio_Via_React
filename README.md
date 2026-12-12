# Workineh Chalachew Portfolio

The repository is organized as two npm workspaces:

- `frontend/` contains the React/Vite portfolio and admin interface.
- `backend/` contains the Express API, MySQL schema, and server-side admin authentication.

The backend follows a layered source layout:

```text
backend/
  schema.sql
  src/
    server.js
    config/       # .env loading, validation, and MySQL pool
    middleware/   # Error and not-found handlers
    routes/       # HTTP API routes
    services/     # MySQL access, chat logic, and admin sessions
  test/
```

Firebase has been removed. Chat messages and visitor profiles are stored in MySQL, and live chat updates are delivered through server-sent events.

## Requirements

- Node.js 20.19+ (or 22.12+)
- MySQL 8+

## Configure MySQL and the backend

1. Create a MySQL database and user (or use an existing local database).
2. Copy `backend/.env.example` to `backend/.env` (PowerShell: `Copy-Item backend\.env.example backend\.env`).
3. Set `MYSQL_HOST`, `MYSQL_PORT`, `MYSQL_DATABASE`, `MYSQL_USER`, and `MYSQL_PASSWORD` in `backend/.env`. `ADMIN_PASSWORD` is optional: without it, the API still starts, but admin sign-in remains unavailable until an admin credential is initialized. If provided on first startup, use a unique password with at least 12 characters and no more than 72 UTF-8 bytes; the backend hashes it with bcrypt before storing it in MySQL. Remove it from the environment after initialization. Keep `.env` private; it is ignored by Git.
4. Apply the schema with your MySQL client:

   ```powershell
   Get-Content backend\schema.sql | mysql -u YOUR_USER -p YOUR_DATABASE
   ```

The API also checks the schema at startup and creates missing tables if the configured MySQL user has the required `CREATE` privileges. Set `APP_ORIGIN` to the public website origin in production. The default is `http://localhost:5173`.

## Contact form email notifications

Contact submissions are stored in the MySQL `contact_submissions` table and are visible in the authenticated admin dashboard under **Website inquiries**. The backend sends notifications through the Resend HTTPS API, so it does not require SMTP access; the default destination is `1.workinehwor@gmail.com` and can be changed with `CONTACT_EMAIL_TO`.

To enable email, create a Resend API key, verify a domain you own with Resend, and set `RESEND_API_KEY`, `CONTACT_EMAIL_FROM` (an address on that verified domain), and optionally `CONTACT_EMAIL_TO` in the backend environment. Keep the API key private and never put it in the frontend. If email is not configured or delivery fails, the inquiry is still saved in MySQL and its delivery status is shown in the admin dashboard.

## Install and run locally

From the repository root:

```sh
npm install
npm run dev:backend
```

In a second terminal:

```sh
npm run dev:frontend
```

You can also run the backend from its own folder:

```powershell
cd backend
npm install
npm run dev
```

For a Render backend Web Service, set **Root Directory** to `backend`, **Build Command** to `npm install`, and **Start Command** to `npm start`. Configure the backend environment variables in Render.

The Vite development server proxies `/api` requests to Express at `http://localhost:4000`. The portfolio is available at `http://localhost:5173`, and the admin console at `/admin-portal`.

For a separately deployed frontend and backend, set `VITE_API_BASE_URL` to the backend origin in `frontend/.env` for local builds and in the Render frontend service's environment settings for deployments. Set the backend's `APP_ORIGIN` to the frontend's exact HTTPS origin so credentialed API and event-stream requests are allowed. `VITE_*` values are public and must not contain secrets.

## Build and production

```sh
npm run build
npm run lint
npm test
npm start
```

Express serves the built frontend from `frontend/dist` and the API from the same origin. Configure the production environment variables and provide a MySQL database before starting the server.

## Chat and admin security

- Visitor chat is public; administrators authenticate using the backend-only `ADMIN_PASSWORD`.
- The initial admin password is bootstrap-only. MySQL stores a bcrypt hash, never the plaintext password. Existing scrypt hashes are upgraded to bcrypt after a successful sign-in.
- Admins can update their password from the dashboard. The current session remains active; other admin sessions are revoked.
- Admin sessions use random, HttpOnly, SameSite cookies and are stored as hashes in MySQL.
- Set `NODE_ENV=production` behind HTTPS so admin cookies are marked Secure.
- The application does not migrate Firebase data; chat history starts empty as requested.
