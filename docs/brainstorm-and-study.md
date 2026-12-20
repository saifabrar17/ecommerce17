# Buynify — E-Commerce Brainstorm & Business Study

> **Niche:** China-to-Bangladesh Import & Retail (Gadgets, Phones, Beauty Products, and Sourcing Services)  
> **Primary Goal:** Establish a credible business identity online where customers can browse products/services, place orders or pre-bookings (initially without online payment, adding bKash later), and manage operations through an Admin Dashboard.

---

## 1. Business Model & Market Context (China → Bangladesh)

Operating an import-based e-commerce business in Bangladesh has unique operational realities compared to standard retail:

### A. Two Fulfillment Modes
1. **In-Stock (Ready to Ship in BD)**
   - Products already imported and stored locally.
   - Fast fulfillment (e.g., 24–48h in Dhaka, 2–4 days nationwide via Steadfast/Pathao/RedX).
   - Checkout type: **Order Now** (Cash on Delivery / manual confirmation).
2. **Pre-Book / Pre-Order (Incoming Batch or Import on Demand)**
   - Items currently in transit from China or sourced upon customer demand (air cargo ~10–21 days, sea cargo longer).
   - Checkout type: **Pre-Book** with a clear estimated delivery window and batch/transit status.
3. **Services (Optional / Value-Add)**
   - **Custom Sourcing ("Request a Product from China"):** Customer submits a link/photo/name of a gadget or item; admin quotes price in BDT + ETA.
   - Warranty/after-sales support or device setup.

### B. Category-Specific Considerations
| Category | Key Customer Concerns in BD | Website Features Needed |
| :--- | :--- | :--- |
| **Phones** | Authenticity, Official vs. Unofficial, CN/Global ROM, PTA/BTRC status, Seal status, Warranty | Variant selectors (RAM/Storage/Color/Region), clear warranty badge, IMEI/box condition notes |
| **Gadgets** | Build quality, compatibility, real-life performance, replacement warranty | Spec table, real product photos/video embeds, clear return/replacement policy |
| **Beauty Products** | Counterfeit fear, expiry date, skin suitability, fragile packaging | "100% Authentic" sourcing proof/batch info, expiry/MFG visibility, shade/size variants |

---

## 2. Customer Experience & Core Flows

### A. Storefront (Business Identity)
- **Mobile-First Design:** Most traffic in Bangladesh comes from mobile devices via Facebook, Instagram, TikTok, and WhatsApp links.
- **Trust Signals:** About Us / Sourcing story, transparent Pre-Book vs. In-Stock badges, clear return & warranty policy, direct WhatsApp/phone contact, and customer reviews.
- **Social Sharing Ready:** Proper OpenGraph metadata so product links look clean when shared in Messenger/WhatsApp.

### B. Checkout Without Payment Gateway (Phase 1)
Since online payment will be added later:
- **Simple, Frictionless Checkout:**
  - Full Name
  - Bangladeshi Mobile Number (`01XXXXXXXXX` validation)
  - Delivery Address (Division / District / Area + Street)
  - Order Type: `Order (In-Stock)` or `Pre-Book`
  - Optional Note
- **Post-Order Flow:**
  - Order is created with status `Pending Confirmation`.
  - Customer receives an **Order ID** and can track it on a public **Track Order** page using Order ID + Phone Number.
  - Admin confirms via phone call / WhatsApp before dispatching or locking in a China pre-book.

### C. Future bKash Integration (Phase 2)
- **In-Stock Orders:** Pay full amount via bKash or choose COD.
- **Pre-Book Orders:** Option to require a **partial booking advance** (e.g., 20%–30% via bKash) to reduce fake pre-bookings and cancellations, with the remainder collected on delivery.
- **Bridge Option (if needed before API approval):** Manual bKash "Send Money / Payment" instructions with a `TrxID` input field verified by admin.

---

## 3. Admin Dashboard Requirements

### A. Inventory & China-Import Costing
- Track stock quantities separately for **In-Stock** vs. **Incoming / Pre-Book**.
- **Landed Cost Calculator (High Value for Import Business):**
  - Supplier Price (RMB/CNY)
  - Exchange Rate (RMB → BDT)
  - China-to-BD Shipping Cost (per kg / per unit)
  - Customs / Packaging / Local Cost
  - **Total Landed Cost (BDT)** vs. **Selling Price (BDT)** → **Net Margin**
- Low-stock alerts and SKU/variant management.

### B. Order & Pre-Book Pipeline
- Separate or filterable tabs for **In-Stock Orders** and **Pre-Bookings**.
- Order Status Lifecycle:
  - *In-Stock:* `Pending` → `Confirmed` → `Packed` → `Shipped` → `Delivered` / `Cancelled` / `Returned`
  - *Pre-Book:* `Pre-Booked` → `Confirmed` → `Purchased in China` → `In Transit` → `Arrived in BD` → `Shipped` → `Delivered`
- Customer phone-number history (helps spot repeat buyers vs. high-cancellation numbers).

### C. Sales & Business Analytics
- Daily / Weekly / Monthly revenue, total orders, pre-book pipeline value.
- Estimated profit (using landed cost vs. selling price).
- Best-selling categories and products.
- Cancellation / Return rate tracking.

---

## 4. Suggested Phased Roadmap

### Phase 1: MVP (Business Identity + Catalog + No-Payment Orders + Admin)
- Storefront: Home, Category/Search, Product Detail (In-Stock vs. Pre-Book badge), Cart/Checkout, Order Tracking.
- Admin Dashboard: Product & Variant CRUD, Inventory, Order & Pre-Book management, basic Sales summary.

### Phase 2: Growth & Operations
- bKash payment integration (full & partial pre-book deposit).
- Courier API integration (Steadfast / Pathao / RedX) for one-click booking & tracking sync.
- Automated SMS / WhatsApp order status notifications.
- Custom "Source from China" request form & quoting workflow.

### Phase 3: Scale
- Customer accounts, wishlists, loyalty/points, coupon codes.
- Batch-level profit & loss reporting, supplier management.

---

## 5. Open Questions to Decide Next

1. **Brand & Domain:** Is **Buynify** the final brand name? What tone/aesthetic fits best (clean tech-minimalist, vibrant retail, luxury)?
2. **Pre-Book Rules:** Will Phase 1 pre-books require zero upfront payment (just confirmation call), or manual bKash advance?
3. **Services:** What specific services do you want to offer alongside products (e.g., custom China sourcing, phone repair/setup, wholesale inquiries)?
4. **Delivery & Pricing:** Flat delivery fee (e.g., ৳60–80 inside Dhaka, ৳120–150 outside Dhaka)?
5. **Tech Stack:** Do you have a preferred stack (e.g., Next.js + Supabase/PostgreSQL, or another stack) and hosting target?
