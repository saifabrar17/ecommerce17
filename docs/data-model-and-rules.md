# Buynify — Step 2: Core Data Model & Business Rules (Prisma / PostgreSQL)

> **Goal:** Define the core entities, relationships, and business rules before writing schema or UI code. Designed for **PostgreSQL + Prisma** with full host portability and **Phase 2 bKash** readiness.

---

## 1. Entity Overview

### A. Catalog & Specification Structure
1. **`Category`**
   - Hierarchical (`parentId` optional) for e.g. `Phones`, `Gadgets`, `Beauty`, `Services`.
   - Has `slug`, `name`, `imageUrl`, `isActive`.
2. **`CategorySpecTemplate`** *(Powers PDP Spec Table + Compare Matrix)*
   - Belongs to `Category`.
   - Defines reusable spec groups and keys: e.g., `group: "Display"`, `keyName: "Screen Size"`, `sortOrder`.
   - *Rule:* Ensures all products in a category share consistent spec keys so `/compare` aligns cleanly.
3. **`Brand`**
   - `name`, `slug`, `logoUrl` (clickable on PDP and filterable in Catalog).
4. **`Product`**
   - Core fields: `id`, `name`, `slug`, `productCode` (unique SKU shown on PDP), `brandId`, `categoryId`.
   - Pricing (in BDT, stored as integer/paisa or `Int` BDT): `regularPrice`, `salePrice` (nullable; current effective price = `salePrice ?? regularPrice`).
   - Content: `keyFeatures` (ordered list of 4–6 bullet strings), `description` (rich text/markdown for Detailed Info panel), `warrantyInfo`, `authenticityNote`.
   - Availability:
     - `fulfillmentMode`: `IN_STOCK` | `PRE_BOOK` | `OUT_OF_STOCK`
     - `preBookEtaText`: e.g., `"12–18 Days (Air Cargo)"` (used when `PRE_BOOK`)
   - Flags: `isPublished`, `isFeatured`.
5. **`ProductVariant`** *(Optional per product, or 1 default variant)*
   - Handles **Color, Storage/RAM, Shade, Size, Region (CN/Global)**.
   - Fields: `sku`, `label` (e.g., `"Midnight Black / 8GB+256GB"`), `attributes` (JSON), `priceOverride` (optional), `stockQty` (for `IN_STOCK`), `preBookLimit` (optional quota).
   - **Admin Costing Fields (Hidden from Public):** `requiresSerial` (boolean — `true` for phones/eligible gadgets, `false` for bulk accessories/beauty), `warrantyMonths` (default warranty duration), `costRmb`, `exchangeRate`, `shippingCostBdt`, `otherCostBdt` → computes **Landed Cost (BDT)** and **Margin**.
6. **`InventoryUnit` (Unit-Level IMEI / Serial & Warranty Tracking)**
   - Belongs to `ProductVariant` and optionally `PurchaseItem`.
   - Fields: `imeiOrSerial` (unique string, e.g., IMEI or device serial), `status` (`IN_STOCK` | `SOLD` | `RETURNED` | `DEFECTIVE`), `orderItemId` (nullable), `warrantyStartsAt`, `warrantyEndsAt`.
   - *Rule:* A `ProductVariant` (e.g., Black 128GB) can have `N` units in stock, each with its own unique `imeiOrSerial`. When an order is confirmed/packed, admin assigns the specific `InventoryUnit`(s) to the `OrderItem`.
7. **`ProductSpecValue`**
   - Links `Product` + `CategorySpecTemplate` + `value` (e.g., `"6.7 inch AMOLED"`).
7. **`ProductMedia`**
   - `productId`, `type` (`IMAGE` | `VIDEO`), `url`, `provider` (`CLOUDINARY` | `R2` | `S3`), `publicId` (for delete/replace), `isPrimary`, `sortOrder`.

---

### B. Engagement, Trust & Retention
1. **`User`**
   - `id`, `name`, `email` (unique), `passwordHash`, `phone` (optional, BD format), `role` (`CUSTOMER` | `ADMIN`).
   - Auth via **Email + Password** initially (with `Account` table ready in Prisma so **Google Sign-In** can be added later with zero migration).
2. **`Review` (Verified Purchase Only)**
   - `productId`, `userId`, `orderId`, `rating` (1–5), `comment`, `isApproved`.
   - **Strict Business Rule:** A user can submit a review **only if** they have an `Order` with `status = DELIVERED` containing that `productId`, and only **1 review per product per order** (or per user).
3. **`ProductQuestion` (Q&A)**
   - `productId`, `userId` (authenticated customer), `question`, `answer` (filled by Admin), `answeredAt`, `isPublished`.
   - **Business Rule:** Questions stay hidden or marked pending until answered/approved by Admin to prevent spam.
4. **`StockAlert` (Notify Me)**
   - `productId`, `variantId`, `phoneOrEmail`, `notifiedAt` — captures demand on `OUT_OF_STOCK` items.

---

### C. Purchases, Orders, Returns, Warranty & Phase-2 Payment Readiness

1. **`PurchaseOrder` & `PurchaseItem` (Procurement / China Import Tracking)**
   - Tracks every inventory purchase made by the business.
   - `PurchaseOrder`: `purchaseNumber`, `supplierName` (e.g., 1688/Taobao/Wholesaler), `purchaseDate`, `exchangeRate`, `shippingCostBdt`, `customsOtherBdt`, `totalCostBdt`, `status` (`ORDERED` | `IN_TRANSIT` | `RECEIVED` | `CANCELLED`), `notes`.
   - `PurchaseItem`: `purchaseOrderId`, `variantId`, `quantity`, `unitCostRmb`, `unitLandedCostBdt`.
   - *Rule:* Marking a `PurchaseOrder` as `RECEIVED` increments `ProductVariant.stockQty` (and allows scanning/entering `InventoryUnit` IMEI/serial numbers for serialized items).

2. **`Order` (Online + Offline Unified Pipeline)**
   - `id`, `orderNumber` (human-readable, e.g., `BNF-2612-0042`), `userId` (nullable for guest/offline checkout).
   - `source`: `WEBSITE` | `FACEBOOK` | `WHATSAPP` | `WALK_IN` (supports manual offline order creation by Admin).
   - Customer snapshot: `customerName`, `customerPhone`, `division`, `district`, `address`, `note`.
   - `orderType`: `IN_STOCK` | `PRE_BOOK` | `MIXED`
   - Financials: `subtotal`, `deliveryFee`, `discountTotal`, `grandTotal`, `paidAmount` (default `0` in Phase 1).
   - `paymentMethod`: `COD_MANUAL` (Phase 1) | `BKASH` (Phase 2)
   - `paymentStatus`: `UNPAID` | `PARTIAL_PAID` | `PAID` | `REFUNDED`
   - `status`:
     - Common: `PENDING_CONFIRMATION` → `CONFIRMED` → `CANCELLED`
     - In-Stock path: `PACKED` → `SHIPPED` → `DELIVERED` / `RETURNED`
     - Pre-Book path: `SOURCING_CHINA` → `IN_TRANSIT` → `ARRIVED_BD` → `PACKED` → `SHIPPED` → `DELIVERED` / `RETURNED`

3. **`OrderItem`**
   - `orderId`, `productId`, `variantId`, `quantity`.
   - **Snapshots at order time:** `productTitle`, `variantLabel`, `sku`, `unitPriceBdt`, `unitLandedCostBdt`, `itemFulfillmentMode` (`IN_STOCK` | `PRE_BOOK`).
   - Linked to assigned `InventoryUnit`(s) for IMEI/serial & warranty tracking.

4. **`OrderReturn` & `OrderReturnItem` (Product Returns)**
   - Tracks full or partial returns from customers.
   - Fields: `orderId`, `reason`, `condition` (`RESELLABLE` | `DEFECTIVE` | `DAMAGED`), `refundAmountBdt`, `restocked` (boolean), `status` (`REQUESTED` | `APPROVED` | `RECEIVED` | `REFUNDED` | `REJECTED`), `adminNote`.
   - *Rule:* If `condition === RESELLABLE` and `restocked === true`, `ProductVariant.stockQty` is incremented and any linked `InventoryUnit` returns to `IN_STOCK` (or `DEFECTIVE` if damaged, writing off its cost in P&L).

5. **`WarrantyClaim`**
   - Linked to `InventoryUnit` (or `OrderItem`), `issueDescription`, `claimStatus` (`OPEN` | `DIAGNOSING` | `SENT_FOR_REPAIR` | `REPLACED` | `RESOLVED` | `REJECTED`), `resolutionNote`, `replacementUnitId` (nullable), `createdAt`, `resolvedAt`.

6. **`BusinessExpense` (For Accurate Profit & Loss)**
   - `title`, `category` (`ADS_MARKETING` | `PACKAGING` | `SHIPPING_LOSS` | `RENT_UTILITIES` | `OTHER`), `amountBdt`, `expenseDate`, `note`.

7. **`PaymentTransaction`** *(Ready for Phase 2 bKash)*
   - `orderId`, `gateway` (`BKASH` | `MANUAL_BKASH`), `trxId`, `amount`, `status` (`INITIATED` | `SUCCESS` | `FAILED`), `rawPayload` (JSON).

---

### D. Homepage & Campaigns
1. **`CampaignBanner`**
   - `title`, `subtitle`, `imageUrl`, `ctaText`, `ctaLink` (e.g., `/products?campaign=winter-deals`), `isActive`, `sortOrder`, `startsAt`, `endsAt`.

---

## 2. Key Business Rules (Locked)

1. **Out-of-Stock Visibility:** Out-of-stock products remain public and searchable, showing an `Out of Stock` badge + `Notify Me` button instead of `Add to Cart`.
2. **Mixed Carts (In-Stock + Pre-Book):** Allowed in a single checkout. Since orders are confirmed over the phone, checkout clearly labels `In-Stock` vs. `Pre-Book` items and lets the admin confirm delivery timing/split with the customer.
3. **Stock Deduction Timing:** `IN_STOCK` `stockQty` is deducted **only when Admin marks the order `CONFIRMED`** (inside a database transaction), preventing fake guest orders from locking real inventory.
4. **Customer Auth:** **Email + Password** initially for Verified Reviews, Q&A, and Order History (Google Sign-In to be added later). Checkout remains guest-friendly (no forced login).
5. **Verified Reviews:** Enforce `Order.status === DELIVERED` + `userId` match in the backend API, not just UI.
6. **IMEI / Serial & Warranty:** Products flagged `requiresSerial = true` must have unique `InventoryUnit` IMEI/serial numbers assigned before marking `SHIPPED`/`DELIVERED`, which automatically activates the warranty period.
