# BoldFrame (বোল্ড ফ্রেম) — Plus-Size E-Commerce Platform

A production-grade, humanized, authentic plus-size clothing e-commerce platform built specifically for the Bangladesh market.

---

## Brand Architecture & Specifications

- **Brand:** BoldFrame (বোল্ড ফ্রেম)
- **Target Audience:** Plus-size men and women in Bangladesh (Heavy chest, belly, and thighs).
- **Size Range:** **3XL to 14XL** (Chest **46" to 70"**, Waist **44" to 66"**).
- **Grading Increment:** 2-inch continuous grading based on actual tailor measurements.
- **Hotline & WhatsApp:** `+880 1936-743699`
- **Display Hub:** Adabor, Dhaka-1207, Bangladesh
- **Admin Portal:** `/admin` (Configure `ADMIN_EMAIL` and `ADMIN_PASSWORD` in `backend/.env` or Cloudflare Pages environment variables).

---

## Delivery & Logistics (64 Districts)

Automated 3-tier delivery fee resolver:
1. **Inside Dhaka (ঢাকা সিটি):** ৳ ৮০
2. **Sub-Dhaka (গাজীপুর, সাভার, কেরানীগঞ্জ, নারায়ণগঞ্জ):** ৳ ১০০
3. **Outside Dhaka (সারাদেশ):** ৳ ১৩০

---

## Tech Stack

- **Frontend:** React 18, Vite, Tailwind CSS, Lucide React Icons.
- **Backend:** Node.js, Express REST API, Persistent JSON Database.
- **Design Tokens:** Deep Navy (`#1B2A4A`), Warm Off-White (`#F8F7F4`), Terracotta Orange CTA (`#D96B27`), Forest Green (`#2E7D32`). 100% humanized, non-AI styling.
- **Internationalization:** Instant 1-click bilingual switcher (English ↔ বাংলা).

---

## How to Run Locally

### 1. Start the Backend API (Port 5000)
```bash
cd backend
npm.cmd start
```
The REST API will run at `http://localhost:5000`.

### 2. Start the Frontend Storefront (Port 3000)
Open a second terminal:
```bash
cd frontend
npm.cmd run dev
```
Open `http://localhost:3000` in your web browser.

### 3. Run Automated Backend Test Suite
```bash
cd backend
npm.cmd test
```

---

## Key Features

1. **Top-Left 3-Line Category Drawer:** Organized into Summer (Katua/Panjabi, Tees, Casual Shirts, Chinos/Pajamas), Winter (Hoodies, Corduroy, Denim, Cargo), Women's (Kurtis, Kaftans), and Custom Tailoring.
2. **Shop by Chest & Waist Pills:** Quick filter 46" to 70" (3XL–14XL) to view only currently in-stock apparel.
3. **Product Transparency:** Prominent SKU display (`BF-KT-101`), technical fabric specifications (GSM, 100% Combed Cotton, Zero Shrinkage guarantee), and real model reference fit notes.
4. **1-Page Express Guest Checkout:** 30-second checkout without mandatory passwords. 64-district dropdown with instant fee calculation, COD vs bKash/Nagad TrxID validation, and "Send as a gift" option.
5. **Interactive 3XL–14XL Size Guide:** Vector visual diagram with 2-inch grading table for Katua, Jeans, Cargo, and T-Shirts.
6. **Secured Admin Dashboard (`/admin`):** Order status management (`Pending`, `Confirmed`, `In Courier`, `Delivered`, `Cancelled`), Product CRUD, and 1-click individual size stock toggle.
