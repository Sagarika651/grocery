const express = require('express');
const cors = require('cors');
const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const { data, save, nextId } = require('./db');
const { publicUser, sign, userFromToken, auth, role, isServiceable, isPhone } = require('./lib');
const { quote } = require('./pricing');
const { sendOtpSms, smsConfigured } = require('./sms');
const payments = require('./payments');
const { STATUSES, setStatus, view, expireUnpaid } = require('./orders');
const simulator = require('./simulator');

const PORT = process.env.PORT || 4000;
const app = express();
app.use(cors());
app.use(express.json());

// Wrap async handlers so errors reach the error handler.
const h = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
const findProduct = (id) => data.products.find((p) => p.id === Number(id));

app.get('/api/health', (req, res) => res.json({ ok: true }));

// =====================================================================
// Catalogue
// =====================================================================
app.get('/api/config', (req, res) => {
  const s = data.settings;
  res.json({
    storeName: s.storeName, etaMinutes: s.etaMinutes, freeDeliveryAbove: s.freeDeliveryAbove,
    razorpay: payments.razorpayEnabled(), smsConfigured: smsConfigured(),
  });
});

app.get('/api/home', (req, res) => {
  const inStock = data.products.filter((p) => p.stock > 0);
  const pctOff = (p) => (p.mrp - p.price) / p.mrp;
  const rails = [
    { title: 'Bestsellers', products: inStock.filter((p) => p.bestseller).slice(0, 12) },
    { title: 'Deals of the day', style: 'deals', products: [...inStock].sort((a, b) => pctOff(b) - pctOff(a)).slice(0, 12) },
    { title: 'Everything under ₹99', style: 'budget', products: inStock.filter((p) => p.price < 99).sort((a, b) => a.price - b.price).slice(0, 14) },
    ...data.categories.map((c) => ({
      title: c.name, categoryId: c.id,
      products: inStock.filter((p) => p.category === c.id).slice(0, 10),
    })),
  ].filter((r) => r.products.length);
  res.json({
    etaMinutes: data.settings.etaMinutes,
    freeDeliveryAbove: data.settings.freeDeliveryAbove,
    banners: data.banners,
    categories: data.categories,
    rails,
  });
});

app.get('/api/categories', (req, res) => res.json(data.categories));

app.get('/api/products', (req, res) => {
  const { category, subcategory, q, ids } = req.query;
  let list = data.products;
  if (ids) {
    const set = new Set(String(ids).split(',').map(Number));
    list = list.filter((p) => set.has(p.id));
  }
  if (category) list = list.filter((p) => p.category === category);
  if (subcategory) list = list.filter((p) => p.subcategory === subcategory);
  if (q) {
    const words = String(q).toLowerCase().split(/\s+/).filter(Boolean);
    list = list.filter((p) => {
      const hay = `${p.name} ${p.subcategory} ${p.category}`.toLowerCase();
      return words.every((w) => hay.includes(w));
    });
  }
  res.json(list);
});

app.get('/api/products/:id', (req, res) => {
  const product = findProduct(req.params.id);
  if (!product) return res.status(404).json({ error: 'Product not found' });
  const similar = data.products
    .filter((p) => p.id !== product.id && p.subcategory === product.subcategory && p.stock > 0)
    .concat(data.products.filter((p) => p.id !== product.id && p.category === product.category && p.subcategory !== product.subcategory && p.stock > 0))
    .slice(0, 10);
  res.json({ ...product, similar });
});

app.get('/api/coupons', (req, res) => res.json(data.coupons.filter((c) => c.active)));

// =====================================================================
// Auth: phone + OTP (app) and email + password (website / admin)
// =====================================================================
const otps = new Map(); // phone -> { hash, expires, attempts, sentAt }
const hashOtp = (phone, otp) => crypto.createHash('sha256').update(`${phone}:${otp}`).digest('hex');

app.post('/api/auth/otp/send', h(async (req, res) => {
  const phone = String(req.body?.phone || '').replace(/\D/g, '').slice(-10);
  if (!isPhone(phone)) return res.status(400).json({ error: 'Enter a valid 10-digit mobile number' });
  const prev = otps.get(phone);
  if (prev && Date.now() - prev.sentAt < 30000) {
    return res.status(429).json({ error: 'Please wait 30 seconds before requesting another OTP' });
  }
  const devMode = !smsConfigured();
  if (devMode && process.env.NODE_ENV === 'production') {
    return res.status(500).json({ error: 'SMS is not configured on the server' });
  }
  const otp = String(crypto.randomInt(1000, 10000));
  otps.set(phone, { hash: hashOtp(phone, otp), expires: Date.now() + 5 * 60000, attempts: 0, sentAt: Date.now() });
  await sendOtpSms(phone, otp);
  // In development (no SMS provider) the OTP is returned so you can log in.
  res.json({ sent: true, ...(devMode ? { devOtp: otp } : {}) });
}));

app.post('/api/auth/otp/verify', (req, res) => {
  const phone = String(req.body?.phone || '').replace(/\D/g, '').slice(-10);
  const otp = String(req.body?.otp || '');
  const entry = otps.get(phone);
  if (!entry || entry.expires < Date.now()) return res.status(400).json({ error: 'OTP expired. Please request a new one' });
  if (entry.attempts >= 5) return res.status(429).json({ error: 'Too many wrong attempts. Request a new OTP' });
  if (entry.hash !== hashOtp(phone, otp)) {
    entry.attempts += 1;
    return res.status(400).json({ error: 'Incorrect OTP' });
  }
  otps.delete(phone);

  let user = data.users.find((u) => u.phone === phone);
  const isNew = !user;
  if (!user) {
    user = { id: nextId('user'), name: '', email: '', phone, role: 'customer', createdAt: new Date().toISOString() };
    data.users.push(user);
    save();
  }
  if (user.blocked) return res.status(403).json({ error: 'Your account is blocked' });
  res.json({ token: sign(user), user: publicUser(user), isNew: isNew || !user.name });
});

app.post('/api/auth/register', (req, res) => {
  const { name, email, password } = req.body || {};
  if (!name || !email || !password) return res.status(400).json({ error: 'Name, email and password are required' });
  if (password.length < 6) return res.status(400).json({ error: 'Password must be at least 6 characters' });
  const normalized = String(email).trim().toLowerCase();
  if (data.users.some((u) => u.email === normalized)) return res.status(409).json({ error: 'Email already registered' });
  const user = {
    id: nextId('user'), name: String(name).trim(), email: normalized, phone: '',
    passwordHash: bcrypt.hashSync(password, 10), role: 'customer', createdAt: new Date().toISOString(),
  };
  data.users.push(user);
  save();
  res.status(201).json({ token: sign(user), user: publicUser(user) });
});

app.post('/api/auth/login', (req, res) => {
  const { email, password } = req.body || {};
  const user = data.users.find((u) => u.email && u.email === String(email || '').trim().toLowerCase());
  if (!user || !user.passwordHash || !bcrypt.compareSync(password || '', user.passwordHash)) {
    return res.status(401).json({ error: 'Wrong email or password' });
  }
  res.json({ token: sign(user), user: publicUser(user) });
});

app.get('/api/auth/me', auth, (req, res) => res.json(publicUser(req.user)));

app.patch('/api/me', auth, (req, res) => {
  const { name, email } = req.body || {};
  if (name !== undefined) req.user.name = String(name).trim().slice(0, 60);
  if (email !== undefined) req.user.email = String(email).trim().toLowerCase().slice(0, 100);
  save();
  res.json(publicUser(req.user));
});

// =====================================================================
// Addresses
// =====================================================================
function cleanAddress(body) {
  const a = {
    label: ['Home', 'Work', 'Other'].includes(body.label) ? body.label : 'Home',
    receiverName: String(body.receiverName || '').trim().slice(0, 60),
    receiverPhone: String(body.receiverPhone || '').replace(/\D/g, '').slice(-10),
    house: String(body.house || '').trim().slice(0, 120),
    area: String(body.area || '').trim().slice(0, 200),
    landmark: String(body.landmark || '').trim().slice(0, 120),
    lat: typeof body.lat === 'number' ? body.lat : null,
    lng: typeof body.lng === 'number' ? body.lng : null,
  };
  if (!a.house || !a.area) return { error: 'House/flat and area are required' };
  if (!isPhone(a.receiverPhone)) return { error: 'Enter a valid 10-digit phone number' };
  if (a.lat !== null && !isServiceable(a.lat, a.lng)) return { error: "Sorry, we don't deliver to this location yet" };
  return { address: a };
}

app.get('/api/addresses', auth, (req, res) => {
  res.json(data.addresses.filter((a) => a.userId === req.user.id));
});

app.post('/api/addresses', auth, (req, res) => {
  const { address, error } = cleanAddress(req.body || {});
  if (error) return res.status(400).json({ error });
  const a = { id: nextId('address'), userId: req.user.id, ...address };
  data.addresses.push(a);
  save();
  res.status(201).json(a);
});

app.put('/api/addresses/:id', auth, (req, res) => {
  const a = data.addresses.find((x) => x.id === Number(req.params.id) && x.userId === req.user.id);
  if (!a) return res.status(404).json({ error: 'Address not found' });
  const { address, error } = cleanAddress(req.body || {});
  if (error) return res.status(400).json({ error });
  Object.assign(a, address);
  save();
  res.json(a);
});

app.delete('/api/addresses/:id', auth, (req, res) => {
  const idx = data.addresses.findIndex((x) => x.id === Number(req.params.id) && x.userId === req.user.id);
  if (idx === -1) return res.status(404).json({ error: 'Address not found' });
  data.addresses.splice(idx, 1);
  save();
  res.status(204).end();
});

// =====================================================================
// Cart quote & orders
// =====================================================================
app.post('/api/cart/quote', (req, res) => {
  const token = (req.headers.authorization || '').replace('Bearer ', '');
  const user = token ? userFromToken(token) : null;
  const { items, couponCode, tip } = req.body || {};
  const { errors, bill } = quote(items, { couponCode, tip, user });
  res.json({ bill, errors });
});

app.post('/api/orders', auth, h(async (req, res) => {
  expireUnpaid();
  const { items, addressId, couponCode, tip, instructions } = req.body || {};
  let { paymentMethod = 'cod' } = req.body || {};
  if (!['cod', 'online', 'upi'].includes(paymentMethod)) paymentMethod = 'cod';

  // Address: saved address (app) or free text (website).
  let address;
  if (addressId) {
    address = data.addresses.find((a) => a.id === Number(addressId) && a.userId === req.user.id);
    if (!address) return res.status(400).json({ error: 'Please choose a delivery address' });
    address = { ...address };
  } else if (req.body.address && isPhone(req.body.phone)) {
    address = { label: 'Other', receiverName: req.user.name, receiverPhone: req.body.phone, house: req.body.address, area: '', landmark: '', lat: null, lng: null };
  } else {
    return res.status(400).json({ error: 'Address and phone are required' });
  }

  const { lines, errors, bill } = quote(items, { couponCode, tip, user: req.user });
  if (!lines.length) return res.status(400).json({ error: 'Your cart is empty' });
  if (errors.length) return res.status(400).json({ error: errors[0].error, errors });
  if (bill.coupon.error) return res.status(400).json({ error: bill.coupon.error });

  lines.forEach((l) => (l.product.stock -= l.qty));
  const now = new Date().toISOString();
  const order = {
    id: nextId('order'),
    userId: req.user.id,
    items: lines.map(({ product, qty }) => ({
      productId: product.id, name: product.name, image: product.image, imageUrl: product.imageUrl,
      unit: product.unit, price: product.price, mrp: product.mrp, qty,
    })),
    bill,
    subtotal: bill.itemTotal,
    deliveryFee: bill.deliveryFee,
    total: bill.total,
    address,
    phone: address.receiverPhone,
    instructions: String(instructions || '').slice(0, 200),
    paymentMethod: paymentMethod === 'upi' ? 'cod' : paymentMethod, // "UPI on delivery" is collected by the rider
    paymentStatus: paymentMethod === 'online' ? 'pending' : 'cod_pending',
    status: 'payment_pending',
    statusHistory: [],
    riderId: null,
    autoProgress: true,
    rating: null,
    createdAt: now,
  };
  if (paymentMethod === 'online') order.statusHistory.push({ status: 'payment_pending', at: now, by: 'customer' });
  else setStatus(order, 'placed', 'customer');

  if (paymentMethod === 'online' && payments.razorpayEnabled()) {
    try {
      order.razorpayOrderId = await payments.createRazorpayOrder(order);
    } catch (e) {
      lines.forEach((l) => (l.product.stock += l.qty));
      return res.status(502).json({ error: e.message });
    }
  }
  data.orders.push(order);
  save();
  res.status(201).json(view(order));
}));

app.get('/api/orders', auth, (req, res) => {
  expireUnpaid();
  res.json(data.orders.filter((o) => o.userId === req.user.id).slice().reverse().map(view));
});

app.get('/api/orders/:id', auth, (req, res) => {
  const o = data.orders.find((x) => x.id === Number(req.params.id));
  if (!o || (o.userId !== req.user.id && req.user.role === 'customer')) return res.status(404).json({ error: 'Order not found' });
  res.json(view(o));
});

app.post('/api/orders/:id/cancel', auth, (req, res) => {
  const o = data.orders.find((x) => x.id === Number(req.params.id) && x.userId === req.user.id);
  if (!o) return res.status(404).json({ error: 'Order not found' });
  if (!['payment_pending', 'placed'].includes(o.status)) return res.status(400).json({ error: 'This order is already being packed and can no longer be cancelled' });
  setStatus(o, 'cancelled', 'customer');
  res.json(view(o));
});

// Payment didn't go through: switch to pay on delivery.
app.post('/api/orders/:id/switch-to-cod', auth, (req, res) => {
  const o = data.orders.find((x) => x.id === Number(req.params.id) && x.userId === req.user.id);
  if (!o || o.status !== 'payment_pending') return res.status(400).json({ error: 'Order can not be changed' });
  o.paymentMethod = 'cod';
  o.paymentStatus = 'cod_pending';
  setStatus(o, 'placed', 'customer');
  res.json(view(o));
});

app.post('/api/orders/:id/rate', auth, (req, res) => {
  const o = data.orders.find((x) => x.id === Number(req.params.id) && x.userId === req.user.id);
  if (!o) return res.status(404).json({ error: 'Order not found' });
  if (o.status !== 'delivered') return res.status(400).json({ error: 'You can rate after delivery' });
  const rating = Math.max(1, Math.min(5, Math.round(Number(req.body?.rating))));
  if (!rating) return res.status(400).json({ error: 'Choose a rating' });
  o.rating = { rating, comment: String(req.body?.comment || '').slice(0, 300), at: new Date().toISOString() };
  save();
  res.json(view(o));
});

// =====================================================================
// Payments
// =====================================================================
function payableOrder(req, res) {
  const o = data.orders.find((x) => x.id === Number(req.body?.orderId) && x.userId === req.user.id);
  if (!o) { res.status(404).json({ error: 'Order not found' }); return null; }
  if (o.status !== 'payment_pending') { res.status(400).json({ error: 'Order is not awaiting payment' }); return null; }
  return o;
}

app.post('/api/payments/verify', auth, (req, res) => {
  const o = payableOrder(req, res);
  if (!o) return;
  const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body;
  if (razorpay_order_id !== o.razorpayOrderId || !payments.verifySignature(razorpay_order_id, razorpay_payment_id, razorpay_signature)) {
    return res.status(400).json({ error: 'Payment verification failed' });
  }
  o.paymentStatus = 'paid';
  o.razorpayPaymentId = razorpay_payment_id;
  setStatus(o, 'placed', 'payment');
  res.json(view(o));
});

app.post('/api/payments/demo-confirm', auth, (req, res) => {
  if (payments.razorpayEnabled()) return res.status(400).json({ error: 'Demo payments are disabled' });
  const o = payableOrder(req, res);
  if (!o) return;
  o.paymentStatus = 'paid';
  o.razorpayPaymentId = 'demo_' + Date.now();
  setStatus(o, 'placed', 'payment');
  res.json(view(o));
});

// Pages loaded in the app's WebView.
app.get('/pay/:orderId', (req, res) => {
  const user = userFromToken(String(req.query.t || ''));
  const o = user && data.orders.find((x) => x.id === Number(req.params.orderId) && x.userId === user.id);
  if (!o) return res.status(404).send('Order not found');
  if (o.status !== 'payment_pending') return res.redirect(`/pay/result?status=${o.paymentStatus === 'paid' ? 'success' : 'failed'}&orderId=${o.id}`);
  res.send(payments.paymentPage({ order: o, user, token: req.query.t, storeName: data.settings.storeName }));
});

app.get('/pay/result', (req, res) => {
  const ok = req.query.status === 'success';
  res.send(`<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><body style="font-family:system-ui;text-align:center;padding-top:30vh">
    <div style="font-size:56px">${ok ? '✅' : '⚠️'}</div><h3>${ok ? 'Payment successful' : 'Payment not completed'}</h3></body>`);
});

// =====================================================================
// Delivery partner (rider)
// =====================================================================
app.get('/api/rider/orders', auth, role('rider'), (req, res) => {
  const mine = data.orders.filter((o) => o.riderId === req.user.id);
  const active = mine.filter((o) => ['packed', 'out_for_delivery'].includes(o.status));
  const done = mine.filter((o) => o.status === 'delivered').slice(-20).reverse();
  const today = new Date().toDateString();
  const deliveredToday = done.filter((o) => new Date(o.deliveredAt).toDateString() === today);
  res.json({
    online: !!req.user.online,
    active: active.map(view),
    completed: done.map(view),
    stats: {
      deliveredToday: deliveredToday.length,
      cashToCollect: active.filter((o) => o.paymentMethod === 'cod').reduce((t, o) => t + o.total, 0),
      tipsToday: deliveredToday.reduce((t, o) => t + (o.bill?.tip || 0), 0),
    },
  });
});

app.post('/api/rider/online', auth, role('rider'), (req, res) => {
  req.user.online = Boolean(req.body?.online);
  save();
  res.json({ online: req.user.online });
});

app.post('/api/rider/location', auth, role('rider'), (req, res) => {
  const { lat, lng } = req.body || {};
  if (typeof lat !== 'number' || typeof lng !== 'number') return res.status(400).json({ error: 'lat and lng required' });
  req.user.lat = lat;
  req.user.lng = lng;
  save();
  res.json({ ok: true });
});

app.post('/api/rider/orders/:id/status', auth, role('rider'), (req, res) => {
  const o = data.orders.find((x) => x.id === Number(req.params.id) && x.riderId === req.user.id);
  if (!o) return res.status(404).json({ error: 'Order not found' });
  const next = { packed: 'out_for_delivery', out_for_delivery: 'delivered' }[o.status];
  if (req.body?.status !== next) return res.status(400).json({ error: 'Invalid status change' });
  o.autoProgress = false;
  setStatus(o, next, 'rider');
  res.json(view(o));
});

// =====================================================================
// Admin
// =====================================================================
const admin = [auth, role('admin')];

function pickProduct(body) {
  const fields = ['name', 'category', 'subcategory', 'price', 'mrp', 'unit', 'image', 'imageUrl', 'stock', 'description', 'bestseller'];
  const out = {};
  for (const f of fields) if (body[f] !== undefined) out[f] = body[f];
  for (const n of ['price', 'mrp', 'stock']) if (out[n] !== undefined) out[n] = Number(out[n]);
  if (out.bestseller !== undefined) out.bestseller = Boolean(out.bestseller);
  return out;
}

app.post('/api/products', ...admin, (req, res) => {
  const f = pickProduct(req.body || {});
  if (!f.name || !f.category || !f.price) return res.status(400).json({ error: 'Name, category and price are required' });
  const cat = data.categories.find((c) => c.id === f.category);
  const product = {
    id: nextId('product'), image: '🛒', imageUrl: '', unit: '1 pc', stock: 0, description: '', bestseller: false,
    subcategory: cat?.subcategories[0] || '', mrp: f.price, ...f,
  };
  data.products.push(product);
  save();
  res.status(201).json(product);
});

app.put('/api/products/:id', ...admin, (req, res) => {
  const product = findProduct(req.params.id);
  if (!product) return res.status(404).json({ error: 'Product not found' });
  Object.assign(product, pickProduct(req.body || {}));
  save();
  res.json(product);
});

app.delete('/api/products/:id', ...admin, (req, res) => {
  const idx = data.products.findIndex((p) => p.id === Number(req.params.id));
  if (idx === -1) return res.status(404).json({ error: 'Product not found' });
  data.products.splice(idx, 1);
  save();
  res.status(204).end();
});

app.get('/api/admin/orders', ...admin, (req, res) => {
  expireUnpaid();
  const list = data.orders.map((o) => {
    const u = data.users.find((x) => x.id === o.userId);
    return { ...view(o), customer: u ? { name: u.name, email: u.email, phone: u.phone } : null };
  });
  res.json(list.reverse());
});

app.patch('/api/admin/orders/:id', ...admin, (req, res) => {
  const o = data.orders.find((x) => x.id === Number(req.params.id));
  if (!o) return res.status(404).json({ error: 'Order not found' });
  const { status, riderId } = req.body || {};
  if (riderId !== undefined) {
    const r = riderId ? data.users.find((u) => u.id === Number(riderId) && u.role === 'rider') : null;
    if (riderId && !r) return res.status(400).json({ error: 'Rider not found' });
    o.riderId = r ? r.id : null;
  }
  if (status !== undefined) {
    if (!STATUSES.includes(status)) return res.status(400).json({ error: 'Invalid status' });
    setStatus(o, status, 'admin');
  }
  o.autoProgress = false;
  save();
  res.json(view(o));
});

app.get('/api/admin/riders', ...admin, (req, res) => {
  res.json(data.users.filter((u) => u.role === 'rider').map(publicUser));
});

app.post('/api/admin/riders', ...admin, (req, res) => {
  const name = String(req.body?.name || '').trim();
  const phone = String(req.body?.phone || '').replace(/\D/g, '').slice(-10);
  if (!name || !isPhone(phone)) return res.status(400).json({ error: 'Name and a valid phone are required' });
  const existing = data.users.find((u) => u.phone === phone);
  if (existing) {
    if (existing.role === 'admin') return res.status(400).json({ error: 'That number belongs to an admin' });
    existing.role = 'rider';
    existing.name = existing.name || name;
    save();
    return res.json(publicUser(existing));
  }
  const r = { id: nextId('user'), name, phone, email: '', role: 'rider', online: false, lat: null, lng: null, createdAt: new Date().toISOString() };
  data.users.push(r);
  save();
  res.status(201).json(publicUser(r));
});

app.get('/api/admin/coupons', ...admin, (req, res) => res.json(data.coupons));
app.put('/api/admin/coupons/:code', ...admin, (req, res) => {
  const code = req.params.code.toUpperCase();
  const b = req.body || {};
  let c = data.coupons.find((x) => x.code === code);
  if (!c) { c = { code }; data.coupons.push(c); }
  Object.assign(c, {
    description: String(b.description ?? c.description ?? ''),
    type: ['flat', 'percent', 'free_delivery'].includes(b.type) ? b.type : c.type || 'flat',
    value: Number(b.value ?? c.value ?? 0),
    maxDiscount: b.maxDiscount !== undefined ? Number(b.maxDiscount) : c.maxDiscount,
    minOrder: Number(b.minOrder ?? c.minOrder ?? 0),
    firstOrderOnly: Boolean(b.firstOrderOnly ?? c.firstOrderOnly),
    active: b.active !== undefined ? Boolean(b.active) : c.active ?? true,
  });
  save();
  res.json(c);
});

app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).json({ error: err.message || 'Something went wrong' });
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`FreshCart API running on http://localhost:${PORT}`);
  console.log(payments.razorpayEnabled() ? '💳 Razorpay payments enabled' : '💳 Razorpay keys not set – using demo payment page');
  console.log(smsConfigured() ? '📱 SMS OTP enabled' : '📱 SMS not configured – OTPs print here and show in the app (dev only)');
  simulator.start();
});
