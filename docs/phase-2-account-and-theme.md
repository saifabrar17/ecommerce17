# Buynify — Customer Dashboard & Theme Switcher Plan

> **Scope:** Customer Account Portal (`/account`), Saved Addresses with Checkout Auto-Fill, My Warranty/IMEI Tracker, and Dark/Light Theme Switcher.  
> **Deferred:** Admin multi-currency & storefront currency switcher settings (discarded for now).

---

## 1. Customer Dashboard (`/account`)

All `/account/*` routes require authentication (`session?.user?.id`).

### A. Data Model Addition (`prisma/schema.prisma`)
- **`CustomerAddress`:**
  - `id`, `userId` (relation to `User`, `onDelete: Cascade`)
  - `label` (e.g., `"Home"`, `"Office"`)
  - `recipientName`, `phone` (BD format `01XXXXXXXXX`)
  - `division`, `district`, `address`
  - `isDefaultShipping` (Boolean, default `false`)
  - `isDefaultBilling` (Boolean, default `false`)
  - `createdAt`, `updatedAt`
  - `@@index([userId])`

### B. Dashboard Modules
1. **Overview (`/account`):**
   - Summary cards: Total Orders, Active Pre-Books, Delivered Orders, Saved Addresses.
   - Latest 3 orders + quick links to Profile & Addresses.
2. **My Orders (`/account/orders` & `/account/orders/[orderNumber]`):**
   - Filterable by status/type (`All`, `In-Stock`, `Pre-Book`, `Delivered`, `Cancelled`).
   - Full order breakdown (items, status timeline, delivery fee, payment status).
   - Actions: `Write Review` link for `DELIVERED` items + `Reorder` (adds available items back to cart).
   - *Security:* Strictly scoped to `order.userId === session.user.id`.
3. **Saved Addresses (`/account/addresses`):**
   - Full CRUD for `CustomerAddress` (add, edit, delete, set default shipping/billing).
   - **Checkout Auto-Fill (`/checkout`):** When logged in, automatically pre-fill the shipping/billing fields with the user's default address and allow switching between saved addresses.
4. **Profile & Security (`/account/profile`):**
   - Update `User.name` and `User.phone` (BD `01XXXXXXXXX` validation).
   - Change Password: verify current password via `bcryptjs` before updating `passwordHash`.
5. **My Warranty & IMEIs (`/account/warranty`):**
   - Queries `InventoryUnit` records linked to `OrderItem`s in the customer's `DELIVERED` orders.
   - Displays product/variant name, `imeiOrSerial`, `warrantyStartsAt`, `warrantyEndsAt`, and `Active (X days left)` vs. `Expired` badge.

---

## 2. Dark / Light Theme Switcher

- **Theme Modes:** `light` | `dark` | `system` (or clean `Light` / `Dark` toggle), persisted in `localStorage` and applied via `dark` class on `<html>` (Tailwind v4 `@custom-variant dark (&:where(.dark, .dark *));` or CSS variables).
- **Zero-Flash (No FOUC):** Small inline script in root `layout.tsx` `<head>` (with `suppressHydrationWarning` on `<html>`) so the theme applies before first paint.
- **Placement:** Accessible toggle button in both the **Storefront Header** and **Admin Header/Sidebar**.
