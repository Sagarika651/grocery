// Razorpay online payments. Without keys, a clearly-labelled demo payment page is used instead.
const crypto = require('crypto');

const KEY_ID = () => process.env.RAZORPAY_KEY_ID;
const KEY_SECRET = () => process.env.RAZORPAY_KEY_SECRET;
const razorpayEnabled = () => Boolean(KEY_ID() && KEY_SECRET());

async function createRazorpayOrder(order) {
  const res = await fetch('https://api.razorpay.com/v1/orders', {
    method: 'POST',
    headers: {
      Authorization: 'Basic ' + Buffer.from(`${KEY_ID()}:${KEY_SECRET()}`).toString('base64'),
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ amount: order.total * 100, currency: 'INR', receipt: `order_${order.id}` }),
  });
  const body = await res.json();
  if (!res.ok) throw new Error(body?.error?.description || 'Could not start payment');
  return body.id;
}

function verifySignature(razorpayOrderId, paymentId, signature) {
  const expected = crypto.createHmac('sha256', KEY_SECRET()).update(`${razorpayOrderId}|${paymentId}`).digest('hex');
  const given = String(signature || '');
  return given.length === expected.length && crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(given));
}

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// HTML page opened inside the app's WebView.
function paymentPage({ order, user, token, storeName }) {
  const style = `
    body{font-family:system-ui,-apple-system,Roboto,sans-serif;margin:0;background:#FAF6F0;display:flex;align-items:center;justify-content:center;min-height:100vh}
    .box{background:#fff;border-radius:16px;padding:28px;width:88%;max-width:380px;text-align:center;box-shadow:0 4px 24px rgba(0,0,0,.08)}
    h2{margin:0 0 6px} .amt{font-size:34px;font-weight:800;margin:16px 0}
    button{width:100%;padding:15px;border:none;border-radius:10px;font-size:16px;font-weight:700;margin-top:10px}
    .pay{background:#0E6E6A;color:#fff}.fail{background:#FDE9EC;color:#D7263D}.muted{color:#6b6b6b;font-size:14px}
    .tag{display:inline-block;background:#fff4d6;color:#8a6100;border-radius:6px;padding:4px 8px;font-size:12px;font-weight:700}`;
  const head = `<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><title>Pay</title><style>${style}</style></head><body>`;
  const result = (status) => `/pay/result?status=${status}&orderId=${order.id}`;

  if (!razorpayEnabled()) {
    return `${head}<div class="box">
      <span class="tag">DEMO PAYMENT – no money is charged</span>
      <h2 style="margin-top:14px">${esc(storeName)}</h2><div class="muted">Order #${order.id}</div>
      <div class="amt">₹${order.total}</div>
      <button class="pay" id="ok">Pay ₹${order.total}</button>
      <button class="fail" onclick="location='${result('cancelled')}'">Cancel payment</button>
      <p class="muted">Add your Razorpay keys on the server to accept real UPI, card and netbanking payments.</p>
    </div><script>
      document.getElementById('ok').onclick = async function(){
        this.disabled = true; this.textContent = 'Processing…';
        const r = await fetch('/api/payments/demo-confirm',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer ${esc(token)}'},body:JSON.stringify({orderId:${order.id}})});
        location = r.ok ? '${result('success')}' : '${result('failed')}';
      };
    </script></body></html>`;
  }

  return `${head}<div class="box"><h2>${esc(storeName)}</h2><div class="muted">Order #${order.id}</div>
    <div class="amt">₹${order.total}</div><div class="muted" id="msg">Opening secure payment…</div>
    <button class="pay" id="retry" style="display:none">Try again</button></div>
    <script src="https://checkout.razorpay.com/v1/checkout.js"></script>
    <script>
      function open(){
        const rzp = new Razorpay({
          key: ${JSON.stringify(KEY_ID())},
          order_id: ${JSON.stringify(order.razorpayOrderId)},
          amount: ${order.total * 100}, currency: 'INR',
          name: ${JSON.stringify(storeName)}, description: 'Order #${order.id}',
          prefill: { name: ${JSON.stringify(user.name || '')}, contact: ${JSON.stringify(user.phone || '')}, email: ${JSON.stringify(user.email || '')} },
          theme: { color: '#0E6E6A' },
          handler: async function(resp){
            document.getElementById('msg').textContent = 'Confirming payment…';
            const r = await fetch('/api/payments/verify',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer ${esc(token)}'},
              body:JSON.stringify(Object.assign({orderId:${order.id}},resp))});
            location = r.ok ? '${result('success')}' : '${result('failed')}';
          },
          modal: { ondismiss: function(){ location = '${result('cancelled')}'; } }
        });
        rzp.on('payment.failed', function(){ /* Razorpay lets the user retry inside the sheet */ });
        rzp.open();
      }
      open();
    </script></body></html>`;
}

module.exports = { razorpayEnabled, createRazorpayOrder, verifySignature, paymentPage };
