# BigBasket-Style Groceries AI Web App — Specification (TypeScript + Turso)

## 1. Overview
A full-stack, BigBasket-inspired Indian online supermarket built end-to-end in **TypeScript**, backed by **Turso (libSQL)**, **Node.js + Express + Drizzle ORM**, an **Angular 18+** storefront, and a **Node.js** deployment engine.

## 2. Core BigBasket & AI Functional Requirements

### FR-1: Multi-Variant Catalog, MRP Discounts & Search (`GET /api/products`)
- Organize groceries across 6 categories: `Fruits & Vegetables`, `Dairy & Bakery`, `Staples, Atta & Rice`, `Masalas, Oils & Dry Fruits`, `Snacks & Branded Foods`, and `Beverages`.
- Support **Pack Size Variants** per product (e.g., `500 g`, `1 kg`, `5 kg`), where each variant tracks its own `sku`, `mrpInr`, `sellingPriceInr`, and `stockQuantity`.
- Display `% OFF` discount badges, strike-through MRP, dietary tags (`Veg`, `Organic`), and live stock status (`In Stock`, `Only X left`, `Out of Stock`).
- Filter by category slug, search query, dietary tag, and `inStockOnly`.

### FR-2: Smart Cart, Free-Delivery Bar & Coupons (Angular Signals)
- Cart tracks items by `variantId`, enforces `stockQuantity` caps, and persists in `localStorage`.
- Live **Free Delivery Progress Bar**: Orders `>= ₹499` get `₹0` delivery fee; orders `< ₹499` incur `₹30` delivery fee.
- **Promo Code Validation (`POST /api/coupons/validate`):** Supports active coupons (e.g., `BBFIRST100` for ₹100 off above ₹500; `FRESH15` for 15% off up to ₹150).

### FR-3: AI Recipe-to-Cart & Out-of-Stock Substitutions
- **AI Recipe-to-Cart (`POST /api/ai/recipe-to-cart`):** Maps dish requests (e.g., *"Masala Dosa & Sambar for 4"*) to matching in-stock `variantId`s with quantities and reasoning (with offline keyword fallback when `LLM_API_KEY` is empty).
- **AI Smart Substitutions (`POST /api/ai/substitutes`):** Given an out-of-stock `variantId`, suggests up to 3 in-stock alternatives in the same category and price tier.

### FR-4: Delivery Slots, Atomic Checkout & Order Tracking (`POST /api/orders`, `GET /api/orders/:orderNumber`)
- Shoppers pick a delivery slot (e.g., *Express 90 Mins*, *Today 6 PM – 9 PM*, *Tomorrow 7 AM – 10 AM*) and enter Bengaluru-friendly address fields (Flat/House No, Area/Locality, Pincode).
- Backend validates coupon, calculates totals, checks stock, decrements variant `stockQuantity`, and saves the order inside a single atomic Drizzle transaction (`db.transaction()`).
- Returns a readable `orderNumber` (e.g., `BB-2026-1042`) usable on an **Order Tracking** view (`Confirmed -> Packed -> Out for Delivery -> Delivered`).