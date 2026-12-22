# Buynify — Downloadable PDF Invoice Plan

> **Goal:** Generate a clean, downloadable PDF invoice for every order (Website + Offline orders), accessible from Admin Orders, Customer Dashboard, and verified Order Tracking.

---

## 1. Technical Approach (Host-Portable & Lightweight)

- **Library:** **`pdf-lib`** (pure TypeScript/JS, zero Chromium/Puppeteer dependency, compatible with React 19 / Next.js 16 `standalone` builds and small Docker/VPS instances).
- **Endpoint:** `GET /api/orders/[orderNumber]/invoice`
  - Returns `application/pdf` with `Content-Disposition: attachment; filename="Invoice-<orderNumber>.pdf"` (and optional `?inline=1` for browser preview).

---

## 2. Security & Access Rules

1. **Admin (`User.role === "ADMIN"`):** Can download any order's invoice directly from `/admin/orders` and order detail views.
2. **Logged-In Customer:** Can download invoices for their own orders (`order.userId === session.user.id`) from `/account/orders`.
3. **Guest / Public Tracker (`/track`):** Must supply matching `phone` (e.g., `?phone=01XXXXXXXXX`, normalized) alongside `orderNumber` so invoices containing customer addresses cannot be enumerated by guessing order numbers.

---

## 3. Invoice Layout & Content (Tailored for Phones, Gadgets & Pre-Books)

- **Header:**
  - Store Name (`Buynify`), Website (`https://buynify.saifabrar.me/`), Support Phone/WhatsApp.
  - `INVOICE` title, **Order Number** (`BNF-...`), Order Date, Order Type (`IN_STOCK` / `PRE_BOOK` / `MIXED`), Payment Status (`UNPAID` / `PARTIAL_PAID` / `PAID`).
- **Customer & Shipping Details:**
  - Customer Name, Phone, Division, District, Full Address.
- **Items Table:**
  - Item #, Product Title + Variant Label + SKU
  - Mode (`In-Stock` / `Pre-Book`)
  - **Assigned IMEI / Serial Number(s)** (from linked `InventoryUnit` records, when present) + **Warranty** info (duration / `warrantyEndsAt`)
  - Qty, Unit Price (`BDT`), Line Total (`BDT`)
- **Financial Summary:**
  - Subtotal
  - Discount (if > 0)
  - Delivery Fee
  - **Grand Total (`BDT`)**
  - Paid Amount & **Balance Due (`BDT`)**
- **Footer:**
  - Short warranty & return note + *"Thank you for shopping with Buynify."*
