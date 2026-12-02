# BoldFrame E-Commerce Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a complete, humanized, production-grade plus-size fashion e-commerce platform for "BoldFrame" in Bangladesh with decoupled `frontend/` (React + Vite + Tailwind CSS) and `backend/` (Node.js + Express REST API), featuring a 3XL–14XL sizing system, top-left category drawer, hero auto-slider, 1-page express guest checkout, 3-tier delivery calculation, bKash/Nagad/COD payment, and a secured admin dashboard (`/admin`).

**Architecture:** Fully decoupled client-server architecture. The frontend runs as a fast React Single-Page Application with Tailwind CSS, context-driven state (Cart & Language), and responsive mobile-first UI. The backend runs as an Express REST API serving products, processing orders into persistent JSON storage, calculating district-based shipping rates, and providing authenticated administrative controls for `triplem.999r@gmail.com`.

**Tech Stack:** 
- Frontend: React 18, Vite, Tailwind CSS, Lucide React, Embla Carousel / Swiper.
- Backend: Node.js, Express, CORS, Morgan, JSON file database (`products.json`, `orders.json`, `settings.json`).
- Fonts: Google Fonts (`Hind Siliguri` & `Inter`).
- Color System: Deep Navy Blue (`#1B2A4A`), Warm Off-White (`#F8F7F4`), Charcoal (`#1E1E1E`), Terracotta Orange (`#D96B27`), Forest Green (`#2E7D32`).

**Spec:** `d:/Antigravity/BoldFrame/docs/superpowers/specs/2026-11-21-boldframe-ecommerce-design.md`

## Global Constraints

- Folder separation: All client code strictly in `frontend/`, all server code strictly in `backend/`.
- Sizing range: 3XL to 14XL (Chest 46" to 70") for upperwear; Waist 44" to 66" for bottomwear.
- Delivery pricing: Inside Dhaka = ৳80; Sub-Dhaka (Savar, Keraniganj, Gazipur, Narayanganj) = ৳100; Outside Dhaka = ৳130.
- Admin authorized email: `triplem.999r@gmail.com` accessing `/admin`.
- Hotline and WhatsApp number: `+8801936743699`.
- Physical office address: `Adabor, Dhaka-1207, Bangladesh`.
- Aesthetics: Zero generic AI-purple/neon gradients; authentic fashion typography, tactile texture styling, high contrast readability.

## Review Focus

1. **District-to-Delivery Fee Calculation:** Selecting Dhaka sets fee to ৳80, Sub-Dhaka sets to ৳100, and any other of the 64 districts sets to ৳130 immediately updating the order total.
2. **Size Stock Toggle Consistency:** When a size (e.g. 6XL) is toggled to out-of-stock in `/admin`, the product modal on the storefront must immediately show that size as disabled with a strikethrough and disallow checkout for it.
3. **Dual Checkout Pathways:** Clicking "Buy Now" opens the 1-page express checkout directly for that single product/size, while "Add to Cart" increments the cart counter and allows multiple items to be checked out together.
4. **bKash/Nagad TrxID Validation:** Selecting bKash or Nagad reveals the phone number `+8801936743699` and requires both Sender Phone (11 digits) and Transaction ID before allowing order placement.
5. **Language Switcher Persistence:** Switching between English and Bangla updates all UI labels, navigation drawer items, and badges seamlessly without resetting the shopping cart.

---

### Task 1: Backend Foundation, Data Layer & API Endpoints

**Files:**
- Create: `backend/package.json`
- Create: `backend/src/server.js`
- Create: `backend/src/data/products.json`
- Create: `backend/src/data/orders.json`
- Create: `backend/src/data/settings.json`
- Create: `backend/src/data/districts.json`
- Create: `backend/src/routes/products.js`
- Create: `backend/src/routes/orders.js`
- Create: `backend/src/routes/districts.js`
- Create: `backend/src/routes/admin.js`
- Test: `backend/test/api.test.js`

**Interfaces:**
- Consumes: HTTP client requests
- Produces: 
  - `GET /api/products` -> Array of product objects with `sku`, `sizes`, `sizeStock`, `fabricSpecs`, `price`
  - `POST /api/orders` -> `{ success: true, orderId: "BF-ORD-XXXX", message: string }`
  - `GET /api/districts` -> Array of 64 districts with shipping zones
  - `POST /api/admin/login` -> `{ token, email: "triplem.999r@gmail.com" }`
  - `GET /api/admin/orders` -> All orders with customer info, payment status, and items
  - `PATCH /api/admin/orders/:id/status` -> Updated order object
  - `POST /api/admin/products` -> Newly created product
  - `DELETE /api/admin/products/:id` -> Deletion confirmation
  - `PATCH /api/admin/products/:id/stock` -> Updated size stock map

- [ ] **Step 1: Write backend tests for product listing, order creation, and shipping calculation**
  Create `backend/test/api.test.js` asserting:
  - `GET /api/products` returns products with proper 3XL–14XL size keys and valid SKUs.
  - `POST /api/orders` calculates ৳80 for Dhaka, ৳100 for Sub-Dhaka, and ৳130 for Outside Dhaka.
  - `POST /api/admin/login` rejects unauthorized emails and accepts `triplem.999r@gmail.com`.

- [ ] **Step 2: Run test to verify it fails**
  Run: `node --test backend/test/api.test.js`
  Expected: FAIL (modules not found)

- [ ] **Step 3: Implement Express Server and JSON Storage Layer**
  - Initialize `backend/package.json` with express, cors, morgan, dotenv.
  - Populate `backend/src/data/products.json` with 16–20 realistic items:
    - Men's Katua & Panjabi (e.g. Navy Blue Combed Cotton Katua, Charcoal Kurti)
    - Men's Solid T-Shirts & Heavyweight Polos (180–220 GSM)
    - Men's Formal & Casual Shirts with Belly Comfort Cut
    - Men's Jeans, Cargo & Flex-Waist Chinos (Waist 44"–66")
    - Women's Plus-Size Kurti & Kaftan
  - Implement routes `products.js`, `orders.js`, `districts.js`, and `admin.js` in `backend/src/server.js`.

- [ ] **Step 4: Run test to verify it passes**
  Run: `node --test backend/test/api.test.js`
  Expected: PASS

- [ ] **Step 5: Commit**
  ```bash
  git add backend/
  git commit -m "feat(backend): implement REST API with product catalog, order engine, and admin routes"
  ```

---

### Task 2: Frontend Setup, Theme, Typography & Context Providers

**Files:**
- Create: `frontend/package.json`
- Create: `frontend/vite.config.js`
- Create: `frontend/tailwind.config.js`
- Create: `frontend/src/index.css`
- Create: `frontend/src/context/CartContext.jsx`
- Create: `frontend/src/context/LanguageContext.jsx`
- Create: `frontend/src/services/api.js`
- Create: `frontend/src/main.jsx`
- Test: `frontend/test/context.test.jsx`

**Interfaces:**
- Consumes: Backend endpoints at `http://localhost:5000/api`
- Produces: 
  - `useCart()`: `{ cart, addToCart, removeFromCart, updateQuantity, clearCart, isCartOpen, setIsCartOpen, subtotal, cartCount }`
  - `useLanguage()`: `{ lang: 'en' | 'bn', toggleLanguage, t: (key) => string }`
  - `api`: `{ getProducts, getDistricts, createOrder, adminLogin, getAdminOrders, updateOrderStatus, addProduct, deleteProduct, toggleSizeStock }`

- [ ] **Step 1: Write context tests for Cart calculation and Language toggling**
  Create `frontend/test/context.test.jsx` asserting item addition, subtotal calculation, quantity mutation, and bilingual string translation.

- [ ] **Step 2: Run test to verify it fails**
  Run: `npm test` in `frontend/`
  Expected: FAIL

- [ ] **Step 3: Setup Vite React, Tailwind Configuration and Contexts**
  - Configure Tailwind with palette:
    - `navy`: `#1B2A4A`
    - `offwhite`: `#F8F7F4`
    - `charcoal`: `#1E1E1E`
    - `terracotta`: `#D96B27`
    - `forest`: `#2E7D32`
  - Import Google Fonts `Hind Siliguri` (Bengali) and `Inter` in `index.css`.
  - Implement `LanguageContext.jsx` with full EN ↔ BN dictionary.
  - Implement `CartContext.jsx` with persistent localStorage support.
  - Implement `services/api.js` with fallback mock data for offline resilience.

- [ ] **Step 4: Run test to verify it passes**
  Run: `npm test` in `frontend/`
  Expected: PASS

- [ ] **Step 5: Commit**
  ```bash
  git add frontend/
  git commit -m "feat(frontend): initialize Vite React app with Tailwind theme, Cart and Language contexts"
  ```

---

### Task 3: Top Announcement Bar, Navbar & Top-Left 3-Line Category Drawer

**Files:**
- Create: `frontend/src/components/AnnouncementBar.jsx`
- Create: `frontend/src/components/Navbar.jsx`
- Create: `frontend/src/components/CategoryDrawer.jsx`
- Modify: `frontend/src/App.jsx`
- Test: `frontend/test/navigation.test.jsx`

**Interfaces:**
- Consumes: `useLanguage()`, `useCart()`
- Produces: Responsive header with hamburger toggle, brand logo, search modal trigger, cart counter badge, and slideout navigation drawer.

- [ ] **Step 1: Write unit tests for Navbar and Category Drawer**
  Assert that clicking the hamburger button opens the drawer, drawer displays categories (New Arrivals, Offers, All Products, Men's [Summer, Winter], Women's, Custom Fit), and language toggle switches header text.

- [ ] **Step 2: Run test to verify it fails**
  Run: `npm test` in `frontend/`
  Expected: FAIL

- [ ] **Step 3: Implement AnnouncementBar, Navbar and CategoryDrawer**
  - `AnnouncementBar.jsx`: Shows Hotline `+8801936743699`, Cash on Delivery notice, 7-Day Exchange, and EN/BN toggle pill.
  - `Navbar.jsx`: Top-left 3-line hamburger button, centered BoldFrame logo, right search trigger and cart counter.
  - `CategoryDrawer.jsx`: Smooth backdrop slideout containing:
    - New Arrivals
    - Special Offers
    - All Products
    - Men's Plus-Size (Collapsible: Summer Collection [Tees, Polos, Katua, Half Shirts, Chinos] / Winter Collection [Hoodies, Jackets, Full Shirts, Denim])
    - Women's Plus-Size (Kurti, Kaftan, Tops, Palazzos)
    - Custom Fit (Scrolls smoothly to alteration section)
    - Direct Customer Hotline call button.

- [ ] **Step 4: Run test to verify it passes**
  Run: `npm test` in `frontend/`
  Expected: PASS

- [ ] **Step 5: Commit**
  ```bash
  git add frontend/src/components/
  git commit -m "feat(ui): add AnnouncementBar, Navbar, and Top-Left CategoryDrawer"
  ```

---

### Task 4: Auto-Sliding Hero Carousel & "Shop by Chest Size" 50"–70" Filter

**Files:**
- Create: `frontend/src/components/HeroSlider.jsx`
- Create: `frontend/src/components/ChestSizeFilter.jsx`
- Create: `frontend/src/components/ProductCard.jsx`
- Create: `frontend/src/components/FeaturedShowcase.jsx`
- Modify: `frontend/src/App.jsx`

**Interfaces:**
- Consumes: `products` list, `selectedSize`, `setSelectedSize`
- Produces: Auto-sliding banners and instant chest size filter tabs (50" to 70" / 3XL to 14XL) filtering product grids.

- [ ] **Step 1: Write tests for chest size filtering logic**
  Verify that selecting a chest size (e.g. 54" or 6XL) filters the displayed list to only include products where `sizeStock["6XL"] === true`.

- [ ] **Step 2: Run test to verify it fails**
  Run: `npm test` in `frontend/`
  Expected: FAIL

- [ ] **Step 3: Implement HeroSlider, ChestSizeFilter, and ProductCard**
  - `HeroSlider.jsx`: Auto-sliding banner every 5 seconds (with manual dots/arrows):
    - Banner 1: "Exclusive 3XL to 14XL Plus-Size Collection | Chest 46\" to 70\""
    - Banner 2: "Breathable Combed Cotton & Zero Shrinkage | Engineered for BD Climate"
    - Banner 3: "Cash on Delivery & 7-Day Doorstep Exchange Across Bangladesh"
  - `ChestSizeFilter.jsx`: Horizontal scrollable pills:
    - All Sizes | 46"–48" (3XL) | 50" (4XL) | 52" (5XL) | 54" (6XL) | 56" (7XL) | 58" (8XL) | 60" (9XL) | 62" (10XL) | 64" (11XL) | 66" (12XL) | 68" (13XL) | 70" (14XL)
  - `ProductCard.jsx`: High-resolution product image, prominent SKU (e.g. `BF-KT-101`), category badge, price, discount badge, stock status, "Quick Order" and "View Details" actions.
  - `FeaturedShowcase.jsx`: Shows spotlight items for Men and Women on the homepage.

- [ ] **Step 4: Run test to verify it passes**
  Run: `npm test` in `frontend/`
  Expected: PASS

- [ ] **Step 5: Commit**
  ```bash
  git add frontend/src/components/
  git commit -m "feat(ui): implement HeroSlider, ChestSizeFilter, and ProductCard showcase"
  ```

---

### Task 5: Product Details Modal & Interactive 3XL–14XL Visual Size Guide

**Files:**
- Create: `frontend/src/components/ProductModal.jsx`
- Create: `frontend/src/components/SizeGuideModal.jsx`
- Create: `frontend/src/components/TrustBadges.jsx`
- Create: `frontend/src/components/CustomFitBanner.jsx`

**Interfaces:**
- Consumes: Active `product` object, `addToCart`, `onBuyNow`
- Produces: Detailed product inspection modal, interactive size chart diagram with measurement guidelines, and direct buy action.

- [ ] **Step 1: Write tests for Product Modal size selection and stock disabling**
  Verify that when an out-of-stock size is rendered, its button has `disabled` attribute and line-through styling, preventing selection.

- [ ] **Step 2: Run test to verify it fails**
  Run: `npm test` in `frontend/`
  Expected: FAIL

- [ ] **Step 3: Implement ProductModal, SizeGuideModal, and CustomFitBanner**
  - `ProductModal.jsx`:
    - Full image viewer, SKU code, category, price, discount badge.
    - Model reference note (e.g. *"Model: 5'11", Chest 54", wearing 6XL"*).
    - Fabric technical breakdown (GSM: 190–220, 100% Combed Cotton, Zero Shrinkage, Soft Knit).
    - Sizing buttons (3XL to 14XL for shirts/katuas, 44 to 66 for pants) with strikethrough for out-of-stock sizes.
    - Upfront delivery fees box (Inside Dhaka ৳80, Sub-Dhaka ৳100, Outside ৳130).
    - "Add to Cart" and "Buy Now" CTA buttons.
  - `SizeGuideModal.jsx`: Vector diagram showing measurement lines (Chest, Belly/Hip, Shoulder, Sleeve, Length, Rise, Thigh) matching Tylo-spec tables.
  - `CustomFitBanner.jsx`: Interactive section for 60"–70" chest customers to request custom length/sleeve tailoring before shipping.

- [ ] **Step 4: Run test to verify it passes**
  Run: `npm test` in `frontend/`
  Expected: PASS

- [ ] **Step 5: Commit**
  ```bash
  git add frontend/src/components/
  git commit -m "feat(ui): add ProductModal with technical fabric specs, SizeGuideModal, and CustomFitBanner"
  ```

---

### Task 6: 1-Page Express Guest Checkout & Cart Drawer

**Files:**
- Create: `frontend/src/components/CartDrawer.jsx`
- Create: `frontend/src/components/CheckoutModal.jsx`
- Modify: `frontend/src/App.jsx`
- Test: `frontend/test/checkout.test.jsx`

**Interfaces:**
- Consumes: `cart` items or single `buyNowItem`, `api.createOrder`
- Produces: Slide-out cart drawer, 30-second single-page checkout modal with automated 3-tier delivery fee calculation and bKash/Nagad/COD payment forms.

- [ ] **Step 1: Write tests for Checkout fee calculation and form submission**
  Test that choosing Dhaka outputs ৳80, Sub-Dhaka outputs ৳100, and other districts output ৳130; test that selecting bKash requires 11-digit phone and TrxID before submitting.

- [ ] **Step 2: Run test to verify it fails**
  Run: `npm test` in `frontend/`
  Expected: FAIL

- [ ] **Step 3: Implement CartDrawer and CheckoutModal**
  - `CartDrawer.jsx`:
    - Slide-out list of selected items, quantity increment/decrement, remove item.
    - Subtotal calculation, free shipping reminder, "Checkout" button.
  - `CheckoutModal.jsx`:
    - Guest form: Full Name, Mobile Number (`01XXXXXXXXX`).
    - District Dropdown (64 districts of Bangladesh categorized into Inside Dhaka ৳80, Sub-Dhaka ৳100, Outside Dhaka ৳130).
    - Delivery Address field.
    - Custom Height / Sleeve adjustment notes input.
    - "Send as a Gift" toggle revealing Recipient Name, Phone, and Custom Gift Note.
    - Payment Method Selector:
      - Cash on Delivery (COD)
      - bKash & Nagad (Displays instructions, merchant number `+8801936743699`, inputs for Sender Number and TrxID).
    - Order summary with Subtotal + Delivery Fee = Total.
    - "Confirm Order" button triggering `POST /api/orders` and displaying receipt with Order ID.

- [ ] **Step 4: Run test to verify it passes**
  Run: `npm test` in `frontend/`
  Expected: PASS

- [ ] **Step 5: Commit**
  ```bash
  git add frontend/src/components/
  git commit -m "feat(checkout): implement CartDrawer and 1-Page CheckoutModal with 3-tier delivery and bKash/Nagad"
  ```

---

### Task 7: Secured Admin Dashboard (`/admin`)

**Files:**
- Create: `frontend/src/components/admin/AdminLogin.jsx`
- Create: `frontend/src/components/admin/AdminDashboard.jsx`
- Create: `frontend/src/components/admin/OrderManager.jsx`
- Create: `frontend/src/components/admin/ProductManager.jsx`
- Create: `frontend/src/components/admin/StockToggleModal.jsx`
- Modify: `frontend/src/App.jsx`
- Test: `frontend/test/admin.test.jsx`

**Interfaces:**
- Consumes: `api.adminLogin`, `api.getAdminOrders`, `api.updateOrderStatus`, `api.addProduct`, `api.deleteProduct`, `api.toggleSizeStock`
- Produces: Restricted admin portal at route `/admin` for `triplem.999r@gmail.com`.

- [ ] **Step 1: Write tests for Admin authentication and product/order actions**
  Assert that accessing `/admin` prompts for credentials; submitting `triplem.999r@gmail.com` grants access; changing order status updates the order list; toggling size stock updates the product data.

- [ ] **Step 2: Run test to verify it fails**
  Run: `npm test` in `frontend/`
  Expected: FAIL

- [ ] **Step 3: Implement Admin Suite**
  - `AdminLogin.jsx`: Secure form checking `triplem.999r@gmail.com` and admin passcode.
  - `AdminDashboard.jsx`: Tabbed interface for Orders, Products, and Store Settings.
  - `OrderManager.jsx`: Table of all orders showing Order ID, Customer Name, Phone, District, Items & Sizes, Total, Payment Method, TrxID, and status selector (`Pending`, `Confirmed`, `In Courier`, `Delivered`, `Cancelled`).
  - `ProductManager.jsx`:
    - Add New Product form (Title, Category, Price, Discount, Fabric Specs, Image URL).
    - Product list with Delete action.
  - `StockToggleModal.jsx`: 1-click toggles for each size variant (3XL through 14XL / 44 through 66) between In Stock (green) and Out of Stock (red).

- [ ] **Step 4: Run test to verify it passes**
  Run: `npm test` in `frontend/`
  Expected: PASS

- [ ] **Step 5: Commit**
  ```bash
  git add frontend/src/components/admin/
  git commit -m "feat(admin): build secure Admin Dashboard with Order Management, Product CRUD, and Size Stock Toggles"
  ```

---

### Task 8: Customer Stories, WhatsApp Widget, Footer & End-to-End Verification

**Files:**
- Create: `frontend/src/components/CustomerReviews.jsx`
- Create: `frontend/src/components/WhatsAppFloating.jsx`
- Create: `frontend/src/components/Footer.jsx`
- Modify: `frontend/src/App.jsx`
- Create: `backend/test/e2e.test.js`

**Interfaces:**
- Consumes: All UI components, Backend API
- Produces: Complete, polished, end-to-end operational e-commerce application.

- [ ] **Step 1: Write E2E verification test**
  Script a complete simulated flow:
  1. Fetch product list from backend.
  2. Filter by 54" chest size.
  3. Place guest order for 6XL with bKash TrxID and outside Dhaka district.
  4. Verify order appears in `/api/admin/orders` with status `Pending`.
  5. Update status to `Confirmed`.
  6. Toggle 6XL size to out-of-stock and verify product API reflects the change.

- [ ] **Step 2: Implement CustomerReviews, WhatsAppFloating, and Footer**
  - `CustomerReviews.jsx`: Real fit stories with badges (e.g. *"Chest: 56\", Height: 5'10\", Size: 7XL - Fit is flawless"*).
  - `WhatsAppFloating.jsx`: Floating bottom-right button linking to `https://wa.me/8801936743699` with pre-filled greeting.
  - `Footer.jsx`: Brand bio, Adabor Dhaka 1207 address, payment badges (COD, bKash, Nagad), courier logos (Pathao, Steadfast, RedX), terms and returns policy.

- [ ] **Step 3: Run full verification suite**
  Run: `node --test backend/test/e2e.test.js`
  Expected: PASS (All end-to-end tests succeed)

- [ ] **Step 4: Verify UI build**
  Run: `npm run build` in `frontend/`
  Expected: Successful production build without warnings.

- [ ] **Step 5: Commit**
  ```bash
  git add .
  git commit -m "feat(storefront): integrate CustomerReviews, WhatsApp widget, Footer, and verify full E2E flow"
  ```
