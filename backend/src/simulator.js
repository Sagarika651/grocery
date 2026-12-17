// Demo helper: moves orders through packed → out for delivery → delivered automatically,
// so you can watch live tracking without a real store team. Turn off with SIMULATE_DELIVERY=false.
// Any manual update by the admin or a rider stops the simulation for that order.
const { data, save } = require('./db');
const { setStatus, pickRider } = require('./orders');

const PACK_AFTER_SEC = 40;
const DISPATCH_AFTER_SEC = 100;
const DELIVER_AFTER_SEC = 420;

function tick() {
  const now = Date.now();
  for (const o of data.orders) {
    if (!o.autoProgress) continue;
    const placed = o.statusHistory.find((h) => h.status === 'placed');
    if (!placed) continue;
    const age = (now - new Date(placed.at).getTime()) / 1000;

    if (o.status === 'placed' && age >= PACK_AFTER_SEC) setStatus(o, 'packed', 'simulator');
    if (o.status === 'packed' && age >= DISPATCH_AFTER_SEC) {
      if (!o.riderId) o.riderId = pickRider()?.id || null;
      setStatus(o, 'out_for_delivery', 'simulator');
    }
    if (o.status === 'out_for_delivery' && age >= DELIVER_AFTER_SEC) setStatus(o, 'delivered', 'simulator');

    // Move the rider dot toward the customer while out for delivery.
    if (o.status === 'out_for_delivery' && o.riderId && o.address?.lat != null) {
      const r = data.users.find((u) => u.id === o.riderId);
      const s = data.settings;
      const t = Math.min(1, (age - DISPATCH_AFTER_SEC) / (DELIVER_AFTER_SEC - DISPATCH_AFTER_SEC));
      if (r) {
        r.lat = s.storeLat + (o.address.lat - s.storeLat) * t;
        r.lng = s.storeLng + (o.address.lng - s.storeLng) * t;
        save();
      }
    }
  }
}

function start() {
  if (process.env.SIMULATE_DELIVERY === 'false') return;
  setInterval(tick, 5000).unref();
  console.log('🛵 Delivery simulator on (set SIMULATE_DELIVERY=false to turn off)');
}

module.exports = { start };
