# Admin UI Update — List-First View with Add/Edit Modals

> **Status:** Completed  
> **Scope:** `/admin/products`, `/admin/categories`, `/admin/brands`, `/admin/purchases`, `/admin/campaigns`

---

## 1. Problem Analysis (Current Behavior)

- **Categories (`CategoriesManager.tsx`), Brands (`BrandsManager.tsx`), Purchases (`PurchasesManager.tsx`), and Campaigns (`CampaignsManager.tsx`):**
  - The "Add New / Edit" form panel is **always rendered inline** on the page alongside the list, cluttering the workspace even when the admin only wants to view, search, or inspect existing records.
- **Products (`ProductsListClient.tsx`):**
  - Uses separate page navigations (`/admin/products/new` and `/admin/products/[id]`) instead of opening a modal directly over the product list.

---

## 2. Target UI Behavior (What Changes)

1. **Shared `AdminModal` Component (`src/components/admin/AdminModal.tsx`):**
   - Reusable accessible modal built on native `<dialog>` (matching `ConfirmDialog.tsx` patterns: `showModal()`, `Escape` to close, backdrop click to close, sticky header with close button, scrollable body for larger forms).
2. **List-First Layout Across All 5 Admin Pages:**
   - **Initial load:** Each page displays **only** the header, search/filter bar, and the full-width data list/table (plus detail/spec/PO drawer or panel only when inspecting a selected item, not the Create form).
   - **Top-right `+ Add New` button:** Opens the Create modal (`isOpen = true`, `editingItem = null`).
   - **Row-level `Edit` action:** Clicking `Edit` on any row opens the same modal pre-filled with that record's data.
   - **On Save / Cancel:** Closes the modal, refreshes/updates the list state, and resets form state cleanly.
3. **Page-by-Page Changes:**
   - **Products (`/admin/products`):** Clicking `+ Add New` or `Edit` on a row opens a wide `AdminModal` hosting `ProductForm` (fetching full product details on Edit or passing initial data, and refreshing the list on save).
   - **Categories (`/admin/categories`):** Remove always-visible category create form; open it in `AdminModal` via `+ Add Category` and row `Edit`. Keep the Category List + Spec Templates view clean and focused.
   - **Brands (`/admin/brands`):** Full-width Brands table; open Brand form inside `AdminModal` via `+ Add Brand` and row `Edit`.
   - **Purchases (`/admin/purchases`):** Remove always-visible "Create Purchase Order" form; open it inside `AdminModal` via `+ New Purchase Order` (and allow editing/updating non-received POs if needed). Keep the Purchase List + Selected PO Details / IMEI Registration view clean.
   - **Campaigns (`/admin/campaigns`):** Full-width Campaigns table; open Campaign form inside `AdminModal` via `+ Add Campaign` and row `Edit`.

---

## 3. Files Created / Modified

- **Created:**
  - `src/components/admin/AdminModal.tsx` — Reusable accessible modal built on native `<dialog>` with configurable sizes (`md`, `lg`, `xl`), `closedby` light-dismiss (+ pointer fallback for Safari), `Escape` handling, sticky header with close (`×`) button, and scrollable body.
- **Modified:**
  - `src/components/admin/ProductForm.tsx` — Added optional `embedded`, `onSaved`, and `onCancel` props for modal rendering while preserving standalone `/admin/products/new` and `/admin/products/[id]` routes.
  - `src/app/admin/products/page.tsx` — Included category `specTemplates` so `ProductForm` has full spec template options when opened from `/admin/products`.
  - `src/components/admin/ProductsListClient.tsx` — Replaced create/edit links with `+ Add New` and row `Edit` buttons opening `ProductForm` inside a wide (`xl`) `AdminModal`, fetching product details on Edit and refreshing the list on save.
  - `src/components/admin/CategoriesManager.tsx` — Converted to full-width Categories table + Spec Template Manager with Category create/edit form inside a `md` `AdminModal`.
  - `src/components/admin/BrandsManager.tsx` — Converted to full-width Brands table with Brand create/edit form inside a `md` `AdminModal`.
  - `src/components/admin/PurchasesManager.tsx` — Moved Purchase Order creation/editing into an `xl` `AdminModal` triggered by `+ New Purchase Order` and `Edit` on `ORDERED`/`IN_TRANSIT` orders; kept PO list + Selected PO Details / IMEI registration view clean.
  - `src/components/admin/CampaignsManager.tsx` — Converted to full-width Campaigns list with Banner create/edit form inside a `md` `AdminModal`.
  - `docs/changelog-admin-modal-ui.md` — Marked status as Completed and logged files created/modified.
