# Buynify — Step 3: Admin Dashboard & Operations Plan

> **Goal:** Give the business owner full control over China-import purchases, unit-level IMEI/serial inventory, online + offline orders, returns, warranty tracking, and real-time Profit & Loss (P&L).  
> **Access:** Protected `/admin` route restricted to `User.role === "ADMIN"` (via Email + Password login).

---

## 1. Admin Dashboard Modules

### Module 1: Overview & Profit/Loss (P&L) Dashboard (`/admin`)
- **Action Cards (What needs attention right now):**
  - `Pending Confirmation` orders (the daily phone-call queue)
  - `Unanswered Questions` (customer Q&A waiting for reply)
  - `Open Returns` & `Active Warranty Claims`
  - `Low Stock` / `Out of Stock` alerts & `Pre-Books In Transit`
- **Profit & Loss (P&L) Breakdown (Today / 7 Days / 30 Days / Custom Range):**
  - **Gross Sales Revenue** (Online + Offline `DELIVERED` orders)
  - **Less: COGS (Landed Cost of Goods Sold)** from `OrderItem.unitLandedCostBdt`
  - **Gross Profit & Gross Margin %**
  - **Less: Returns / Damaged Write-offs** (refunds + non-resellable unit losses)
  - **Less: Operating Expenses** (Facebook Ads, Packaging, Rent, etc. from `BusinessExpense`)
  - **Net Profit (BDT)** — clear visual flow so admin sees where money is made or lost.
- **Channel Split:** Revenue & order count by source (`Website`, `Facebook`, `WhatsApp`, `Walk-in`).

---

### Module 2: Order, Offline Order & Pre-Book Management (`/admin/orders`)
- **Create Offline Order (`/admin/orders/new`):**
  - Admin can manually create orders coming from **Facebook, WhatsApp, or Walk-in** using the exact same product/variant catalog, stock deduction, IMEI assignment, and tracking number system.
- **Queue Tabs:**
  - `Pending Confirmation` | `In-Stock Active` | `Pre-Book Pipeline` | `Delivered` | `Returned` | `Cancelled` | `All`
  - Filterable by source (`Website`, `Facebook`, `WhatsApp`, `Walk-in`).
- **Phone Confirmation Workflow (Critical for BD):**
  - Order Detail view shows customer phone + **Phone History Badge** (e.g., *"3 previous orders: 2 Delivered, 1 Cancelled"* — helps spot risky COD orders before shipping).
  - Admin can adjust **Delivery Fee**, **Discount**, or **Admin Note** while on the phone with the customer.
  - **Confirm Order Button:** Atomically sets status to `CONFIRMED` and **deducts `stockQty`** for `IN_STOCK` items (blocks confirmation or warns if stock is insufficient).
- **IMEI / Serial Assignment:** Before marking `SHIPPED`/`DELIVERED` on serialized products, admin scans/picks the specific `InventoryUnit` IMEI/serial number(s), linking them to the order and starting warranty coverage.
- **Pre-Book Status Tracking:**
  - Dedicated status steps: `CONFIRMED` → `SOURCING_CHINA` → `IN_TRANSIT` → `ARRIVED_BD` → `PACKED` → `SHIPPED` → `DELIVERED`.
  - Bulk status update (e.g., when a China air-cargo batch lands in Dhaka, mark all orders in that batch as `ARRIVED_BD` at once).
- **Phase 2 Ready:** Manual/bKash payment status toggle (`UNPAID` | `PARTIAL_PAID` | `PAID`) and transaction log view.

---

### Module 3: Inventory, Products & China Costing (`/admin/products`)
- **Product List:** Search by Name/SKU, filter by Category, Brand, Fulfillment Mode (`IN_STOCK` / `PRE_BOOK` / `OUT_OF_STOCK`), and Published state. Quick inline stock & price view.
- **Create / Edit Product Form (Clean Tabbed Layout):**
  1. **Basic Info:** Name, Slug, Product Code (SKU), Category, Brand, Regular Price, Sale Price, Fulfillment Mode, Pre-Book ETA text.
  2. **Content:** Key Features (4–6 bullet items), Detailed Description (rich text), Warranty & Authenticity notes.
  3. **Variants & Landed Costing:**
     - Add variants (Color, Storage, Shade, Region) with per-variant `stockQty` and optional `priceOverride`.
     - **Landed Cost Calculator:** Input `costRmb`, `exchangeRate`, `shippingCostBdt`, `otherCostBdt` → auto-calculates **Total Landed Cost (BDT)** and **Profit Margin %** (visible only to Admin).
  4. **Specifications:** Auto-loads the `CategorySpecTemplate` fields for the chosen category so specs stay uniform for PDP and `/compare`.
  5. **Media:** Upload images & videos (Cloudinary / R2), drag to reorder, set primary image.

---

### Module 4: Taxonomy, Specs & Campaigns
- **Categories & Spec Templates (`/admin/categories`):** Manage categories and define each category's reusable spec groups/keys (powers both PDP specs and Compare).
- **Brands (`/admin/brands`):** Manage brand names and logos.
- **Campaign Banners (`/admin/campaigns`):** Create/schedule homepage Hero banners & promotional strips (Image, Title, CTA Link, Active toggle, Sort order).

---

### Module 5: Purchases, Returns, Warranty & Expenses
- **Purchases / China Import Log (`/admin/purchases`):**
  - Record every supplier purchase (Supplier name, Date, RMB cost, Exchange rate, Shipping/Cargo, Customs).
  - Track status (`ORDERED` → `IN_TRANSIT` → `RECEIVED`). Marking `RECEIVED` automatically updates `ProductVariant.stockQty` and lets admin register `InventoryUnit` IMEI/serial numbers.
- **Product Returns (`/admin/returns`):**
  - Initiate/process full or partial returns for any delivered order.
  - Choose condition (`Resellable` → auto-restock vs. `Defective/Damaged` → write-off in P&L) and record refund amount.
- **Warranty Tracking (`/admin/warranty`):**
  - Search by **IMEI / Serial Number**, **Order Number**, or **Customer Phone** to check warranty validity (`Active` vs. `Expired` + days remaining).
  - Log and track **Warranty Claims** (`Open` → `Sent for Repair` → `Replaced` → `Resolved`).
- **Business Expenses (`/admin/expenses`):**
  - Log ad spend (Facebook Boost), packaging, rent, and shipping losses to keep the P&L dashboard accurate.

---

### Module 6: Customer Engagement & Demand (`/admin/community`)
- **Q&A Inbox:** Filter unanswered questions → type answer → publish to Product Detail Page.
- **Reviews Moderation:** View `Verified Purchase` reviews, hide/unpublish if needed.
- **Restock Demand (`StockAlert`):** Ranked list of `OUT_OF_STOCK` products by number of "Notify Me" requests — tells you directly what to import next from China.
