// Shared order helpers used by customer, rider, admin and the delivery simulator.
const { data, save } = require('./db');
const { distanceKm } = require('./lib');

const STATUSES = ['payment_pending', 'placed', 'packed', 'out_for_delivery', 'delivered', 'cancelled'];
const PAYMENT_TIMEOUT_MIN = 15;

function setStatus(order, status, by = 'system') {
  if (order.status === status) return;
  order.status = status;
  order.statusHistory.push({ status, at: new Date().toISOString(), by });

  if (status === 'placed') {
    const s = data.settings;
    const km = order.address ? distanceKm(s.storeLat, s.storeLng, order.address.lat, order.address.lng) : null;
    const extra = km && km > 2 ? Math.min(20, Math.round((km - 2) * 2)) : 0;
    order.etaAt = new Date(Date.now() + (s.etaMinutes + extra) * 60000).toISOString();
  }
  if (status === 'delivered') {
    order.deliveredAt = new Date().toISOString();
    if (order.paymentMethod === 'cod') order.paymentStatus = 'paid';
  }
  if (status === 'cancelled') {
    // Put items back on the shelf.
    for (const i of order.items) {
      const p = data.products.find((x) => x.id === i.productId);
      if (p) p.stock += i.qty;
    }
    if (order.paymentStatus === 'paid') order.paymentStatus = 'refund_pending';
    else if (order.paymentStatus === 'pending') order.paymentStatus = 'failed';
  }
  save();
}

function riderInfo(riderId) {
  const r = data.users.find((u) => u.id === riderId);
  return r ? { id: r.id, name: r.name, phone: r.phone, lat: r.lat, lng: r.lng } : null;
}

// What a customer (or rider) sees.
function view(order) {
  return { ...order, rider: order.riderId ? riderInfo(order.riderId) : null };
}

// Cancel online orders that were never paid.
function expireUnpaid() {
  const cutoff = Date.now() - PAYMENT_TIMEOUT_MIN * 60000;
  for (const o of data.orders) {
    if (o.status === 'payment_pending' && new Date(o.createdAt).getTime() < cutoff) setStatus(o, 'cancelled', 'payment_timeout');
  }
}

function pickRider() {
  const riders = data.users.filter((u) => u.role === 'rider' && u.online && !u.blocked);
  if (!riders.length) return null;
  // Least busy rider first.
  const load = (r) => data.orders.filter((o) => o.riderId === r.id && ['packed', 'out_for_delivery'].includes(o.status)).length;
  return riders.sort((a, b) => load(a) - load(b))[0];
}

module.exports = { STATUSES, setStatus, view, expireUnpaid, pickRider, riderInfo };
