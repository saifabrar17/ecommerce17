# Buynify — Production Deployment & Migration Guide

Buynify is built for **zero-lock-in host portability**: standard PostgreSQL + Prisma ORM, Next.js `output: "standalone"`, and Cloudinary media storage behind `src/lib/media/`.

---

## 1. Environment Variables

Copy `.env.example` to `.env` (or configure secrets in your hosting provider dashboard):

| Variable | Required | Description |
| :--- | :--- | :--- |
| `DATABASE_URL` | Yes | Standard PostgreSQL connection string (`postgresql://...`) |
| `AUTH_SECRET` | Yes | Auth.js secret (`npx auth secret` or `openssl rand -base64 32`) |
| `AUTH_URL` | Yes | Production app origin (e.g., `https://buynify.com`) |
| `NEXT_PUBLIC_SITE_URL` | Recommended | Canonical URL used for OpenGraph/Twitter `metadataBase` |
| `CLOUDINARY_CLOUD_NAME` | Yes | Cloudinary cloud name for product images & videos |
| `CLOUDINARY_API_KEY` | Yes | Cloudinary API key |
| `CLOUDINARY_API_SECRET` | Yes | Cloudinary API secret |

> Optional Phase 2: `AUTH_GOOGLE_ID` and `AUTH_GOOGLE_SECRET` for Google Sign-In.

---

## 2. Database Setup & Migrations

Because Buynify uses standard PostgreSQL with no proprietary extensions, moving between Neon, Supabase, Railway, Render, or a self-hosted VPS only requires updating `DATABASE_URL`:

```bash
# Apply committed Prisma migrations in production
npx prisma migrate deploy

# Optional: seed initial demo catalog/admin on a fresh database
npx prisma db seed
```

After updating `prisma/schema.prisma` in development, generate a new migration before deploying:

```bash
npx prisma migrate dev --name <describe_change>
```

---

## 3. Docker Deployment (VPS, Coolify, Fly.io, Railway, Render)

The repository includes a multi-stage `Dockerfile` configured for Next.js `output: "standalone"`.

```bash
# Build image
docker build -t buynify:latest .

# Run container (pass production env vars)
docker run -d \
  --name buynify \
  -p 3000:3000 \
  --env-file .env \
  buynify:latest
```

The container listens on `0.0.0.0:3000` and runs as the non-root `nextjs` user.

---

## 4. Pre-Launch Checklist

- [ ] Set a strong `AUTH_SECRET` and production `AUTH_URL` / `NEXT_PUBLIC_SITE_URL`.
- [ ] Run `npx prisma migrate deploy` against the production PostgreSQL database.
- [ ] Change the default seeded admin password immediately after first login (or create a fresh admin account).
- [ ] Verify Cloudinary credentials by uploading a test product image in `/admin/products`.
- [ ] Run local verification before every release:
  - `npx prisma validate`
  - `npx tsc --noEmit`
  - `npm run lint`
  - `npm run build`
