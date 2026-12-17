# 🛒 FreshCart – Quick-commerce grocery app (Blinkit / Swiggy Instamart style)

A complete 10-minute grocery delivery platform:

| Folder | What it is | Tech |
|---|---|---|
| `mobile/` | Customer app **and** delivery-partner (rider) app, Android & iOS | React Native (Expo SDK 58), React Navigation |
| `backend/` | API: catalogue, OTP login, addresses, cart pricing, coupons, orders, Razorpay, riders, tracking | Node.js + Express, JWT, JSON-file DB |
| `web/` | Customer website + admin dashboard | React + Vite |

## Look & feel
FreshCart has its own **"Teal & Tangerine"** palette on a warm cream background. That keeps it visually distinct from Blinkit's yellow, Instamart's orange, Zepto's purple and BigBasket's green. Ideas borrowed from each:
- **Instamart:** store tabs across the top of home, and a free-delivery progress bar on the cart button
- **BigBasket:** "SAVE ₹X" labels on every product, "Deals of the day" and "Everything under ₹99" sections
- **Blinkit:** 10-minute promise header, category grid, sub-category sidebar, one-screen checkout

To re-theme, edit `COLORS` and `GRADIENTS` in `mobile/src/config.js` and the `:root` variables in `web/src/index.css`. Banner and category tile colours are in `backend/src/seed.js` (run `npm run reset-db` after changing them).

## What's in the app

**Customers**
- Phone number + OTP login (MSG91 or Twilio; test mode shows the OTP on screen)
- Home: "Delivery in 10 minutes" header, address picker, rotating search hints, offer banners, 12 categories, product rails
- Category pages with a sub-category sidebar and sorting (price, discount)
- Search with recent and trending searches; product page with similar products
- Floating "View cart" bar, + / − steppers, cart saved between sessions
- Saved addresses (Home / Work / Other) with **GPS location detection**
- Checkout: exact bill from the server (item total, delivery, handling, small-cart fee), coupons, delivery-partner tip, delivery instructions
- Payments: **Cash/UPI on delivery** or **online via Razorpay** (UPI, cards, netbanking). If a payment fails you can retry, switch to pay-on-delivery or cancel
- **Live order tracking**: confirmed → packed → on the way → delivered, arrival countdown, rider name, call button and distance
- Order history, one-tap **reorder**, cancel before packing, rate the order

**Delivery partners (same app, logs in by phone)**
- Go online/offline, live location sharing
- Assigned orders with address, instructions, items, cash to collect
- Call customer, open navigation in Google Maps, "Picked up" → "Delivered"
- Today's deliveries, tips and cash summary

**Admin (website `/admin`)**
- Live order feed (refreshes every 10s), change status, assign riders, see payment status
- Add / edit products (photo URL, sub-category, bestseller, stock)
- Add delivery partners, turn coupons on/off

## Demo logins
| Who | How |
|---|---|
| Customer | Any 10-digit mobile number in the app (e.g. 9876543210); OTP is shown on screen in test mode |
| Delivery partner | Phone **9000000001** (Ramesh Kumar) |
| Admin (website) | **admin@freshcart.com / admin123** – change this before going live |

Coupons included: `WELCOME50` (₹50 off first order ≥ ₹199), `SAVE10` (10% off up to ₹100 on ≥ ₹499), `FREEDEL` (free delivery).

**Delivery simulator:** so you can watch tracking without a team, orders move to packed after ~40s, out for delivery after ~1.5 min (auto-assigned to an online rider) and delivered after ~7 min. Any manual change by the admin or a rider stops it for that order. Turn it off in production with `SIMULATE_DELIVERY=false`.

---

## Run it on your computer

You need **Node.js 20+** (https://nodejs.org) and the **Expo Go** app on your phone.

### 1. Backend
```bash
cd backend
npm install
npm start            # http://localhost:4000
```
If you ran the earlier version, run `npm run reset-db` once to load the new catalogue.

### 2. Mobile app
1. Find your computer's local IP (Windows: `ipconfig`, Mac: `ipconfig getifaddr en0`, Linux: `hostname -I`), e.g. `192.168.1.5`.
2. Open `mobile/src/config.js` and set `API_URL = 'http://192.168.1.5:4000'`. Phone and computer must be on the same Wi-Fi.
3. Then:
```bash
cd mobile
npm install
npx expo start
```
4. Scan the QR code with Expo Go (Android) or the Camera app (iPhone).

### 3. Website + admin
```bash
cd web
npm install
npm run dev          # http://localhost:5173  (admin at /admin)
```

---

## Turning on real services

Set these as environment variables on the backend (e.g. in your hosting dashboard):

| Variable | Purpose |
|---|---|
| `JWT_SECRET` | **Required in production.** Any long random string |
| `NODE_ENV=production` | Disables on-screen test OTPs |
| `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET` | Real online payments (get them at dashboard.razorpay.com → Settings → API Keys; test keys work too) |
| `MSG91_AUTH_KEY`, `MSG91_TEMPLATE_ID` | OTP SMS via MSG91 (India, DLT-approved template with `##OTP##`) |
| `TWILIO_SID`, `TWILIO_TOKEN`, `TWILIO_FROM` | OTP SMS via Twilio (alternative to MSG91) |
| `SIMULATE_DELIVERY=false` | Turn off the demo delivery simulator |
| `PORT`, `DATA_DIR` | Server port and where the database file is stored |

Store settings (delivery fee, free-delivery threshold, handling fee, ETA minutes, store location and delivery radius) are in `backend/src/seed.js` → `settings`. Set `storeLat`, `storeLng` and `serviceRadiusKm` to refuse addresses outside your area.

## Going live
1. **Backend:** deploy to Render, Railway or a VPS with a persistent disk (the database is `data/db.json`). Use HTTPS. For high volume, move `src/db.js` to PostgreSQL or MongoDB.
2. **App:** set `API_URL` to your https backend URL, then build with EAS:
   ```bash
   npm i -g eas-cli
   eas login
   eas build -p android      # .aab for Play Store (or --profile preview for an installable .apk)
   eas build -p ios
   ```
   Replace the app name, `com.freshcart.app` package ID and add an icon in `mobile/app.json`.
3. **Website:** `cd web && VITE_API_URL=https://your-api.com npm run build`, upload `web/dist` to Netlify or Vercel.
4. **Product photos:** add a photo URL per product in the admin dashboard (emojis are used until then).

## Project structure
```
backend/src/
  server.js      all API routes
  pricing.js     bill + coupon calculation (single source of truth)
  orders.js      status changes, restocking, rider assignment
  payments.js    Razorpay order creation, signature check, payment page
  sms.js         OTP sending (MSG91 / Twilio)
  simulator.js   demo delivery progress
  seed.js        categories, products, banners, coupons, store settings
mobile/
  App.js         navigation (login → customer tabs / rider home)
  src/context/AppContext.js   session, cart, addresses
  src/screens/   Login, Home, Categories, Category, Search, Product, Cart,
                 Addresses, AddressForm, Payment, TrackOrder, Orders, Profile, Rider
web/src/         website pages + admin dashboard
```
