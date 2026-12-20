# Buynify — Public Storefront Product Plan (v1)

> **Role:** Product Analyst Breakdown  
> **Stack:** Next.js + Prisma + PostgreSQL (Host-Portable)  
> **Design Goal:** Minimal, informative, high-trust UI that keeps visitors browsing deeper into the catalog.

---

## 1. How We Align Our Planning (Step-by-Step)

1. **Step 1 (Current): Public Storefront Breakdown** — Define every customer-facing module, page layout, and engagement loop.
2. **Step 2: Core Data Model & Business Rules** — Define Prisma entities (Product, Variant, Stock/Pre-Book, Order, Verified Review, Q&A, Media) and edge cases.
3. **Step 3: Admin Dashboard & Operations** — Inventory, China landed-cost & margin tracking, Order/Pre-Book pipeline, Q&A/Review moderation.
4. **Step 4: Portability & Architecture Blueprint** — Hosting-agnostic Next.js + Postgres setup, media storage abstraction, Phase 2 bKash readiness.
5. **Step 5: MVP Milestone Plan** — Slice features into buildable phases.

---

## 2. Public Features Split Into Small Modules

### Module A: Homepage (Entry & Discovery)
- **Hero Section:** Rotating or featured campaign banner (Current Offers, Flash Deals, New China Batch Arrivals) with direct CTA links.
- **Browse by Category:** Clean, minimal category cards (`Phones`, `Gadgets`, `Beauty`, `Services`, `Pre-Book Deals`).
- **Curated Product Strips:**
  - *In-Stock & Ready to Ship*
  - *Open for Pre-Book*
  - *Ongoing Campaign / Discounted*
- **Trust & Identity Strip:** Short value propositions (Authentic Sourcing, Transparent Pre-Book ETA, Nationwide Delivery, Warranty/Support).

### Module B: Catalog / Product Listing Page (PLP)
- **Show All Stock States:** Display `In Stock`, `Pre-Book`, and `Out of Stock` items (with clear badges). Keeping out-of-stock items visible preserves SEO links and lets users click **Notify Me / Request Restock**.
- **Minimalist Filters & Sorting:** Category, Brand, Availability (`In Stock`, `Pre-Book`, `Out of Stock`), Price Range, Sort (`Newest`, `Price: Low to High`, `Price: High to Low`).
- **Product Card Anatomy:** Image, Availability Badge, Brand, Title, Current Price + Strikethrough Regular Price (if discounted), Quick Action (`View` / `Add to Cart`).

### Module C: Product Detail Page (PDP) — Informative & Sticky
1. **Above the Fold (2-Column Layout):**
   - **Left (Media):** High-res image gallery + optional product video, thumbnail strip, zoom on hover/tap.
   - **Right (Purchase & Summary):**
     - Brand name (clickable to filter by brand)
     - Product Title
     - Meta row: **Stock Status** (`In Stock` / `Pre-Book (ETA)` / `Out of Stock`) + **Product Code (SKU)**
     - Pricing: **Current Price** + **Regular/Discounted Price** + Savings badge
     - Variant Selector (e.g., Color, Storage, Shade)
     - **Key Features:** 4–6 concise, scannable bullet points
     - Primary CTA: `Add to Cart` / `Order Now` (In-Stock), `Pre-Book Now` (Pre-Book), or `Notify Me` (Out of Stock)
2. **Below the Fold (Information Panels):**
   - **Specification / Detailed Info Panel:** Structured key-value spec table + rich description + warranty/authenticity/expiry details.
   - **Questions & Answers (Q&A):** Authenticated users can ask product questions; admin replies publicly to build trust and reduce support load.
   - **Verified Reviews:** Authenticated users can review **only products they have purchased and received** (`Delivered` order verification). Displays average rating, rating distribution, and `Verified Purchase` badge.
3. **Stickiness / Retention Loops (Keep Users Browsing):**
   - **Related Products Panel** (same category or complementary items, e.g., phone → case/charger).
   - **Recently Viewed Products** strip.
   - Clickable **Brand** and **Category** breadcrumbs.

### Module D: Lightweight Auth (for Community & Orders)
- **Guest-Friendly Shopping:** Users can browse and place orders/pre-books without forcing an account upfront.
- **Authenticated Features:** Required for **Submitting Reviews** (verified against delivered orders), **Asking Questions**, and viewing **Order History**.

### Module E: Cart, Checkout & Order Tracking (Phase 1: No Online Payment)
- **Checkout:** Minimal fields — Full Name, BD Phone (`01XXXXXXXXX`), Division/District/Address, Order Note. Clear separation/labeling if cart contains In-Stock vs. Pre-Book items.
- **Public Order Tracker:** Look up status by `Order ID + Phone Number`.

### Module F: Compare Products (Stickiness & Spec Discovery)
- **Entry Points:** `Compare` toggle on Product Cards and Product Detail Page.
- **Same-Category Guardrail:** Enforce comparing products within the same category so specification rows align cleanly (prompt user to replace if switching categories).
- **Floating Compare Tray:** Sticky bottom bar showing up to **3–4 items on desktop (2 on mobile)** with `Compare Now` and `Clear`.
- **Shareable `/compare?ids=...` Page:** Sticky product summary row (image, price, stock status, CTA), grouped specification matrix, and a **"Highlight Differences"** toggle.

---

## 3. Tech Stack & Media Storage Portability

- **Core Stack:** **Next.js (App Router) + Prisma + PostgreSQL**
  - *Portability:* Standard PostgreSQL + Prisma migrations (`prisma migrate deploy`) can move cleanly between VPS (Docker/Coolify), Railway, Render, Neon, or Supabase with only a `DATABASE_URL` change.
  - *Auth Portability:* Use in-app auth (e.g., Auth.js / custom session stored in Postgres) rather than vendor-locked auth providers.
- **Media Storage (Images & Videos):**
  - **Cloudinary (Initial Choice):** Great for automatic image/video optimization and transformations; keep `public_id` + `url` in a `ProductMedia` table so it's easy to migrate later.
  - **Alternatives to Consider:**
    1. **Cloudflare R2 (Recommended Alternative):** S3-compatible API, zero egress fees, generous free tier, high portability (same S3 SDK works with AWS S3, Backblaze B2, or self-hosted MinIO).
    2. **UploadThing:** Purpose-built for Next.js, very fast developer setup, handles file validation/callbacks cleanly.
    3. **Backblaze B2 / MinIO (Self-Hosted):** Lowest cost at scale; MinIO lets you host media on your own VPS using standard S3 APIs.
