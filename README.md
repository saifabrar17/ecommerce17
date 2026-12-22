<div align="center">

# Buynify

**China-to-Bangladesh Import E-Commerce & Pre-Book Platform**

[![Development](https://img.shields.io/badge/Live_Preview-buynify.saifabrar.me-10B981?style=for-the-badge)](https://buynify.saifabrar.me/)

</div>

---

## Overview

**Buynify** is a full-stack e-commerce and operations platform built for importing and retailing tech gadgets, smartphones, and beauty products from China to Bangladesh. It supports both **In-Stock** (ready-to-ship) and **Pre-Book** (incoming/on-demand import) workflows, alongside a complete back-office admin system for procurement, unit-level IMEI/serial inventory, online/offline orders, returns, warranty tracking, and Profit & Loss (P&L) reporting.

**Development Preview:** https://buynify.saifabrar.me/

---

## Key Features

### Public Storefront
- **Discovery & Homepage:** Active campaign hero banners, category browsing, curated strips (*In-Stock*, *Pre-Book*, *Discounted*), and trust highlights.
- **Catalog & Search (`/products`):** Filter by category, brand, availability (`In Stock`, `Pre-Book`, `Out of Stock`), and price range.
- **Product Detail Page (`/products/[slug]`):** Image/video gallery, variant selector, SKU, stock/pre-book ETA, regular & sale pricing, key features, specification table, related products, and recently viewed items.
- **Compare Products (`/compare`):** Same-category guardrail, sticky compare tray, shareable comparison URLs, and difference highlighting.
- **Cart, Checkout & Tracking:** Guest-friendly checkout supporting mixed In-Stock + Pre-Book orders (phone confirmation / COD in Phase 1, structured for bKash in Phase 2) and public order tracking by Order ID + Phone.
- **Community & Trust:** Authenticated Q&A (admin-answered), Verified-Purchase Reviews (enforced on `DELIVERED` orders), and Out-of-Stock `"Notify Me"` alerts.

### Admin Dashboard (`/admin`)
- **Profit & Loss (P&L) Overview:** Revenue, Landed COGS, Gross Margin, Return/Damaged write-offs, Business Expenses, Net Profit, and channel split (`Website`, `Facebook`, `WhatsApp`, `Walk-in`).
- **Catalog & China Landed Costing:** Products, variants, reusable category spec templates, brands, campaign banners, Cloudinary media uploads, and an RMB-to-BDT landed cost & margin calculator.
- **Purchases & IMEI/Serial Tracking (`/admin/purchases`):** Track supplier purchase orders, receive batches into stock, and register unique `InventoryUnit` IMEI/serial numbers.
- **Unified Orders & Offline Ordering (`/admin/orders`):** Phone confirmation workflow with customer order history, atomic stock deduction on confirmation, IMEI assignment on dispatch, Pre-Book transit pipeline, and manual offline order creation.
- **Returns, Warranty & Expenses:** Process resellable restocks vs. damaged write-offs, look up and manage warranty claims by IMEI/Order/Phone, and log operating expenses.

---

## Tech Stack

- **Framework:** Next.js 16 (App Router, TypeScript)
- **Styling:** Tailwind CSS v4
- **Database & ORM:** PostgreSQL + Prisma
- **Authentication:** Auth.js (NextAuth v5) — Email & Password (with schema ready for Google Sign-In)
- **Media Storage:** Cloudinary (behind a portable `src/lib/media/` abstraction)
- **Validation:** Zod

---

## Local Development

1. **Install dependencies:**
   ```bash
   npm install
   ```
2. **Configure environment variables:**
   Copy `.env.example` to `.env` and fill in `DATABASE_URL`, `AUTH_SECRET`, and `CLOUDINARY_*` credentials.
3. **Run database migrations & seed:**
   ```bash
   npx prisma migrate deploy
   npx prisma db seed
   ```
4. **Start the dev server:**
   ```bash
   npm run dev
   ```

---

## Documentation

Planning and architecture docs are located in [`docs/`](docs/):
- [`docs/brainstorm-and-study.md`](docs/brainstorm-and-study.md) — Market & business model study
- [`docs/product-plan-public.md`](docs/product-plan-public.md) — Public storefront & compare specs
- [`docs/data-model-and-rules.md`](docs/data-model-and-rules.md) — Prisma entities & business rules
- [`docs/admin-dashboard-plan.md`](docs/admin-dashboard-plan.md) — Admin operations & P&L plan
- [`docs/architecture-and-mvp.md`](docs/architecture-and-mvp.md) — Portability blueprint & build milestones
