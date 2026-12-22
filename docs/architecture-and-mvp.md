# Buynify — Step 4 & 5: Architecture, Host Portability & MVP Milestones

> **Goal:** Keep the codebase clean, portable across any hosting provider, and structured into shippable milestones.

---

## 1. Architecture & Host Portability Blueprint

### A. Core Stack
- **Framework:** Next.js (App Router, TypeScript) + Tailwind CSS
- **Database & ORM:** PostgreSQL + Prisma ORM
- **Authentication:** Auth.js (NextAuth) with **Email + Password (Credentials)** initially + PostgreSQL sessions/users (`User` table in Prisma, with `Account` table kept ready so **Google Sign-In** can be enabled later).

### B. Portability Rules (Move Hosts Anytime)
1. **Standard PostgreSQL Only:** Avoid cloud-specific DB extensions or proprietary triggers. Moving from e.g. Neon/Supabase to Railway, Render, or a self-hosted VPS only requires updating `DATABASE_URL` and running `npx prisma migrate deploy`.
2. **Docker / Standalone Ready:** Configure `output: "standalone"` in `next.config` and include a `Dockerfile` so the app runs identically on Vercel, Railway, Coolify, Fly.io, or any Linux VPS.
3. **Media Storage Abstraction (`src/lib/media/`):**
   - Start with **Cloudinary** (great automatic image/video optimization and transformations).
   - Store `{ url, publicId, provider }` in `ProductMedia` and keep upload/delete calls behind a thin `mediaProvider` interface so adding **Cloudflare R2** or **MinIO/S3** later requires zero schema or UI changes.
4. **Phase-2 bKash Readiness:**
   - Keep `Order.paymentStatus`, `Order.paymentMethod`, and `PaymentTransaction` in the schema from Day 1.
   - When ready for bKash, plug in a `bkash` handler in `src/lib/payments/` without rewriting orders or inventory logic.

---

## 2. Suggested Project Structure

```text
buynify_dev/
├── docs/                        # Product, Data, Admin & Architecture docs
├── prisma/
│   └── schema.prisma            # PostgreSQL schema & migrations
├── src/
│   ├── app/
│   │   ├── (store)/             # Public storefront routes (Home, Products, Compare, Cart, Track)
│   │   ├── admin/               # Protected Admin Dashboard routes
│   │   └── api/                 # Route handlers (auth, media upload, orders, reviews, Q&A)
│   ├── components/
│   │   ├── store/               # Storefront UI (Hero, ProductCard, CompareTray, PDP panels)
│   │   ├── admin/               # Admin UI (Order queue, Costing calculator, Spec editor)
│   │   └── ui/                  # Shared minimal UI primitives
│   └── lib/
│       ├── auth.ts              # Auth.js config + Google Sign-In + Admin guard
│       ├── db.ts                # Prisma client singleton
│       ├── media/               # Cloudinary (initial) / R2-compatible interface
│       └── payments/            # Phase 1 COD/Manual, Phase 2 bKash
└── Dockerfile                   # Portable container build
```

---

## 3. MVP Build Milestones (Recommended Order)

### Milestone 1: Foundation, Auth, Cloudinary & Seed
- Initialize Next.js (TypeScript + Tailwind CSS) + Prisma + PostgreSQL.
- Implement core `prisma/schema.prisma` (including Users, Categories + Spec Templates, Brands, Products + Variants, `InventoryUnit` IMEI/Serials, Purchases, Orders, Returns, Warranty, Expenses, Reviews, Q&A, Campaign Banners) and run the initial migration.
- Configure **Email + Password** login/signup (Auth.js) + `/admin` role protection.
- Configure **Cloudinary** setup (`CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`) behind the `src/lib/media/` abstraction.
- Create `prisma/seed.ts` with:
  - **1 Admin account** + **5 sample Customer user profiles** (hashed passwords).
  - Relevant Categories, Spec Templates, and Brands (including **Anker**, **Ugreen**, and phone/audio/watch brands).
  - **15 tech products** across 5 categories:
    - **5 Mobile Phones** (with variants, `requiresSerial: true`, sample `InventoryUnit` IMEI/serials, and warranty months)
    - **2 Speakers**
    - **2 TWS Earbuds** (any brand)
    - **3 Smart Watches**
    - **3 Charger + Cable Combos** (from **Anker** / **Ugreen**)

### Milestone 2: Admin Catalog, Purchases & Media
- Admin CRUD for **Categories + Spec Templates**, **Brands**, and **Campaign Banners**.
- Admin Product & Variant manager with **RMB → BDT Landed Cost Calculator** and `requiresSerial` / `warrantyMonths` settings.
- **Purchases (`/admin/purchases`):** Track China/supplier purchases, receive stock, and register **IMEI / Serial Numbers**.
- **Cloudinary** upload integration for product images and videos.

### Milestone 3: Public Storefront & Compare
- **Homepage:** Hero campaign banner, Browse by Category, Curated strips (In-Stock, Pre-Book, Discounted).
- **Catalog (`/products`):** Search, Category/Brand/Availability/Price filters (shows In-Stock, Pre-Book, and Out-of-Stock).
- **Product Detail Page:** Gallery/Video, Brand, SKU, Stock Status, Regular/Sale Price, Key Features, Spec Table, Related Products.
- **Compare Products (`/compare`):** Same-category guardrail, floating tray, shareable URL, Highlight Differences toggle.

### Milestone 4: Orders (Online + Offline), Returns, Warranty, P&L & Community
- **Cart & Guest Checkout** (Mixed In-Stock + Pre-Book supported, no payment gateway) + Public Order Tracker (`Order ID + Phone`).
- **Admin Orders & Offline Ordering:** Create Facebook/WhatsApp/Walk-in orders, Phone History badge, atomic stock deduction on `CONFIRMED`, assign **IMEI/Serial** on dispatch, Pre-Book pipeline.
- **Returns, Warranty & P&L:** Return processing (restock vs. write-off), IMEI/Order warranty lookup & claims, Business Expenses, and full **Profit & Loss Dashboard**.
- **Community:** Authenticated Q&A (Admin answers) + Verified-Purchase Reviews (`DELIVERED` order check) + Out-of-Stock `"Notify Me"`.

### Milestone 5: Polish, Code Audit & Launch
- **Full Codebase Optimization & Security Audit:**
  - Verify `tsc --noEmit`, `npm run lint`, `npm run build`, and `prisma validate`.
  - Audit Prisma queries (no N+1 loops, `Promise.all` for parallel fetches, strict `select` so admin-only costing fields never leak to public pages/APIs, `db.$transaction` for stock/IMEI/purchase/return mutations, `@@index` coverage).
  - Audit security (server-side `ADMIN` role checks on every admin page/API/action, `zod` input validation, server-side price/total calculation on checkout, strict `DELIVERED` order check on reviews).
- **SEO & Performance:** Dynamic metadata & OpenGraph tags for WhatsApp/Messenger link previews, `next/image` / Cloudinary optimization, mobile-first UI pass.
- **Host Portability & Deploy:** `output: "standalone"` + `Dockerfile` + deployment checklist.
