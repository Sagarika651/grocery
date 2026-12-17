// Tiny JSON-file database: no setup needed. Swap for MongoDB/Postgres when you outgrow it.
const fs = require('fs');
const path = require('path');
const bcrypt = require('bcryptjs');
const seed = require('./seed');

const DATA_DIR = process.env.DATA_DIR || path.join(__dirname, '..', 'data');
const DB_FILE = path.join(DATA_DIR, 'db.json');

function freshData() {
  const now = new Date().toISOString();
  return {
    settings: seed.settings,
    categories: seed.categories,
    products: seed.products,
    banners: seed.banners,
    coupons: seed.coupons,
    users: [
      {
        id: 1, name: 'Store Admin', email: 'admin@freshcart.com', phone: '9000000000',
        passwordHash: bcrypt.hashSync('admin123', 10), role: 'admin', createdAt: now,
      },
      {
        id: 2, name: 'Ramesh Kumar', email: '', phone: '9000000001',
        role: 'rider', online: true, lat: null, lng: null, createdAt: now,
      },
    ],
    addresses: [],
    orders: [],
    counters: { user: 2, product: seed.products.length, order: 1000, address: 0 },
  };
}

function load() {
  if (!fs.existsSync(DB_FILE)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    const d = freshData();
    fs.writeFileSync(DB_FILE, JSON.stringify(d, null, 2));
    return d;
  }
  const d = JSON.parse(fs.readFileSync(DB_FILE, 'utf8'));
  // Fill in any collections added in newer versions.
  const fresh = freshData();
  for (const k of Object.keys(fresh)) if (!(k in d)) d[k] = fresh[k];
  for (const k of Object.keys(fresh.counters)) if (!(k in d.counters)) d.counters[k] = 0;
  return d;
}

const data = load();

let saveTimer = null;
function save() {
  // Debounced so bursts of writes hit the disk once.
  clearTimeout(saveTimer);
  saveTimer = setTimeout(flush, 50);
}
function flush() {
  const tmp = DB_FILE + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(data, null, 2));
  fs.renameSync(tmp, DB_FILE);
}
process.on('exit', () => { if (saveTimer) flush(); });
process.on('SIGINT', () => process.exit(0));
process.on('SIGTERM', () => process.exit(0));

function nextId(kind) {
  data.counters[kind] = (data.counters[kind] || 0) + 1;
  return data.counters[kind];
}

if (require.main === module && process.argv.includes('--reset')) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.writeFileSync(DB_FILE, JSON.stringify(freshData(), null, 2));
  saveTimer = null;
  console.log('Database reset with seed data.');
}

module.exports = { data, save, nextId };
