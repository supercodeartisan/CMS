# CMS

Simple CMS with user auth and profile management (profiles: name, image, active, charge). Frontend: React + Vite + Tailwind. Backend: Express + MySQL.

## Setup

### Backend (Express + MySQL)

1. **MySQL**: Ensure MySQL is running with user `root` and password `root@root` (or set `Server/.env`).

2. **Create DB and tables** (creates `cmsdb` if missing):
   ```bash
   cd Server
   npm install
   npm run init-db
   ```

3. **Start API**:
   ```bash
   npm run dev
   ```
   API runs at `http://localhost:4000`. Routes: `POST /api/auth/signup`, `POST /api/auth/login`, `GET /api/auth/me`, `POST /api/auth/logout`, `GET/POST/PUT/DELETE /api/profiles`.

### Frontend (React)

1. **Install and run**:
   ```bash
   cd Client
   npm install
   npm run dev
   ```
   App runs at `http://localhost:5174` and proxies `/api` to the backend.

## Flow

- **Sign up**: Email, username, password → creates user and signs in.
- **Sign in**: Username, password.
- **Home (after login)**: User summary (username, profile count, active/inactive counts, credits), profiles table/card view, **New profile** button and dialog. All data is stored in MySQL.

## Env (Server)

Copy `Server/.env.example` to `Server/.env` and set:

- `MYSQL_*`: MySQL connection (default: root / root@root / cmsdb).
- `JWT_SECRET`: Secret for auth tokens.
- `PORT`: Default 4000.
