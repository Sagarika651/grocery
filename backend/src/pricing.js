// One place that calculates the bill, used by both the cart preview and order placement,
// so the amount the customer sees is exactly what they are charged.
const { data } = require('./db');

function applyCoupon(code, itemTotal, deliveryFee, user) {
  if (!code) return { code: null, discount: 0, deliveryWaived: false };
  const c = data.coupons.find((x) => x.code === String(code).trim().toUpperCase() && x.active);
  if (!c) return { code, discount: 0, error: 'Invalid coupon code' };
  if (itemTotal < (c.minOrder || 0)) {
    return { code: c.code, discount: 0, error: `Add items worth ₹${c.minOrder - itemTotal} more to use ${c.code}` };
  }
  if (c.firstOrderOnly && user) {
    const hasOrder = data.orders.some((o) => o.userId === user.id && !['cancelled', 'payment_pending'].includes(o.status));
    if (hasOrder) return { code: c.code, discount: 0, error: `${c.code} is only valid on your first order` };
  }
  if (c.type === 'flat') return { code: c.code, discount: Math.min(c.value, itemTotal), description: c.description };
  if (c.type === 'percent') {
    const d = Math.round((itemTotal * c.value) / 100);
    return { code: c.code, discount: Math.min(d, c.maxDiscount || d), description: c.description };
  }
  if (c.type === 'free_delivery') {
    if (deliveryFee === 0) return { code: c.code, discount: 0, error: 'Delivery is already free on this order' };
    return { code: c.code, discount: deliveryFee, deliveryWaived: true, description: c.description };
  }
  return { code: c.code, discount: 0, error: 'Coupon not applicable' };
}

/**
 * items: [{ productId, qty }]
 * returns { lines, errors, bill }
 */
function quote(items, { couponCode, tip, user } = {}) {
  const s = data.settings;
  const lines = [];
  const errors = [];

  for (const { productId, qty } of items || []) {
    const product = data.products.find((p) => p.id === Number(productId));
    const quantity = Math.floor(Number(qty));
    if (!product) { errors.push({ productId, error: 'This item is no longer available' }); continue; }
    if (!(quantity >= 1)) continue;
    if (product.stock < quantity) {
      errors.push({ productId: product.id, error: product.stock === 0 ? `${product.name} is out of stock` : `Only ${product.stock} left of ${product.name}` });
    }
    lines.push({ product, qty: quantity });
  }

  const itemTotal = lines.reduce((t, l) => t + l.product.price * l.qty, 0);
  const mrpTotal = lines.reduce((t, l) => t + l.product.mrp * l.qty, 0);
  const deliveryFee = itemTotal === 0 || itemTotal >= s.freeDeliveryAbove ? 0 : s.deliveryFee;
  const handlingFee = itemTotal > 0 ? s.handlingFee : 0;
  const smallCartFee = itemTotal > 0 && itemTotal < s.smallCartBelow ? s.smallCartFee : 0;
  const tipAmount = Math.max(0, Math.min(500, Math.floor(Number(tip) || 0)));
  const coupon = applyCoupon(couponCode, itemTotal, deliveryFee, user);
  const couponDiscount = coupon.error ? 0 : coupon.discount;

  const total = Math.max(0, itemTotal + deliveryFee + handlingFee + smallCartFee + tipAmount - couponDiscount);
  const bill = {
    itemCount: lines.reduce((t, l) => t + l.qty, 0),
    mrpTotal,
    itemTotal,
    productSavings: mrpTotal - itemTotal,
    deliveryFee,
    freeDeliveryAbove: s.freeDeliveryAbove,
    handlingFee,
    smallCartFee,
    tip: tipAmount,
    coupon,
    couponDiscount,
    total,
    totalSavings: mrpTotal - itemTotal + couponDiscount,
  };
  return { lines, errors, bill };
}

module.exports = { quote };
