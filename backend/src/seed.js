// Starter data. Edit freely, then run `npm run reset-db` to reload it.

const categories = [
  { id: 'fruits-veg', name: 'Fruits & Vegetables', icon: '🥦', color: '#E6F4EC', subcategories: ['Fresh Fruits', 'Fresh Vegetables', 'Leafy & Herbs', 'Exotics'] },
  { id: 'dairy', name: 'Dairy, Bread & Eggs', icon: '🥛', color: '#E8F1F8', subcategories: ['Milk', 'Curd & Paneer', 'Butter & Cheese', 'Bread & Eggs'] },
  { id: 'staples', name: 'Atta, Rice & Dal', icon: '🌾', color: '#FBF0DE', subcategories: ['Atta & Flours', 'Rice', 'Dals & Pulses', 'Oils & Ghee'] },
  { id: 'munchies', name: 'Snacks & Munchies', icon: '🍿', color: '#FFEDE3', subcategories: ['Chips & Crisps', 'Namkeen', 'Biscuits & Cookies'] },
  { id: 'sweet', name: 'Sweet Tooth', icon: '🍫', color: '#FBE8EE', subcategories: ['Chocolates', 'Ice Creams', 'Indian Sweets'] },
  { id: 'drinks', name: 'Cold Drinks & Juices', icon: '🥤', color: '#E2F4F2', subcategories: ['Soft Drinks', 'Juices', 'Energy Drinks', 'Water'] },
  { id: 'tea-coffee', name: 'Tea, Coffee & More', icon: '☕', color: '#F3ECE4', subcategories: ['Tea', 'Coffee', 'Health Drinks'] },
  { id: 'instant', name: 'Instant & Frozen Food', icon: '🍜', color: '#FFF3D9', subcategories: ['Noodles & Pasta', 'Ready to Eat', 'Frozen Snacks'] },
  { id: 'cleaning', name: 'Cleaning Essentials', icon: '🧽', color: '#ECEEF9', subcategories: ['Detergents', 'Dishwash', 'Floor & Toilet'] },
  { id: 'personal', name: 'Personal Care', icon: '🧴', color: '#F3EAF7', subcategories: ['Bath & Body', 'Hair Care', 'Oral Care'] },
  { id: 'baby', name: 'Baby Care', icon: '🍼', color: '#FCEBF1', subcategories: ['Diapers & Wipes', 'Baby Food'] },
  { id: 'pet', name: 'Pet Care', icon: '🐾', color: '#EAF3EA', subcategories: ['Dog Food', 'Cat Food'] },
];

// [name, subcategory, price, mrp, unit, emoji, bestseller]
const raw = {
  'fruits-veg': [
    ['Banana Robusta', 'Fresh Fruits', 49, 62, '6 pcs', '🍌', 1],
    ['Shimla Apple', 'Fresh Fruits', 159, 199, '4 pcs (500-600 g)', '🍎', 1],
    ['Pomegranate', 'Fresh Fruits', 119, 150, '3 pcs', '🍎'],
    ['Green Grapes', 'Fresh Fruits', 79, 99, '500 g', '🍇'],
    ['Watermelon', 'Fresh Fruits', 69, 85, '1 pc (1.8-2.5 kg)', '🍉'],
    ['Tomato Hybrid', 'Fresh Vegetables', 29, 39, '500 g', '🍅', 1],
    ['Onion', 'Fresh Vegetables', 35, 45, '1 kg', '🧅', 1],
    ['Potato', 'Fresh Vegetables', 32, 40, '1 kg', '🥔', 1],
    ['Carrot (Orange)', 'Fresh Vegetables', 39, 49, '500 g', '🥕'],
    ['Cucumber', 'Fresh Vegetables', 25, 32, '500 g', '🥒'],
    ['Coriander Leaves', 'Leafy & Herbs', 12, 18, '100 g', '🌿', 1],
    ['Spinach (Palak)', 'Leafy & Herbs', 22, 30, '250 g', '🥬'],
    ['Green Chilli', 'Leafy & Herbs', 10, 15, '100 g', '🌶️'],
    ['Ginger', 'Leafy & Herbs', 24, 30, '200 g', '🫚'],
    ['Avocado (Imported)', 'Exotics', 149, 199, '1 pc', '🥑'],
    ['Broccoli', 'Exotics', 59, 79, '1 pc (250 g)', '🥦'],
    ['Blueberries', 'Exotics', 249, 299, '125 g', '🫐'],
  ],
  dairy: [
    ['Toned Milk', 'Milk', 28, 28, '500 ml', '🥛', 1],
    ['Full Cream Milk', 'Milk', 35, 35, '500 ml', '🥛'],
    ['Oat Milk', 'Milk', 199, 240, '1 L', '🥛'],
    ['Fresh Curd', 'Curd & Paneer', 35, 40, '400 g', '🥣', 1],
    ['Malai Paneer', 'Curd & Paneer', 89, 100, '200 g', '🧀', 1],
    ['Greek Yogurt', 'Curd & Paneer', 60, 70, '100 g', '🥣'],
    ['Salted Butter', 'Butter & Cheese', 58, 60, '100 g', '🧈', 1],
    ['Cheese Slices', 'Butter & Cheese', 145, 160, '10 slices', '🧀'],
    ['Mozzarella Block', 'Butter & Cheese', 210, 245, '200 g', '🧀'],
    ['Brown Bread', 'Bread & Eggs', 50, 55, '400 g', '🍞', 1],
    ['White Bread', 'Bread & Eggs', 40, 45, '400 g', '🍞'],
    ['Farm Eggs', 'Bread & Eggs', 84, 96, '12 pcs', '🥚', 1],
    ['Butter Croissant', 'Bread & Eggs', 79, 99, '2 pcs', '🥐'],
  ],
  staples: [
    ['Whole Wheat Atta', 'Atta & Flours', 279, 340, '5 kg', '🌾', 1],
    ['Besan', 'Atta & Flours', 69, 85, '500 g', '🌾'],
    ['Basmati Rice', 'Rice', 189, 245, '1 kg', '🍚', 1],
    ['Sona Masoori Rice', 'Rice', 349, 420, '5 kg', '🍚'],
    ['Toor Dal', 'Dals & Pulses', 159, 190, '1 kg', '🫘', 1],
    ['Moong Dal', 'Dals & Pulses', 139, 165, '1 kg', '🫘'],
    ['Kabuli Chana', 'Dals & Pulses', 99, 120, '500 g', '🫘'],
    ['Sunflower Oil', 'Oils & Ghee', 149, 185, '1 L', '🫗', 1],
    ['Mustard Oil', 'Oils & Ghee', 169, 199, '1 L', '🫗'],
    ['Cow Ghee', 'Oils & Ghee', 299, 340, '500 ml', '🫙'],
  ],
  munchies: [
    ['Classic Salted Chips', 'Chips & Crisps', 20, 20, '52 g', '🥔', 1],
    ['Masala Potato Chips', 'Chips & Crisps', 20, 20, '52 g', '🥔'],
    ['Nachos Cheese', 'Chips & Crisps', 50, 60, '150 g', '🌮'],
    ['Aloo Bhujia', 'Namkeen', 55, 65, '200 g', '🥨', 1],
    ['Roasted Peanuts', 'Namkeen', 60, 70, '200 g', '🥜'],
    ['Khakhra Methi', 'Namkeen', 75, 90, '200 g', '🫓'],
    ['Choco Chip Cookies', 'Biscuits & Cookies', 40, 45, '200 g', '🍪', 1],
    ['Digestive Biscuits', 'Biscuits & Cookies', 70, 80, '250 g', '🍪'],
    ['Cream Biscuits', 'Biscuits & Cookies', 30, 30, '120 g', '🍪'],
  ],
  sweet: [
    ['Dark Chocolate 70%', 'Chocolates', 99, 120, '100 g', '🍫', 1],
    ['Milk Chocolate Bar', 'Chocolates', 45, 50, '50 g', '🍫'],
    ['Vanilla Ice Cream Tub', 'Ice Creams', 149, 180, '700 ml', '🍨', 1],
    ['Chocolate Cone', 'Ice Creams', 40, 45, '1 pc', '🍦'],
    ['Kaju Katli', 'Indian Sweets', 249, 299, '250 g', '🍬'],
    ['Gulab Jamun Tin', 'Indian Sweets', 160, 190, '1 kg', '🍮'],
  ],
  drinks: [
    ['Cola', 'Soft Drinks', 40, 40, '750 ml', '🥤', 1],
    ['Lemon Soda', 'Soft Drinks', 20, 20, '250 ml', '🍋'],
    ['Orange Juice', 'Juices', 110, 130, '1 L', '🧃', 1],
    ['Mixed Fruit Juice', 'Juices', 99, 120, '1 L', '🧃'],
    ['Coconut Water', 'Juices', 55, 60, '200 ml', '🥥'],
    ['Energy Drink', 'Energy Drinks', 115, 125, '250 ml', '⚡'],
    ['Mineral Water', 'Water', 20, 20, '1 L', '💧', 1],
  ],
  'tea-coffee': [
    ['Premium Tea Leaves', 'Tea', 145, 170, '250 g', '🍵', 1],
    ['Green Tea Bags', 'Tea', 149, 180, '25 bags', '🍵'],
    ['Instant Coffee', 'Coffee', 199, 230, '50 g', '☕', 1],
    ['Filter Coffee Powder', 'Coffee', 210, 240, '200 g', '☕'],
    ['Chocolate Health Drink', 'Health Drinks', 249, 280, '500 g', '🥤'],
  ],
  instant: [
    ['Masala Instant Noodles', 'Noodles & Pasta', 56, 60, '4 x 70 g', '🍜', 1],
    ['Penne Pasta', 'Noodles & Pasta', 89, 110, '500 g', '🍝'],
    ['Ready to Eat Dal Makhani', 'Ready to Eat', 99, 125, '300 g', '🍛'],
    ['Instant Poha', 'Ready to Eat', 45, 55, '80 g', '🥣'],
    ['Frozen French Fries', 'Frozen Snacks', 99, 130, '420 g', '🍟', 1],
    ['Veg Momos', 'Frozen Snacks', 120, 150, '10 pcs', '🥟'],
  ],
  cleaning: [
    ['Detergent Powder', 'Detergents', 199, 240, '2 kg', '🧺', 1],
    ['Liquid Detergent', 'Detergents', 229, 280, '1 L', '🧴'],
    ['Dishwash Liquid', 'Dishwash', 99, 115, '500 ml', '🧴', 1],
    ['Dishwash Bar', 'Dishwash', 30, 35, '3 x 140 g', '🧼'],
    ['Floor Cleaner', 'Floor & Toilet', 179, 210, '1 L', '🧹'],
    ['Toilet Cleaner', 'Floor & Toilet', 99, 120, '500 ml', '🚽'],
  ],
  personal: [
    ['Bath Soap Pack', 'Bath & Body', 120, 140, '4 x 100 g', '🧼', 1],
    ['Body Wash', 'Bath & Body', 199, 249, '250 ml', '🧴'],
    ['Anti-Dandruff Shampoo', 'Hair Care', 179, 210, '180 ml', '🧴'],
    ['Coconut Hair Oil', 'Hair Care', 99, 115, '200 ml', '🥥'],
    ['Toothpaste', 'Oral Care', 95, 110, '150 g', '🪥', 1],
    ['Toothbrush Soft', 'Oral Care', 40, 50, '2 pcs', '🪥'],
  ],
  baby: [
    ['Baby Diapers (M)', 'Diapers & Wipes', 649, 799, '56 pcs', '👶', 1],
    ['Baby Wipes', 'Diapers & Wipes', 99, 130, '72 pcs', '🧻'],
    ['Baby Cereal Rice', 'Baby Food', 220, 250, '300 g', '🍼'],
  ],
  pet: [
    ['Adult Dog Food', 'Dog Food', 599, 699, '3 kg', '🐕', 1],
    ['Dog Treats', 'Dog Food', 149, 180, '200 g', '🦴'],
    ['Cat Food Ocean Fish', 'Cat Food', 399, 460, '1.2 kg', '🐈'],
  ],
};

let nextId = 1;
const products = [];
for (const [category, list] of Object.entries(raw)) {
  for (const [name, subcategory, price, mrp, unit, image, bestseller] of list) {
    products.push({
      id: nextId++,
      name,
      category,
      subcategory,
      price,
      mrp,
      unit,
      image, // emoji fallback
      imageUrl: '', // set a real photo URL from the admin dashboard
      stock: 50,
      bestseller: Boolean(bestseller),
      description: `${name} – ${unit}. Quality checked and delivered fresh to your door.`,
    });
  }
}

const banners = [
  { id: 1, title: 'Get ₹50 OFF', subtitle: 'On your first order above ₹199', code: 'WELCOME50', colors: ['#0A4F4C', '#14968E'], emoji: '🎉' },
  { id: 2, title: 'Fresh fruits & veggies', subtitle: 'Farm fresh, every morning', category: 'fruits-veg', colors: ['#FF6A3D', '#FFA062'], emoji: '🥕' },
  { id: 3, title: 'Flat 10% OFF', subtitle: 'Use SAVE10 on orders above ₹499', code: 'SAVE10', colors: ['#9C2F5B', '#D2557F'], emoji: '💝' },
  { id: 4, title: 'Free delivery', subtitle: 'Use FREEDEL on any order', code: 'FREEDEL', colors: ['#C77700', '#F2B33D'], emoji: '🛵' },
];

const coupons = [
  { code: 'WELCOME50', description: '₹50 off on your first order above ₹199', type: 'flat', value: 50, minOrder: 199, firstOrderOnly: true, active: true },
  { code: 'SAVE10', description: '10% off up to ₹100 on orders above ₹499', type: 'percent', value: 10, maxDiscount: 100, minOrder: 499, active: true },
  { code: 'FREEDEL', description: 'Free delivery on any order', type: 'free_delivery', value: 0, minOrder: 0, active: true },
];

const settings = {
  storeName: 'FreshCart',
  etaMinutes: 10, // shown as "Delivery in X minutes"
  deliveryFee: 30,
  freeDeliveryAbove: 199,
  handlingFee: 4,
  smallCartFee: 20,
  smallCartBelow: 99,
  // Store location: set these and serviceRadiusKm > 0 to only accept addresses nearby.
  storeLat: 28.6139,
  storeLng: 77.209,
  serviceRadiusKm: 0, // 0 = deliver everywhere
};

module.exports = { categories, products, banners, coupons, settings };
