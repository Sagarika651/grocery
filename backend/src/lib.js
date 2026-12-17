const jwt = require('jsonwebtoken');
const { data } = require('./db');

const JWT_SECRET = process.env.JWT_SECRET || 'change-this-secret-in-production';
if (process.env.NODE_ENV === 'production' && !process.env.JWT_SECRET) {
  console.warn('⚠️  JWT_SECRET is not set. Set it to a long random string before going live.');
}

const publicUser = ({ passwordHash, ...u }) => u;
const sign = (u) => jwt.sign({ id: u.id, role: u.role }, JWT_SECRET, { expiresIn: '60d' });

function userFromToken(token) {
  try {
    const { id } = jwt.verify(token, JWT_SECRET);
    return data.users.find((u) => u.id === id) || null;
  } catch {
    return null;
  }
}

function auth(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  const user = token && userFromToken(token);
  if (!user) return res.status(401).json({ error: 'Please log in again' });
  if (user.blocked) return res.status(403).json({ error: 'Your account is blocked' });
  req.user = user;
  next();
}

const role = (...roles) => (req, res, next) =>
  roles.includes(req.user?.role) ? next() : res.status(403).json({ error: 'Not allowed' });

// Distance between two coordinates in km (haversine).
function distanceKm(lat1, lng1, lat2, lng2) {
  if ([lat1, lng1, lat2, lng2].some((v) => typeof v !== 'number')) return null;
  const R = 6371;
  const toRad = (d) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}

function isServiceable(lat, lng) {
  const s = data.settings;
  if (!s.serviceRadiusKm) return true;
  const d = distanceKm(s.storeLat, s.storeLng, lat, lng);
  return d === null ? true : d <= s.serviceRadiusKm;
}

const isPhone = (p) => /^[6-9]\d{9}$/.test(String(p || ''));

module.exports = { JWT_SECRET, publicUser, sign, userFromToken, auth, role, distanceKm, isServiceable, isPhone };
