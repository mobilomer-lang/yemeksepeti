import express from "express";
import { createServer as createViteServer } from "vite";
import path from "path";
import cors from "cors";
import { Server } from "socket.io";
import http from "http";
import dotenv from "dotenv";
import multer from "multer";
import fs from "fs";
import { GoogleGenAI } from "@google/genai";
import { db } from "./src/db/index";
import { hashPassword, comparePassword, generateToken, verifyToken } from "./src/db/authUtils";

dotenv.config();

// Ensure upload directories exist
const uploadDir = path.join(process.cwd(), "public", "uploads");
const restaurantDir = path.join(uploadDir, "restaurants");
const menuDir = path.join(uploadDir, "menu");

[uploadDir, restaurantDir, menuDir].forEach(dir => {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
});

// Multer config
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const type = req.body.type || 'general';
    const dest = type === 'restaurant' ? restaurantDir : type === 'menu' ? menuDir : uploadDir;
    cb(null, dest);
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, uniqueSuffix + path.extname(file.originalname));
  }
});
const upload = multer({ storage });

async function runMigrations() {
  console.log('🚀 Running migrations...');
  try {
    // Users table
    await db.execute(`
      CREATE TABLE IF NOT EXISTS users (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        email TEXT UNIQUE NOT NULL,
        password TEXT NOT NULL,
        phone TEXT,
        role TEXT DEFAULT 'user',
        avatar_url TEXT,
        status TEXT DEFAULT 'active',
        address TEXT,
        latitude REAL,
        longitude REAL,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )
    `);
    try { await db.execute("ALTER TABLE users ADD COLUMN status TEXT DEFAULT 'active'"); } catch (e) {}
    try { await db.execute("ALTER TABLE users ADD COLUMN address TEXT"); } catch (e) {}
    try { await db.execute("ALTER TABLE users ADD COLUMN latitude REAL"); } catch (e) {}
    try { await db.execute("ALTER TABLE users ADD COLUMN longitude REAL"); } catch (e) {}
    
    try { await db.execute("ALTER TABLE users ADD COLUMN is_banned BOOLEAN DEFAULT 0"); } catch (e) {}
    try { await db.execute("ALTER TABLE users ADD COLUMN ban_reason TEXT"); } catch (e) {}
    try { await db.execute("ALTER TABLE users ADD COLUMN ban_expires_at DATETIME"); } catch (e) {}
    try { await db.execute("ALTER TABLE users ADD COLUMN last_ip TEXT"); } catch (e) {}
    
    // Blacklist table
    await db.execute(`
      CREATE TABLE IF NOT EXISTS blacklist (
        id TEXT PRIMARY KEY,
        type TEXT NOT NULL, -- email, phone, ip
        value TEXT NOT NULL,
        reason TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )
    `);

    // Ban logs table
    await db.execute(`
      CREATE TABLE IF NOT EXISTS ban_logs (
        id TEXT PRIMARY KEY,
        admin_id TEXT NOT NULL,
        target_user_id TEXT,
        action TEXT NOT NULL, -- ban, unban
        reason TEXT,
        duration TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )
    `);

    // Couriers table
    await db.execute(`
      CREATE TABLE IF NOT EXISTS couriers (
        user_id TEXT PRIMARY KEY,
        status TEXT DEFAULT 'passive', -- passive, idle, on_way, delivering
        is_online BOOLEAN DEFAULT 0,
        vehicle_type TEXT,
        application_status TEXT DEFAULT 'pending', -- pending, approved, rejected
        assigned_region TEXT,
        performance_score REAL DEFAULT 0,
        penalties INTEGER DEFAULT 0,
        rewards INTEGER DEFAULT 0,
        latitude REAL,
        longitude REAL,
        total_earnings REAL DEFAULT 0,
        pending_earnings REAL DEFAULT 0,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (user_id) REFERENCES users(id)
      )
    `);

    // Courier payments table
    await db.execute(`
      CREATE TABLE IF NOT EXISTS courier_payments (
        id TEXT PRIMARY KEY,
        courier_id TEXT NOT NULL,
        amount REAL NOT NULL,
        description TEXT,
        status TEXT DEFAULT 'paid',
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (courier_id) REFERENCES users(id)
      )
    `);

    // Courier earnings table
    await db.execute(`
      CREATE TABLE IF NOT EXISTS courier_earnings (
        id TEXT PRIMARY KEY,
        courier_id TEXT NOT NULL,
        order_id TEXT,
        amount REAL NOT NULL,
        distance_bonus REAL DEFAULT 0,
        dynamic_bonus REAL DEFAULT 0,
        waiting_bonus REAL DEFAULT 0,
        tip REAL DEFAULT 0,
        type TEXT DEFAULT 'order', -- order, adjustment
        status TEXT DEFAULT 'pending', -- pending, paid
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (courier_id) REFERENCES users(id),
        FOREIGN KEY (order_id) REFERENCES orders(id)
      )
    `);

    try { await db.execute("ALTER TABLE couriers ADD COLUMN total_earnings REAL DEFAULT 0"); } catch (e) {}
    try { await db.execute("ALTER TABLE couriers ADD COLUMN pending_earnings REAL DEFAULT 0"); } catch (e) {}
    try { await db.execute("ALTER TABLE orders ADD COLUMN courier_earnings REAL DEFAULT 0"); } catch (e) {}

    // Coupons
    await db.execute(`
      CREATE TABLE IF NOT EXISTS coupons (
        id TEXT PRIMARY KEY,
        code TEXT UNIQUE NOT NULL,
        discount_type TEXT NOT NULL, -- percent, fixed
        discount_value REAL NOT NULL,
        min_order_amount REAL DEFAULT 0,
        usage_limit INTEGER DEFAULT 1,
        used_count INTEGER DEFAULT 0,
        restaurant_id TEXT, -- Null for global coupons
        valid_until DATETIME,
        is_active BOOLEAN DEFAULT 1,
        FOREIGN KEY (restaurant_id) REFERENCES restaurants(id)
      )
    `);
    try { await db.execute("ALTER TABLE coupons ADD COLUMN usage_limit INTEGER DEFAULT 1"); } catch (e) {}
    try { await db.execute("ALTER TABLE coupons ADD COLUMN used_count INTEGER DEFAULT 0"); } catch (e) {}
    try { await db.execute("ALTER TABLE coupons ADD COLUMN restaurant_id TEXT"); } catch (e) {}

    // Campaigns
    await db.execute(`
      CREATE TABLE IF NOT EXISTS campaigns (
        id TEXT PRIMARY KEY,
        title TEXT NOT NULL,
        description TEXT,
        image_url TEXT,
        type TEXT NOT NULL, -- 'buy_x_get_y', 'discount_on_category', 'free_delivery'
        config TEXT, -- JSON config
        start_date DATETIME,
        end_date DATETIME,
        is_active BOOLEAN DEFAULT 1
      )
    `);

    // Banners
    await db.execute(`
      CREATE TABLE IF NOT EXISTS banners (
        id TEXT PRIMARY KEY,
        image_url TEXT NOT NULL,
        link_url TEXT,
        is_active BOOLEAN DEFAULT 1,
        sort_order INTEGER DEFAULT 0
      )
    `);

    // System Logs
    await db.execute(`
      CREATE TABLE IF NOT EXISTS system_logs (
        id TEXT PRIMARY KEY,
        user_id TEXT,
        action TEXT NOT NULL,
        details TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (user_id) REFERENCES users(id)
      )
    `);

    // Addresses table
    await db.execute(`
      CREATE TABLE IF NOT EXISTS addresses (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        title TEXT NOT NULL, -- Home, Work, etc.
        address_line TEXT NOT NULL,
        city TEXT NOT NULL,
        latitude REAL,
        longitude REAL,
        is_default BOOLEAN DEFAULT 0,
        FOREIGN KEY (user_id) REFERENCES users(id)
      )
    `);

    // Restaurants table
    await db.execute(`
      CREATE TABLE IF NOT EXISTS restaurants (
        id TEXT PRIMARY KEY, 
        owner_id TEXT, 
        name TEXT, 
        description TEXT, 
        image_url TEXT, 
        cuisine_type TEXT, 
        rating REAL DEFAULT 0, 
        delivery_time TEXT, 
        min_order_amount REAL DEFAULT 0, 
        commission_rate REAL DEFAULT 10.0,
        is_active BOOLEAN DEFAULT 1, 
        status TEXT DEFAULT 'pending',
        operating_hours TEXT,
        address TEXT, 
        latitude REAL, 
        longitude REAL, 
        service_zones TEXT,
        business_type TEXT DEFAULT 'restaurant',
        package_type TEXT DEFAULT 'standard',
        paytr_merchant_id TEXT,
        paytr_merchant_key TEXT,
        paytr_merchant_salt TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP, 
        FOREIGN KEY (owner_id) REFERENCES users(id)
      )
    `);
    try { await db.execute("ALTER TABLE restaurants ADD COLUMN status TEXT DEFAULT 'pending'"); } catch (e) {}
    try { await db.execute("ALTER TABLE restaurants ADD COLUMN menu_status TEXT DEFAULT 'pending'"); } catch (e) {}
    try { await db.execute("ALTER TABLE restaurants ADD COLUMN operating_hours TEXT DEFAULT '09:00-22:00'"); } catch (e) {}
    try { await db.execute("ALTER TABLE restaurants ADD COLUMN region TEXT DEFAULT 'Merkez'"); } catch (e) {}

    // Categories table
    await db.execute(`
      CREATE TABLE IF NOT EXISTS categories (
        id TEXT PRIMARY KEY,
        restaurant_id TEXT NOT NULL,
        name TEXT NOT NULL,
        icon TEXT,
        sort_order INTEGER DEFAULT 0,
        FOREIGN KEY (restaurant_id) REFERENCES restaurants(id)
      )
    `);
    try { await db.execute("ALTER TABLE categories ADD COLUMN icon TEXT"); } catch (e) {}

    // Menu Items table
    await db.execute(`
      CREATE TABLE IF NOT EXISTS menu_items (
        id TEXT PRIMARY KEY,
        category_id TEXT NOT NULL,
        restaurant_id TEXT NOT NULL,
        name TEXT NOT NULL,
        description TEXT,
        price REAL NOT NULL,
        image_url TEXT,
        is_available BOOLEAN DEFAULT 1,
        option_groups TEXT,
        stock_quantity INTEGER DEFAULT -1, -- -1 for infinite
        available_hours TEXT, -- JSON or string range
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (category_id) REFERENCES categories(id),
        FOREIGN KEY (restaurant_id) REFERENCES restaurants(id)
      )
    `);
    try { await db.execute("ALTER TABLE menu_items ADD COLUMN option_groups TEXT"); } catch (e) {}
    try { await db.execute("ALTER TABLE menu_items ADD COLUMN stock_quantity INTEGER DEFAULT -1"); } catch (e) {}
    try { await db.execute("ALTER TABLE menu_items ADD COLUMN available_hours TEXT"); } catch (e) {}

    // Menu Item Options (Toppings, etc.)
    await db.execute(`
      CREATE TABLE IF NOT EXISTS menu_item_options (
        id TEXT PRIMARY KEY,
        menu_item_id TEXT NOT NULL,
        name TEXT NOT NULL,
        price REAL DEFAULT 0,
        type TEXT NOT NULL, -- 'remove', 'add', 'choice'
        FOREIGN KEY (menu_item_id) REFERENCES menu_items(id)
      )
    `);

    // Orders table
    await db.execute(`
      CREATE TABLE IF NOT EXISTS orders (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        restaurant_id TEXT NOT NULL,
        courier_id TEXT,
        status TEXT DEFAULT 'pending',
        courier_status TEXT,
        total_amount REAL NOT NULL,
        delivery_fee REAL DEFAULT 0,
        delivery_address TEXT NOT NULL,
        delivery_lat REAL,
        delivery_lng REAL,
        payment_method TEXT NOT NULL,
        payment_status TEXT DEFAULT 'pending',
        notes TEXT,
        scheduled_at DATETIME,
        refund_amount REAL DEFAULT 0,
        refund_status TEXT, -- none, partial, full
        is_batch BOOLEAN DEFAULT 0,
        batch_id TEXT,
        rating INTEGER,
        comment TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (user_id) REFERENCES users(id),
        FOREIGN KEY (restaurant_id) REFERENCES restaurants(id),
        FOREIGN KEY (courier_id) REFERENCES users(id)
      )
    `);
    try { await db.execute("ALTER TABLE orders ADD COLUMN courier_status TEXT"); } catch (e) {}
    try { await db.execute("ALTER TABLE orders ADD COLUMN delivery_lat REAL"); } catch (e) {}
    try { await db.execute("ALTER TABLE orders ADD COLUMN delivery_lng REAL"); } catch (e) {}
    try { await db.execute("ALTER TABLE orders ADD COLUMN rating INTEGER"); } catch (e) {}
    try { await db.execute("ALTER TABLE orders ADD COLUMN comment TEXT"); } catch (e) {}
    try { await db.execute("ALTER TABLE orders ADD COLUMN is_batch BOOLEAN DEFAULT 0"); } catch (e) {}
    try { await db.execute("ALTER TABLE orders ADD COLUMN batch_id TEXT"); } catch (e) {}
    try { await db.execute("ALTER TABLE orders ADD COLUMN delivery_fee REAL DEFAULT 0"); } catch (e) {}
    try { await db.execute("ALTER TABLE orders ADD COLUMN scheduled_at DATETIME"); } catch (e) {}
    try { await db.execute("ALTER TABLE orders ADD COLUMN refund_amount REAL DEFAULT 0"); } catch (e) {}
    try { await db.execute("ALTER TABLE orders ADD COLUMN refund_status TEXT"); } catch (e) {}

    // Order Items table
    await db.execute(`
      CREATE TABLE IF NOT EXISTS order_items (
        id TEXT PRIMARY KEY,
        order_id TEXT NOT NULL,
        menu_item_id TEXT NOT NULL,
        quantity INTEGER NOT NULL,
        price REAL NOT NULL,
        options TEXT,
        FOREIGN KEY (order_id) REFERENCES orders(id),
        FOREIGN KEY (menu_item_id) REFERENCES menu_items(id)
      )
    `);

    // Courier Messages
    await db.execute(`
      CREATE TABLE IF NOT EXISTS courier_messages (
        id TEXT PRIMARY KEY,
        order_id TEXT NOT NULL,
        sender_id TEXT NOT NULL,
        receiver_id TEXT NOT NULL,
        message TEXT NOT NULL,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (order_id) REFERENCES orders(id),
        FOREIGN KEY (sender_id) REFERENCES users(id),
        FOREIGN KEY (receiver_id) REFERENCES users(id)
      )
    `);

    // Reviews table
    await db.execute(`
      CREATE TABLE IF NOT EXISTS reviews (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        restaurant_id TEXT NOT NULL,
        order_id TEXT NOT NULL,
        rating_speed INTEGER DEFAULT 5,
        rating_taste INTEGER DEFAULT 5,
        rating_service INTEGER DEFAULT 5,
        comment TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (user_id) REFERENCES users(id),
        FOREIGN KEY (restaurant_id) REFERENCES restaurants(id),
        FOREIGN KEY (order_id) REFERENCES orders(id)
      )
    `);

    // Abandoned Carts
    await db.execute(`
      CREATE TABLE IF NOT EXISTS cart_items (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        restaurant_id TEXT NOT NULL,
        menu_item_id TEXT NOT NULL,
        quantity INTEGER NOT NULL,
        options TEXT,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (user_id) REFERENCES users(id),
        FOREIGN KEY (restaurant_id) REFERENCES restaurants(id),
        FOREIGN KEY (menu_item_id) REFERENCES menu_items(id)
      )
    `);

    // Support Tickets
    await db.execute(`
      CREATE TABLE IF NOT EXISTS support_tickets (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        subject TEXT NOT NULL,
        status TEXT DEFAULT 'open', -- open, closed
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (user_id) REFERENCES users(id)
      )
    `);

    // Support Messages
    await db.execute(`
      CREATE TABLE IF NOT EXISTS support_messages (
        id TEXT PRIMARY KEY,
        ticket_id TEXT NOT NULL,
        sender_id TEXT NOT NULL,
        message TEXT NOT NULL,
        is_bot BOOLEAN DEFAULT 0,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (ticket_id) REFERENCES support_tickets(id),
        FOREIGN KEY (sender_id) REFERENCES users(id)
      )
    `);

    // Ensure columns exist for older databases
    const alterStatements = [
      "ALTER TABLE orders ADD COLUMN status TEXT DEFAULT 'pending'",
      "ALTER TABLE orders ADD COLUMN delivery_address TEXT",
      "ALTER TABLE orders ADD COLUMN notes TEXT",
      "ALTER TABLE orders ADD COLUMN payment_status TEXT DEFAULT 'pending'",
      "ALTER TABLE orders ADD COLUMN courier_id TEXT"
    ];

    for (const stmt of alterStatements) {
      try { await db.execute(stmt); } catch (e) {}
    }
    try { await db.execute("ALTER TABLE orders ADD COLUMN payment_status TEXT DEFAULT 'pending'"); } catch (e) {}
    try { await db.execute("ALTER TABLE orders ADD COLUMN notes TEXT"); } catch (e) {}
    try { await db.execute("ALTER TABLE orders ADD COLUMN created_at DATETIME DEFAULT CURRENT_TIMESTAMP"); } catch (e) {}
    
    await db.execute(`
      CREATE TABLE IF NOT EXISTS settings (
        key TEXT PRIMARY KEY,
        value TEXT NOT NULL
      )
    `);

    // Seed default settings
    const appName = await db.execute("SELECT * FROM settings WHERE key = 'app_name'");
    if (appName.rows.length === 0) {
      await db.execute({
        sql: "INSERT INTO settings (key, value) VALUES ('app_name', 'Yegitsin')",
      });
    }
    const appLogo = await db.execute("SELECT * FROM settings WHERE key = 'app_logo'");
    if (appLogo.rows.length === 0) {
      await db.execute({
        sql: "INSERT INTO settings (key, value) VALUES ('app_logo', '')",
      });
    }

    // Courier earnings settings
    const courierSettings = [
      { key: 'courier_base_fee', value: '20' },
      { key: 'courier_dist_3_6', value: '10' },
      { key: 'courier_dist_6_plus', value: '20' },
      { key: 'busy_hour_bonus', value: '5' },
      { key: 'waiting_fee_per_min', value: '0.5' }
    ];

    for (const setting of courierSettings) {
      const exists = await db.execute({
        sql: "SELECT * FROM settings WHERE key = ?",
        args: [setting.key]
      });
      if (exists.rows.length === 0) {
        await db.execute({
          sql: "INSERT INTO settings (key, value) VALUES (?, ?)",
          args: [setting.key, setting.value]
        });
      }
    }
    
    // Seed data if empty
    const resCount = await db.execute("SELECT COUNT(*) as count FROM restaurants");
    if (resCount.rows[0].count === 0) {
      console.log('🌱 Veriler ekleniyor...');
      const rId = 'r1';
      await db.execute({
        sql: "INSERT INTO restaurants (id, owner_id, name, description, image_url, cuisine_type, rating, delivery_time, min_order_amount, is_active) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
        args: [rId, 'admin', 'Kupa Burger & Steak', 'En taze malzemelerle hazırlanan gurme burgerler', 'https://images.unsplash.com/photo-1571091718767-18b5b1457add?q=80&w=800&auto=format&fit=crop', 'Burger', 4.9, '25-35 dk', 150, 1],
      });
      
      const cId = 'c1';
      await db.execute({
        sql: "INSERT INTO categories (id, restaurant_id, name) VALUES (?, ?, ?)",
        args: [cId, rId, 'Öne Çıkanlar'],
      });
      
      await db.execute({
        sql: "INSERT INTO menu_items (id, category_id, restaurant_id, name, description, price, image_url) VALUES (?, ?, ?, ?, ?, ?, ?)",
        args: ['m1', cId, rId, 'Kupa Özel Burger', 'Karamelize soğan, özel sos ve cheddar peyniri ile', 245, 'https://images.unsplash.com/photo-1568901346375-23c9450c58cd?q=80&w=400&auto=format&fit=crop'],
      });
      console.log('✅ Veri ekleme tamamlandı!');
    }

    console.log('✅ Migrations checked!');
  } catch (e) {
    console.error('❌ Migration error:', e);
  }
}

function getDistance(lat1: number, lon1: number, lat2: number, lon2: number) {
  const R = 6371e3; // Earth radius in meters
  const φ1 = lat1 * Math.PI / 180;
  const φ2 = lat2 * Math.PI / 180;
  const Δφ = (lat2 - lat1) * Math.PI / 180;
  const Δλ = (lon2 - lon1) * Math.PI / 180;

  const a = Math.sin(Δφ / 2) * Math.sin(Δφ / 2) +
            Math.cos(φ1) * Math.cos(φ2) *
            Math.sin(Δλ / 2) * Math.sin(Δλ / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

  return R * c;
}

function isPointInPolygon(lat: number, lng: number, polygon: { lat: number, lng: number }[]) {
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const xi = polygon[i].lat, yi = polygon[i].lng;
    const xj = polygon[j].lat, yj = polygon[j].lng;
    const intersect = ((yi > lng) !== (yj > lng)) &&
      (lat < (xj - xi) * (lng - yi) / (yj - yi) + xi);
    if (intersect) inside = !inside;
  }
  return inside;
}

async function startServer() {
  await runMigrations();
  const app = express();
  const server = http.createServer(app);
  const io = new Server(server, {
    cors: {
      origin: "*",
    },
  });

  const PORT = parseInt(process.env.PORT || '3000', 10);

  app.use(cors());
  app.use(express.json());
  app.use("/uploads", express.static(path.join(process.cwd(), "public", "uploads")));

  // Socket.io logic
  io.on("connection", (socket) => {
    console.log("A user connected:", socket.id);

    socket.on("join_restaurant", (restaurantId) => {
      socket.join(`restaurant_${restaurantId}`);
    });

    socket.on("join_admin", () => {
      socket.join("admin");
    });

    socket.on("join_courier", (courierId) => {
      socket.join(`courier_${courierId}`);
    });

    socket.on("update_location", (data) => {
      // data: { courierId, lat, lng, orderId }
      io.to(`order_${data.orderId}`).emit("location_updated", data);
    });

    socket.on("disconnect", () => {
      console.log("User disconnected");
    });
  });

  // API Routes
  app.get("/api/health", (req, res) => {
    res.json({ status: "ok", timestamp: new Date().toISOString() });
  });

  // File Upload Route
  app.post("/api/upload", upload.single("file"), (req, res) => {
    if (!req.file) return res.status(400).json({ message: "Dosya yüklenemedi" });
    const type = req.body.type || 'general';
    const relativePath = `/uploads/${type === 'restaurant' ? 'restaurants' : type === 'menu' ? 'menu' : ''}/${req.file.filename}`;
    res.json({ url: relativePath });
  });




  const checkBanned = async (req: any, res: any, next: any) => {
    const authHeader = req.headers.authorization;
    if (!authHeader) return next();
    
    const token = authHeader.split(' ')[1];
    const decoded = verifyToken(token);
    if (!decoded) return next();

    try {
      const result = await db.execute({
        sql: "SELECT is_banned, ban_reason, ban_expires_at FROM users WHERE id = ?",
        args: [decoded.userId],
      });
      const user = result.rows[0];
      if (user?.is_banned) {
        if (user.ban_expires_at && new Date(user.ban_expires_at as string) < new Date()) {
          // Ban expired
          await db.execute({
            sql: "UPDATE users SET is_banned = 0, ban_reason = NULL, ban_expires_at = NULL WHERE id = ?",
            args: [decoded.userId],
          });
          return next();
        }
        return res.status(403).json({ 
          message: `Hesabınız askıya alınmıştır. Sebep: ${user.ban_reason || 'Belirtilmedi'}`,
          isBanned: true 
        });
      }
      next();
    } catch (e) {
      next();
    }
  };

  const authenticate = async (req: any, res: any, next: any) => {
    const authHeader = req.headers.authorization;
    if (!authHeader) return res.status(401).json({ message: "Yetkisiz erişim" });
    const token = authHeader.split(' ')[1];
    const decoded = verifyToken(token);
    if (!decoded) return res.status(401).json({ message: "Geçersiz token" });
    
    req.userId = decoded.userId;
    
    // Check ban status
    try {
      const result = await db.execute({
        sql: "SELECT is_banned, ban_reason, ban_expires_at FROM users WHERE id = ?",
        args: [decoded.userId],
      });
      const user = result.rows[0];
      if (user?.is_banned) {
        if (user.ban_expires_at && new Date(user.ban_expires_at as string) < new Date()) {
          await db.execute({
            sql: "UPDATE users SET is_banned = 0, ban_reason = NULL, ban_expires_at = NULL WHERE id = ?",
            args: [decoded.userId],
          });
        } else {
          return res.status(403).json({ 
            message: `Hesabınız askıya alınmıştır. Sebep: ${user.ban_reason || 'Belirtilmedi'}`,
            isBanned: true 
          });
        }
      }
    } catch (e) {}
    
    next();
  };

  const isRestaurant = async (req: any, res: any, next: any) => {
    await authenticate(req, res, async () => {
      try {
        const result = await db.execute({
          sql: "SELECT role FROM users WHERE id = ?",
          args: [req.userId],
        });
        const role = result.rows[0]?.role;
        if (role !== 'restaurant' && role !== 'admin') {
          return res.status(403).json({ message: "Bu işlem için yetkiniz yok" });
        }

        if (role === 'restaurant') {
          const restaurant = await db.execute({
            sql: "SELECT status FROM restaurants WHERE owner_id = ?",
            args: [req.userId],
          });
          if (restaurant.rows[0]?.status !== 'approved') {
            return res.status(403).json({ message: "Restoranınız henüz onaylanmadı" });
          }
        }
        next();
      } catch (e) {
        res.status(500).json({ message: "Yetki kontrolü başarısız" });
      }
    });
  };

  const isCourier = async (req: any, res: any, next: any) => {
    await authenticate(req, res, async () => {
      try {
        const result = await db.execute({
          sql: "SELECT role FROM users WHERE id = ?",
          args: [req.userId],
        });
        if (result.rows[0]?.role !== 'courier' && result.rows[0]?.role !== 'admin') {
          return res.status(403).json({ message: "Bu işlem için yetkiniz yok" });
        }
        next();
      } catch (e) {
        res.status(500).json({ message: "Yetki kontrolü başarısız" });
      }
    });
  };

  const isAdmin = async (req: any, res: any, next: any) => {
    await authenticate(req, res, async () => {
      try {
        const result = await db.execute({
          sql: "SELECT role FROM users WHERE id = ?",
          args: [req.userId],
        });
        if (result.rows[0]?.role !== 'admin') {
          return res.status(403).json({ message: "Bu işlem için yetkiniz yok" });
        }
        next();
      } catch (e) {
        res.status(500).json({ message: "Yetki kontrolü başarısız" });
      }
    });
  };

  // Auth Routes
  app.post("/api/auth/register", async (req, res) => {
    const { name, email, password, phone, role, business_type } = req.body;
    const xForwardedFor = req.headers['x-forwarded-for'];
    const ip = (Array.isArray(xForwardedFor) ? xForwardedFor[0] : (xForwardedFor || req.ip || req.socket.remoteAddress || '')).split(',')[0].trim();
    
    try {
      // Check blacklist
      const blacklisted = await db.execute({
        sql: "SELECT * FROM blacklist WHERE (type = 'email' AND value = ?) OR (type = 'phone' AND value = ?) OR (type = 'ip' AND value = ?)",
        args: [email || '', phone || '', ip]
      });

      if (blacklisted.rows.length > 0) {
        return res.status(403).json({ message: "Bu bilgilerle kayıt olamazsınız. (Kara Liste)" });
      }

      const id = Math.random().toString(36).substr(2, 9);
      const hashedPassword = await hashPassword(password);
      await db.execute({
        sql: "INSERT INTO users (id, name, email, password, phone, role, last_ip) VALUES (?, ?, ?, ?, ?, ?, ?)",
        args: [id, name || '', email || '', hashedPassword, phone || null, role || 'user', ip],
      });

      if (role === 'restaurant') {
        const restaurantId = 'r' + Math.random().toString(36).substr(2, 9);
        await db.execute({
          sql: "INSERT INTO restaurants (id, owner_id, name, status, is_active, business_type) VALUES (?, ?, ?, ?, ?, ?)",
          args: [restaurantId, id, name, 'pending', 0, business_type || 'restaurant'],
        });
      }

      const token = generateToken(id);
      res.json({ token, user: { id, name, email, role: role || 'user' } });
    } catch (e: any) {
      if (e.message.includes('UNIQUE')) {
        return res.status(400).json({ message: "Bu e-posta adresi zaten kullanımda" });
      }
      res.status(500).json({ message: "Kayıt işlemi başarısız oldu" });
    }
  });

  app.post("/api/auth/login", async (req, res) => {
    const { email, password } = req.body;
    const xForwardedFor = req.headers['x-forwarded-for'];
    const ip = (Array.isArray(xForwardedFor) ? xForwardedFor[0] : (xForwardedFor || req.ip || req.socket.remoteAddress || '')).split(',')[0].trim();

    try {
      const result = await db.execute({
        sql: "SELECT * FROM users WHERE email = ?",
        args: [email || ''],
      });
      const user = result.rows[0];
      if (!user || !(await comparePassword(password, user.password as string))) {
        return res.status(401).json({ message: "Geçersiz e-posta veya şifre" });
      }

      // Check ban status
      if (user.is_banned) {
        if (user.ban_expires_at && new Date(user.ban_expires_at as string) < new Date()) {
          await db.execute({
            sql: "UPDATE users SET is_banned = 0, ban_reason = NULL, ban_expires_at = NULL WHERE id = ?",
            args: [user.id],
          });
        } else {
          return res.status(403).json({ 
            message: `Hesabınız askıya alınmıştır. Sebep: ${user.ban_reason || 'Belirtilmedi'}`,
            isBanned: true 
          });
        }
      }

      // Check blacklist
      const blacklisted = await db.execute({
        sql: "SELECT * FROM blacklist WHERE (type = 'email' AND value = ?) OR (type = 'phone' AND value = ?) OR (type = 'ip' AND value = ?)",
        args: [email || '', user.phone || '', ip]
      });

      if (blacklisted.rows.length > 0) {
        return res.status(403).json({ message: "Erişiminiz engellenmiştir. (Kara Liste)" });
      }

      // Update last IP
      await db.execute({
        sql: "UPDATE users SET last_ip = ? WHERE id = ?",
        args: [ip, user.id]
      });

      const token = generateToken(user.id as string);
      res.json({
        token,
        user: { 
          id: user.id, 
          name: user.name, 
          email: user.email, 
          role: user.role,
          address: user.address,
          latitude: user.latitude,
          longitude: user.longitude
        },
      });
    } catch (e) {
      res.status(500).json({ message: "Giriş işlemi başarısız oldu" });
    }
  });

  app.post("/api/user/update-address", async (req, res) => {
    const authHeader = req.headers.authorization;
    if (!authHeader) return res.status(401).json({ message: "Yetkisiz erişim" });
    const token = authHeader.split(' ')[1];
    const decoded = verifyToken(token);
    if (!decoded) return res.status(401).json({ message: "Geçersiz token" });

    const { latitude, longitude, address } = req.body;
    const userId = decoded.userId;
    try {
      await db.execute({
        sql: "UPDATE users SET latitude = ?, longitude = ?, address = ? WHERE id = ?",
        args: [latitude, longitude, address, userId],
      });
      const result = await db.execute({
        sql: "SELECT id, name, email, role, avatar_url, phone, address, latitude, longitude FROM users WHERE id = ?",
        args: [userId],
      });
      res.json(result.rows[0]);
    } catch (e) {
      res.status(500).json({ message: "Adres güncellenemedi" });
    }
  });

  // Restaurant Routes
  app.get("/api/restaurants", async (req, res) => {
    const { lat, lng } = req.query;
    try {
      const result = await db.execute("SELECT * FROM restaurants WHERE is_active = 1 AND status = 'active'");
      let restaurants = result.rows;

      if (lat && lng) {
        const userLat = parseFloat(lat as string);
        const userLng = parseFloat(lng as string);

        restaurants = restaurants.filter((r: any) => {
          if (!r.service_zones) return true;
          try {
            const zones = JSON.parse(r.service_zones);
            if (!Array.isArray(zones) || zones.length === 0) return true;
            
            return zones.some((zone: any) => {
              if (zone.type === 'circle' && zone.center && zone.radius) {
                const dist = getDistance(userLat, userLng, zone.center.lat, zone.center.lng);
                return dist <= zone.radius;
              } else if (zone.type === 'polygon' && zone.path) {
                return isPointInPolygon(userLat, userLng, zone.path);
              }
              return false;
            });
          } catch (e) {
            return true;
          }
        });
      }

      res.json(restaurants);
    } catch (e) {
      res.status(500).json({ message: "Restoranlar yüklenemedi" });
    }
  });

  app.get("/api/restaurants/:id", async (req, res) => {
    try {
      const restaurant = await db.execute({
        sql: "SELECT * FROM restaurants WHERE id = ?",
        args: [req.params.id],
      });
      if (restaurant.rows.length === 0) return res.status(404).json({ message: "Restoran bulunamadı" });

      const categories = await db.execute({
        sql: "SELECT * FROM categories WHERE restaurant_id = ?",
        args: [req.params.id],
      });

      const menuItemsResult = await db.execute({
        sql: "SELECT * FROM menu_items WHERE restaurant_id = ? AND is_available = 1",
        args: [req.params.id],
      });

      const menuItems = menuItemsResult.rows.map(item => ({
        ...item,
        option_groups: item.option_groups ? JSON.parse(item.option_groups as string) : []
      }));

      res.json({
        ...restaurant.rows[0],
        categories: categories.rows,
        menuItems: menuItems,
      });
    } catch (e) {
      res.status(500).json({ message: "Restoran detayları yüklenemedi" });
    }
  });

  // Order Routes
function isPointInPolygon(lat: number, lng: number, polygon: { lat: number, lng: number }[]) {
  let isInside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const xi = polygon[i].lat, yi = polygon[i].lng;
    const xj = polygon[j].lat, yj = polygon[j].lng;
    const intersect = ((yi > lng) !== (yj > lng)) &&
                      (lat < (xj - xi) * (lng - yi) / (yj - yi) + xi);
    if (intersect) isInside = !isInside;
  }
  return isInside;
}

function isPointInCircle(lat: number, lng: number, center: { lat: number, lng: number }, radiusMeters: number) {
  const R = 6371e3;
  const φ1 = lat * Math.PI / 180;
  const φ2 = center.lat * Math.PI / 180;
  const Δφ = (center.lat - lat) * Math.PI / 180;
  const Δλ = (center.lng - lng) * Math.PI / 180;
  const a = Math.sin(Δφ / 2) * Math.sin(Δφ / 2) +
            Math.cos(φ1) * Math.cos(φ2) *
            Math.sin(Δλ / 2) * Math.sin(Δλ / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c <= radiusMeters;
}

app.post("/api/orders", async (req, res) => {
  const authHeader = req.headers.authorization;
  if (!authHeader) return res.status(401).json({ message: "Yetkisiz erişim" });
  const token = authHeader.split(' ')[1];
  const decoded = verifyToken(token);
  if (!decoded) return res.status(401).json({ message: "Geçersiz token" });

  const { restaurantId, items, totalAmount, deliveryFee, address, latitude, longitude, paymentMethod, notes, scheduledAt, couponCode } = req.body;
  const userId = decoded.userId;
  try {
    // Validate service zones
    const restaurantResult = await db.execute({
      sql: "SELECT service_zones, min_order_amount FROM restaurants WHERE id = ?",
      args: [restaurantId]
    });
    const restaurant = restaurantResult.rows[0];
    
    if (restaurant && restaurant.service_zones && latitude && longitude) {
      const zones = JSON.parse(restaurant.service_zones as string);
      if (zones.length > 0) {
        const matchingZones = zones.filter((zone: any) => {
          if (zone.type === 'polygon' && zone.path) {
            return isPointInPolygon(latitude, longitude, zone.path);
          } else if (zone.type === 'circle' && zone.center && zone.radius) {
            return isPointInCircle(latitude, longitude, zone.center, zone.radius);
          }
          return false;
        });

        if (matchingZones.length === 0) {
          return res.status(400).json({ message: "Seçtiğiniz adres bu işletmenin hizmet bölgesi dışındadır." });
        }

        const bestZone = matchingZones.reduce((prev: any, curr: any) => 
          curr.delivery_fee < prev.delivery_fee ? curr : prev
        );

        const subtotal = items.reduce((acc: number, item: any) => acc + item.price * item.quantity, 0);
        if (subtotal < bestZone.min_order_amount) {
          return res.status(400).json({ message: `Minimum sepet tutarı ₺${bestZone.min_order_amount} olmalıdır.` });
        }
      }
    }

    // Handle Coupon
    if (couponCode) {
      await db.execute({
        sql: "UPDATE coupons SET used_count = used_count + 1 WHERE code = ?",
        args: [couponCode]
      });
    }

    const orderId = 'o' + Math.random().toString(36).substr(2, 9);
      await db.execute({
        sql: "INSERT INTO orders (id, user_id, restaurant_id, total_amount, delivery_fee, delivery_address, delivery_lat, delivery_lng, payment_method, notes, scheduled_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
        args: [orderId, userId || '', restaurantId || '', totalAmount || 0, deliveryFee || 0, address || '', latitude || null, longitude || null, paymentMethod || 'cash', notes || null, scheduledAt || null],
      });

      // Insert items
      for (const item of items) {
        await db.execute({
          sql: "INSERT INTO order_items (id, order_id, menu_item_id, quantity, price, options) VALUES (?, ?, ?, ?, ?, ?)",
          args: [Math.random().toString(36).substr(2, 9), orderId, item.id, item.quantity, item.price, JSON.stringify(item.selectedOptions || [])],
        });
      }

      // Notify restaurant via socket
      io.to(`restaurant_${restaurantId}`).emit("new_order", { orderId, totalAmount });
      // Notify admin
      io.to("admin").emit("new_order", { orderId, restaurantId, totalAmount });

      res.json({ orderId, status: 'pending' });
    } catch (e) {
      console.error(e);
      res.status(500).json({ message: "Sipariş oluşturulamadı" });
    }
  });


  app.get("/api/settings", async (req, res) => {
    try {
      const result = await db.execute("SELECT * FROM settings");
      const settings: Record<string, string> = {};
      result.rows.forEach(row => {
        settings[row.key as string] = row.value as string;
      });
      res.json(settings);
    } catch (e) {
      res.status(500).json({ message: "Ayarlar yüklenemedi" });
    }
  });

  app.post("/api/admin/settings", isAdmin, async (req, res) => {
    const { app_name, app_logo } = req.body;
    try {
      if (app_name) {
        await db.execute({
          sql: "INSERT OR REPLACE INTO settings (key, value) VALUES ('app_name', ?)",
          args: [app_name],
        });
      }
      if (app_logo !== undefined) {
        await db.execute({
          sql: "INSERT OR REPLACE INTO settings (key, value) VALUES ('app_logo', ?)",
          args: [app_logo],
        });
      }
      res.json({ message: "Ayarlar güncellendi" });
    } catch (e) {
      res.status(500).json({ message: "Ayarlar güncellenemedi" });
    }
  });

  // Courier Routes
  app.get("/api/courier/profile", isCourier, async (req: any, res) => {
    try {
      const result = await db.execute({
        sql: "SELECT * FROM couriers WHERE user_id = ?",
        args: [req.userId],
      });
      res.json(result.rows[0] || null);
    } catch (e) {
      res.status(500).json({ message: "Profil yüklenemedi" });
    }
  });

  app.post("/api/courier/status", isCourier, async (req: any, res) => {
    const { status, is_online } = req.body;
    try {
      await db.execute({
        sql: "UPDATE couriers SET status = ?, is_online = ? WHERE user_id = ?",
        args: [status, is_online ? 1 : 0, req.userId],
      });
      res.json({ message: "Durum güncellendi" });
    } catch (e) {
      res.status(500).json({ message: "Güncelleme başarısız" });
    }
  });

  app.post("/api/courier/location", isCourier, async (req: any, res) => {
    const { latitude, longitude } = req.body;
    try {
      await db.execute({
        sql: "UPDATE couriers SET latitude = ?, longitude = ? WHERE user_id = ?",
        args: [latitude, longitude, req.userId],
      });
      res.json({ message: "Konum güncellendi" });
    } catch (e) {
      res.status(500).json({ message: "Konum güncellenemedi" });
    }
  });

  // Admin Banning Routes
  app.get("/api/admin/users", isAdmin, async (req, res) => {
    try {
      const result = await db.execute("SELECT id, name, email, phone, role, is_banned, ban_reason, ban_expires_at, last_ip, created_at FROM users ORDER BY created_at DESC");
      res.json(result.rows);
    } catch (e) {
      res.status(500).json({ message: "Kullanıcılar yüklenemedi" });
    }
  });

  app.post("/api/admin/users/:id/ban", isAdmin, async (req: any, res) => {
    const { reason, durationDays } = req.body;
    const expiresAt = durationDays ? new Date(Date.now() + durationDays * 24 * 60 * 60 * 1000).toISOString() : null;
    
    try {
      await db.execute({
        sql: "UPDATE users SET is_banned = 1, ban_reason = ?, ban_expires_at = ? WHERE id = ?",
        args: [reason || 'Belirtilmedi', expiresAt, req.params.id]
      });

      // Log ban
      await db.execute({
        sql: "INSERT INTO ban_logs (id, admin_id, target_user_id, action, reason, duration) VALUES (?, ?, ?, ?, ?, ?)",
        args: [Math.random().toString(36).substr(2, 9), req.userId, req.params.id, 'ban', reason || 'Belirtilmedi', durationDays ? `${durationDays} gün` : 'Süresiz']
      });

      res.json({ message: "Kullanıcı banlandı" });
    } catch (e) {
      res.status(500).json({ message: "Banlama işlemi başarısız" });
    }
  });

  app.post("/api/admin/users/:id/unban", isAdmin, async (req: any, res) => {
    try {
      await db.execute({
        sql: "UPDATE users SET is_banned = 0, ban_reason = NULL, ban_expires_at = NULL WHERE id = ?",
        args: [req.params.id]
      });

      // Log unban
      await db.execute({
        sql: "INSERT INTO ban_logs (id, admin_id, target_user_id, action) VALUES (?, ?, ?, ?)",
        args: [Math.random().toString(36).substr(2, 9), req.userId, req.params.id, 'unban']
      });

      res.json({ message: "Ban kaldırıldı" });
    } catch (e) {
      res.status(500).json({ message: "Ban kaldırma işlemi başarısız" });
    }
  });

  app.get("/api/admin/blacklist", isAdmin, async (req, res) => {
    try {
      const result = await db.execute("SELECT * FROM blacklist ORDER BY created_at DESC");
      res.json(result.rows);
    } catch (e) {
      res.status(500).json({ message: "Kara liste yüklenemedi" });
    }
  });

  app.post("/api/admin/blacklist", isAdmin, async (req, res) => {
    const { type, value, reason } = req.body;
    try {
      await db.execute({
        sql: "INSERT INTO blacklist (id, type, value, reason) VALUES (?, ?, ?, ?)",
        args: [Math.random().toString(36).substr(2, 9), type || 'email', value || '', reason || '']
      });
      res.json({ message: "Kara listeye eklendi" });
    } catch (e) {
      res.status(500).json({ message: "Kara listeye eklenemedi" });
    }
  });

  app.delete("/api/admin/blacklist/:id", isAdmin, async (req, res) => {
    try {
      await db.execute({
        sql: "DELETE FROM blacklist WHERE id = ?",
        args: [req.params.id]
      });
      res.json({ message: "Kara listeden kaldırıldı" });
    } catch (e) {
      res.status(500).json({ message: "İşlem başarısız" });
    }
  });

  app.get("/api/admin/ban-logs", isAdmin, async (req, res) => {
    try {
      const result = await db.execute(`
        SELECT l.*, a.name as admin_name, u.name as target_name 
        FROM ban_logs l 
        JOIN users a ON l.admin_id = a.id 
        LEFT JOIN users u ON l.target_user_id = u.id 
        ORDER BY l.created_at DESC
      `);
      res.json(result.rows);
    } catch (e) {
      res.status(500).json({ message: "Ban logları yüklenemedi" });
    }
  });

  // Admin Subscription Packages
  app.get("/api/admin/packages", isAdmin, async (req, res) => {
    try {
      const result = await db.execute({
        sql: "SELECT value FROM settings WHERE key = 'subscription_packages'",
      });
      const packages = result.rows[0]?.value ? JSON.parse(result.rows[0].value as string) : [];
      res.json(packages);
    } catch (e) {
      res.status(500).json({ message: "Paketler yüklenemedi" });
    }
  });

  app.post("/api/admin/packages", isAdmin, async (req, res) => {
    const pkg = req.body;
    try {
      const result = await db.execute({
        sql: "SELECT value FROM settings WHERE key = 'subscription_packages'",
      });
      let packages = result.rows[0]?.value ? JSON.parse(result.rows[0].value as string) : [];
      
      const existingIdx = packages.findIndex((p: any) => p.id === pkg.id);
      if (existingIdx > -1) {
        packages[existingIdx] = pkg;
      } else {
        packages.push(pkg);
      }

      await db.execute({
        sql: "INSERT OR REPLACE INTO settings (key, value) VALUES ('subscription_packages', ?)",
        args: [JSON.stringify(packages)],
      });
      res.json({ message: "Paket kaydedildi" });
    } catch (e) {
      res.status(500).json({ message: "Paket kaydedilemedi" });
    }
  });

  app.post("/api/admin/packages/delete/:id", isAdmin, async (req, res) => {
    try {
      const result = await db.execute({
        sql: "SELECT value FROM settings WHERE key = 'subscription_packages'",
      });
      let packages = result.rows[0]?.value ? JSON.parse(result.rows[0].value as string) : [];
      packages = packages.filter((p: any) => p.id !== req.params.id);

      await db.execute({
        sql: "INSERT OR REPLACE INTO settings (key, value) VALUES ('subscription_packages', ?)",
        args: [JSON.stringify(packages)],
      });
      res.json({ message: "Paket silindi" });
    } catch (e) {
      res.status(500).json({ message: "Paket silinemedi" });
    }
  });

  app.get("/api/admin/pos-config", isAdmin, async (req, res) => {
    try {
      const result = await db.execute({
        sql: "SELECT value FROM settings WHERE key = 'pos_config'",
      });
      const config = result.rows[0]?.value ? JSON.parse(result.rows[0].value as string) : null;
      res.json(config);
    } catch (e) {
      res.status(500).json({ message: "Ayarlar yüklenemedi" });
    }
  });

  app.post("/api/admin/pos-config", isAdmin, async (req, res) => {
    const config = req.body;
    try {
      await db.execute({
        sql: "INSERT OR REPLACE INTO settings (key, value) VALUES ('pos_config', ?)",
        args: [JSON.stringify(config)],
      });
      res.json({ message: "Ayarlar kaydedildi" });
    } catch (e) {
      res.status(500).json({ message: "Ayarlar kaydedilemedi" });
    }
  });

  app.get("/api/payment/status", async (req, res) => {
    try {
      const result = await db.execute({
        sql: "SELECT value FROM settings WHERE key = 'pos_config'",
      });
      const config = result.rows[0]?.value ? JSON.parse(result.rows[0].value as string) : null;
      const isEnabled = !!(config && config.merchantId && config.apiKey && config.secretKey);
      res.json({ isEnabled });
    } catch (e) {
      res.json({ isEnabled: false });
    }
  });

  // Admin User Management
  app.get("/api/admin/users", isAdmin, async (req, res) => {
    try {
      const result = await db.execute("SELECT * FROM users");
      res.json(result.rows);
    } catch (e) {
      res.status(500).json({ message: "Kullanıcılar yüklenemedi" });
    }
  });

  app.post("/api/admin/users/:id/status", isAdmin, async (req, res) => {
    const { status } = req.body;
    try {
      await db.execute({
        sql: "UPDATE users SET status = ? WHERE id = ?",
        args: [status, req.params.id],
      });
      res.json({ message: "Kullanıcı durumu güncellendi" });
    } catch (e) {
      res.status(500).json({ message: "Güncelleme başarısız" });
    }
  });

  app.get("/api/admin/finance", isAdmin, async (req, res) => {
    try {
      const result = await db.execute("SELECT SUM(total_amount) as total_revenue, COUNT(*) as total_orders FROM orders");
      res.json({
        total_revenue: result.rows[0].total_revenue || 0,
        total_orders: result.rows[0].total_orders || 0,
        commission_revenue: (Number(result.rows[0].total_revenue) || 0) * 0.1 // Assuming 10% commission
      });
    } catch (e) {
      res.status(500).json({ message: "Finans verileri yüklenemedi" });
    }
  });

  app.get("/api/admin/analytics", isAdmin, async (req, res) => {
    try {
      const dailyOrders = await db.execute("SELECT COUNT(*) as count FROM orders WHERE DATE(created_at) = DATE('now')");
      const dailyRevenue = await db.execute("SELECT SUM(total_amount) as total FROM orders WHERE DATE(created_at) = DATE('now')");
      const activeRestaurants = await db.execute("SELECT COUNT(*) as count FROM restaurants WHERE is_active = 1");
      const activeCouriers = await db.execute("SELECT COUNT(*) as count FROM couriers WHERE status IN ('idle', 'on_way')");

      res.json({
        daily_orders: dailyOrders.rows[0].count || 0,
        daily_revenue: dailyRevenue.rows[0].total || 0,
        active_restaurants: activeRestaurants.rows[0].count || 0,
        active_couriers: activeCouriers.rows[0].count || 0
      });
    } catch (e) {
      res.status(500).json({ message: "Analitik verileri yüklenemedi" });
    }
  });

  app.get("/api/admin/marketing", isAdmin, async (req, res) => {
    try {
      // Mocking marketing data
      res.json({
        active_campaigns: 2,
        total_coupons: 15
      });
    } catch (e) {
      res.status(500).json({ message: "Pazarlama verileri yüklenemedi" });
    }
  });

  app.get("/api/admin/system", isAdmin, async (req, res) => {
    try {
      // Mocking system data
      res.json({
        server_status: "running",
        uptime: "24h 15m",
        version: "1.0.0"
      });
    } catch (e) {
      res.status(500).json({ message: "Sistem verileri yüklenemedi" });
    }
  });

  app.get("/api/admin/orders", isAdmin, async (req, res) => {
    try {
      const result = await db.execute("SELECT o.*, r.name as restaurant_name, u.name as customer_name, c_u.name as courier_name FROM orders o JOIN restaurants r ON o.restaurant_id = r.id JOIN users u ON o.user_id = u.id LEFT JOIN users c_u ON o.courier_id = c_u.id ORDER BY o.created_at DESC");
      res.json(result.rows);
    } catch (e) {
      res.status(500).json({ message: "Siparişler yüklenemedi" });
    }
  });

  app.post("/api/admin/orders/:id", isAdmin, async (req, res) => {
    const { status, courier_id, total_amount } = req.body;
    try {
      await db.execute({
        sql: "UPDATE orders SET status = ?, courier_id = ?, total_amount = ? WHERE id = ?",
        args: [status || 'pending', courier_id || null, total_amount || 0, req.params.id],
      });
      res.json({ message: "Sipariş güncellendi" });
    } catch (e) {
      res.status(500).json({ message: "Sipariş güncellenemedi" });
    }
  });

  app.get("/api/admin/restaurants", isAdmin, async (req, res) => {
    try {
      const result = await db.execute("SELECT * FROM restaurants");
      res.json(result.rows);
    } catch (e) {
      res.status(500).json({ message: "Restoranlar yüklenemedi" });
    }
  });

  // Admin Restaurant Management (Add/Delete/Edit)
  app.post("/api/admin/restaurants/delete/:id", isAdmin, async (req, res) => {
    try {
      await db.execute({
        sql: "DELETE FROM restaurants WHERE id = ?",
        args: [req.params.id],
      });
      res.json({ message: "Restoran silindi" });
    } catch (e) {
      res.status(500).json({ message: "Silme başarısız" });
    }
  });

  app.post("/api/admin/restaurants", isAdmin, async (req, res) => {
    const { id, name, owner_id, commission_rate, is_active, is_busy, status, menu_status, operating_hours, business_type, address, latitude, longitude, service_zones } = req.body;
    try {
      if (id) {
        await db.execute({
          sql: "UPDATE restaurants SET name = ?, owner_id = ?, commission_rate = ?, is_active = ?, is_busy = ?, status = ?, menu_status = ?, operating_hours = ?, business_type = ?, address = ?, latitude = ?, longitude = ?, service_zones = ? WHERE id = ?",
          args: [name || '', owner_id || null, commission_rate || 0, is_active ? 1 : 0, is_busy ? 1 : 0, status || 'pending', menu_status || 'pending', operating_hours || '', business_type || 'restaurant', address || null, latitude || null, longitude || null, service_zones || null, id],
        });
      } else {
        await db.execute({
          sql: "INSERT INTO restaurants (id, name, owner_id, commission_rate, is_active, is_busy, status, menu_status, operating_hours, business_type, address, latitude, longitude, service_zones) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
          args: [Math.random().toString(36).substr(2, 9), name || '', owner_id || null, commission_rate || 0, is_active ? 1 : 0, is_busy ? 1 : 0, status || 'pending', menu_status || 'pending', operating_hours || '', business_type || 'restaurant', address || null, latitude || null, longitude || null, service_zones || null],
        });
      }
      res.json({ message: "İşletme kaydedildi" });
    } catch (e) {
      console.error(e);
      res.status(500).json({ message: "İşletme kaydedilemedi" });
    }
  });

  app.post("/api/admin/users", isAdmin, async (req, res) => {
    const { id, name, email, password, phone, role } = req.body;
    try {
      if (id) {
        await db.execute({
          sql: "UPDATE users SET name = ?, email = ?, phone = ?, role = ? WHERE id = ?",
          args: [name || '', email || '', phone || null, role || 'user', id],
        });
        res.json({ id, message: "Kullanıcı güncellendi" });
      } else {
        const userId = Math.random().toString(36).substr(2, 9);
        await db.execute({
          sql: "INSERT INTO users (id, name, email, password, phone, role) VALUES (?, ?, ?, ?, ?, ?)",
          args: [userId, name || '', email || '', password || '123456', phone || null, role || 'user'],
        });
        res.json({ id: userId, message: "Kullanıcı kaydedildi" });
      }
    } catch (e) {
      console.error(e);
      res.status(500).json({ message: "Kullanıcı kaydedilemedi" });
    }
  });

  app.get("/api/admin/couriers", isAdmin, async (req, res) => {
    try {
      const result = await db.execute("SELECT u.name, u.email, c.* FROM couriers c JOIN users u ON c.user_id = u.id");
      res.json(result.rows);
    } catch (e) {
      res.status(500).json({ message: "Kuryeler yüklenemedi" });
    }
  });

  app.post("/api/admin/couriers", isAdmin, async (req, res) => {
    const { user_id, commission_rate, status, vehicle_type, application_status, assigned_region, performance_score, penalties, rewards } = req.body;
    try {
      const existing = await db.execute({
        sql: "SELECT * FROM couriers WHERE user_id = ?",
        args: [user_id || '']
      });
      
      if (existing.rows.length > 0) {
        await db.execute({
          sql: "UPDATE couriers SET commission_rate = ?, status = ?, vehicle_type = ?, application_status = ?, assigned_region = ?, performance_score = ?, penalties = ?, rewards = ? WHERE user_id = ?",
          args: [commission_rate || 0, status || 'passive', vehicle_type || '', application_status || 'pending', assigned_region || '', performance_score || 0, penalties || 0, rewards || 0, user_id],
        });
      } else {
        await db.execute({
          sql: "INSERT INTO couriers (user_id, commission_rate, status, vehicle_type, application_status, assigned_region, performance_score, penalties, rewards) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
          args: [user_id || '', commission_rate || 0, status || 'passive', vehicle_type || '', application_status || 'pending', assigned_region || '', performance_score || 0, penalties || 0, rewards || 0],
        });
      }
      res.json({ message: "Kurye kaydedildi" });
    } catch (e) {
      console.error(e);
      res.status(500).json({ message: "Kurye kaydedilemedi" });
    }
  });

  app.get("/api/admin/courier-payments", isAdmin, async (req, res) => {
    try {
      const result = await db.execute("SELECT cp.*, u.name as courier_name FROM courier_payments cp JOIN users u ON cp.courier_id = u.id");
      res.json(result.rows);
    } catch (e) {
      res.status(500).json({ message: "Ödemeler yüklenemedi" });
    }
  });

  app.post("/api/admin/courier-payments", isAdmin, async (req, res) => {
    const { courier_id, amount, description } = req.body;
    try {
      await db.execute({
        sql: "INSERT INTO courier_payments (id, courier_id, amount, description) VALUES (?, ?, ?, ?)",
        args: [Math.random().toString(36).substr(2, 9), courier_id, amount, description],
      });
      res.json({ message: "Ödeme eklendi" });
    } catch (e) {
      res.status(500).json({ message: "Ödeme eklenemedi" });
    }
  });

  app.post("/api/admin/courier-payments/delete/:id", isAdmin, async (req, res) => {
    try {
      await db.execute({
        sql: "DELETE FROM courier_payments WHERE id = ?",
        args: [req.params.id],
      });
      res.json({ message: "Ödeme silindi" });
    } catch (e) {
      res.status(500).json({ message: "Ödeme silinemedi" });
    }
  });

  app.get("/api/admin/categories", isAdmin, async (req, res) => {
    try {
      const result = await db.execute("SELECT * FROM categories");
      res.json(result.rows);
    } catch (e) {
      res.status(500).json({ message: "Kategoriler yüklenemedi" });
    }
  });

  app.post("/api/admin/categories", isAdmin, async (req, res) => {
    const { id, name, restaurant_id, icon } = req.body;
    try {
      if (id) {
        await db.execute({
          sql: "UPDATE categories SET name = ?, restaurant_id = ?, icon = ? WHERE id = ?",
          args: [name || '', restaurant_id || null, icon || null, id],
        });
      } else {
        await db.execute({
          sql: "INSERT INTO categories (id, name, restaurant_id, icon) VALUES (?, ?, ?, ?)",
          args: [Math.random().toString(36).substr(2, 9), name || '', restaurant_id || null, icon || null],
        });
      }
      res.json({ message: "Kategori kaydedildi" });
    } catch (e) {
      res.status(500).json({ message: "Kategori kaydedilemedi" });
    }
  });

  app.post("/api/admin/categories/delete/:id", isAdmin, async (req, res) => {
    try {
      await db.execute({
        sql: "DELETE FROM categories WHERE id = ?",
        args: [req.params.id],
      });
      res.json({ message: "Kategori silindi" });
    } catch (e) {
      res.status(500).json({ message: "Kategori silinemedi" });
    }
  });

  app.get("/api/orders/:id", async (req, res) => {
    const authHeader = req.headers.authorization;
    if (!authHeader) return res.status(401).json({ message: "Yetkisiz erişim" });
    const token = authHeader.split(' ')[1];
    const decoded = verifyToken(token);
    if (!decoded) return res.status(401).json({ message: "Geçersiz token" });

    try {
      const order = await db.execute({
        sql: "SELECT o.*, r.name as restaurant_name, r.image_url as restaurant_image FROM orders o LEFT JOIN restaurants r ON o.restaurant_id = r.id WHERE o.id = ? AND o.user_id = ?",
        args: [req.params.id, decoded.userId],
      });

      if (order.rows.length === 0) return res.status(404).json({ message: "Sipariş bulunamadı" });

      const items = await db.execute({
        sql: "SELECT oi.*, mi.name, mi.image_url FROM order_items oi JOIN menu_items mi ON oi.menu_item_id = mi.id WHERE oi.order_id = ?",
        args: [req.params.id],
      });

      res.json({
        ...order.rows[0],
        items: items.rows,
      });
    } catch (e) {
      res.status(500).json({ message: "Sipariş detayları yüklenemedi" });
    }
  });

  app.get("/api/user/orders", async (req: any, res) => {
    const authHeader = req.headers.authorization;
    if (!authHeader) return res.status(401).json({ message: "Yetkisiz erişim" });
    const token = authHeader.split(' ')[1];
    const decoded = verifyToken(token);
    if (!decoded) return res.status(401).json({ message: "Geçersiz token" });

    try {
      const result = await db.execute({
        sql: "SELECT o.*, r.name as restaurant_name FROM orders o LEFT JOIN restaurants r ON o.restaurant_id = r.id WHERE o.user_id = ? ORDER BY o.created_at DESC",
        args: [decoded.userId],
      });
      res.json(result.rows);
    } catch (e) {
      res.status(500).json({ message: "Siparişler yüklenemedi" });
    }
  });

  app.post("/api/user/orders/:id/rate", async (req: any, res) => {
    const authHeader = req.headers.authorization;
    if (!authHeader) return res.status(401).json({ message: "Yetkisiz erişim" });
    const token = authHeader.split(' ')[1];
    const decoded = verifyToken(token);
    if (!decoded) return res.status(401).json({ message: "Geçersiz token" });

    const { rating, comment } = req.body;
    const orderId = req.params.id;

    try {
      const order = await db.execute({
        sql: "SELECT * FROM orders WHERE id = ? AND user_id = ?",
        args: [orderId, decoded.userId]
      });

      if (order.rows.length === 0) return res.status(404).json({ message: "Sipariş bulunamadı" });

      await db.execute({
        sql: "UPDATE orders SET rating = ?, comment = ? WHERE id = ?",
        args: [rating || 0, comment || null, orderId]
      });

      const restaurantId = order.rows[0].restaurant_id;
      const ratings = await db.execute({
        sql: "SELECT AVG(rating) as avg_rating FROM orders WHERE restaurant_id = ? AND rating IS NOT NULL",
        args: [restaurantId]
      });
      
      if (ratings.rows[0].avg_rating) {
        await db.execute({
          sql: "UPDATE restaurants SET rating = ? WHERE id = ?",
          args: [ratings.rows[0].avg_rating, restaurantId]
        });
      }

      res.json({ message: "Puanlama kaydedildi" });
    } catch (e) {
      console.error(e);
      res.status(500).json({ message: "Puanlama kaydedilemedi" });
    }
  });

  app.get("/api/user/profile", async (req: any, res) => {
    const authHeader = req.headers.authorization;
    if (!authHeader) return res.status(401).json({ message: "Yetkisiz erişim" });
    const token = authHeader.split(' ')[1];
    const decoded = verifyToken(token);
    if (!decoded) return res.status(401).json({ message: "Geçersiz token" });

    try {
      const result = await db.execute({
        sql: "SELECT id, name, email, phone, role, avatar_url FROM users WHERE id = ?",
        args: [decoded.userId],
      });
      res.json(result.rows[0]);
    } catch (e) {
      res.status(500).json({ message: "Profil yüklenemedi" });
    }
  });

  app.post("/api/user/profile", async (req: any, res) => {
    const authHeader = req.headers.authorization;
    if (!authHeader) return res.status(401).json({ message: "Yetkisiz erişim" });
    const token = authHeader.split(' ')[1];
    const decoded = verifyToken(token);
    if (!decoded) return res.status(401).json({ message: "Geçersiz token" });

    const { name, phone, avatar_url } = req.body;
    try {
      await db.execute({
        sql: "UPDATE users SET name = ?, phone = ?, avatar_url = ? WHERE id = ?",
        args: [name || '', phone || null, avatar_url || null, decoded.userId],
      });
      res.json({ message: "Profil güncellendi" });
    } catch (e) {
      res.status(500).json({ message: "Profil güncellenemedi" });
    }
  });


  app.post("/api/restaurant/menu-items/:id/options", isRestaurant, async (req: any, res) => {
    const { option_groups } = req.body;
    try {
      await db.execute({
        sql: "UPDATE menu_items SET option_groups = ? WHERE id = ?",
        args: [JSON.stringify(option_groups), req.params.id],
      });
      res.json({ message: "Seçenekler güncellendi" });
    } catch (e) {
      res.status(500).json({ message: "Güncelleme başarısız" });
    }
  });

  app.get("/api/restaurant/packages", isRestaurant, async (req: any, res) => {
    try {
      const result = await db.execute({
        sql: "SELECT value FROM settings WHERE key = 'subscription_packages'",
      });
      const packages = result.rows[0]?.value ? JSON.parse(result.rows[0].value as string) : [];
      res.json(packages);
    } catch (e) {
      res.status(500).json({ message: "Paketler yüklenemedi" });
    }
  });

  app.post("/api/restaurant/packages/buy", isRestaurant, async (req: any, res) => {
    const { packageId } = req.body;
    try {
      const result = await db.execute({
        sql: "SELECT value FROM settings WHERE key = 'subscription_packages'",
      });
      const packages = result.rows[0]?.value ? JSON.parse(result.rows[0].value as string) : [];
      const pkg = packages.find((p: any) => p.id === packageId);
      
      if (!pkg) return res.status(404).json({ message: "Paket bulunamadı" });

      const expiresAt = new Date();
      expiresAt.setDate(expiresAt.getDate() + pkg.duration_days);

      await db.execute({
        sql: "UPDATE restaurants SET package_type = ?, package_expires_at = ? WHERE owner_id = ?",
        args: [pkg.id, expiresAt.toISOString(), req.userId],
      });

      res.json({ message: "Paket başarıyla tanımlandı" });
    } catch (e) {
      res.status(500).json({ message: "İşlem başarısız" });
    }
  });

  // Courier Panel Routes

  app.get("/api/courier/orders", isCourier, async (req: any, res) => {
    try {
      const result = await db.execute({
        sql: "SELECT o.*, r.name as restaurant_name, r.latitude as restaurant_lat, r.longitude as restaurant_lng, r.address as restaurant_address, u.name as customer_name, u.phone as customer_phone FROM orders o JOIN restaurants r ON o.restaurant_id = r.id JOIN users u ON o.user_id = u.id WHERE o.courier_id = ? AND o.status NOT IN ('delivered', 'cancelled')",
        args: [req.userId],
      });
      res.json(result.rows);
    } catch (e) {
      res.status(500).json({ message: "Siparişler yüklenemedi" });
    }
  });

  app.get("/api/courier/active-order", isCourier, async (req: any, res) => {
    try {
      const result = await db.execute({
        sql: "SELECT o.*, r.name as restaurant_name, r.latitude as restaurant_lat, r.longitude as restaurant_lng, r.address as restaurant_address, u.name as customer_name, u.phone as customer_phone FROM orders o JOIN restaurants r ON o.restaurant_id = r.id JOIN users u ON o.user_id = u.id WHERE o.courier_id = ? AND o.status NOT IN ('delivered', 'cancelled') LIMIT 1",
        args: [req.userId],
      });
      res.json(result.rows[0] || null);
    } catch (e) {
      res.status(500).json({ message: "Aktif sipariş yüklenemedi" });
    }
  });

  app.get("/api/courier/history", isCourier, async (req: any, res) => {
    try {
      const result = await db.execute({
        sql: "SELECT o.*, r.name as restaurant_name FROM orders o JOIN restaurants r ON o.restaurant_id = r.id WHERE o.courier_id = ? AND o.status = 'delivered' ORDER BY o.created_at DESC",
        args: [req.userId],
      });
      res.json(result.rows);
    } catch (e) {
      res.status(500).json({ message: "Sipariş geçmişi yüklenemedi" });
    }
  });

  // Courier Earnings Routes
  app.get("/api/courier/earnings", isCourier, async (req: any, res) => {
    try {
      const result = await db.execute({
        sql: "SELECT * FROM courier_earnings WHERE courier_id = ? ORDER BY created_at DESC",
        args: [req.userId]
      });
      res.json(result.rows);
    } catch (e) {
      res.status(500).json({ message: "Kazançlar yüklenemedi" });
    }
  });

  app.get("/api/admin/courier-earnings", isAdmin, async (req, res) => {
    try {
      const result = await db.execute(`
        SELECT e.*, u.name as courier_name 
        FROM courier_earnings e 
        JOIN users u ON e.courier_id = u.id 
        ORDER BY e.created_at DESC
      `);
      res.json(result.rows);
    } catch (e) {
      res.status(500).json({ message: "Kazançlar yüklenemedi" });
    }
  });

  app.post("/api/admin/courier-earnings/adjust", isAdmin, async (req: any, res) => {
    const { courier_id, amount, reason } = req.body;
    try {
      await db.execute({
        sql: "INSERT INTO courier_earnings (id, courier_id, amount, type, status) VALUES (?, ?, ?, ?, ?)",
        args: [Math.random().toString(36).substr(2, 9), courier_id, amount, 'adjustment', 'paid']
      });
      
      await db.execute({
        sql: "UPDATE couriers SET total_earnings = total_earnings + ? WHERE user_id = ?",
        args: [amount, courier_id]
      });

      res.json({ message: "Bakiye düzeltildi" });
    } catch (e) {
      res.status(500).json({ message: "İşlem başarısız" });
    }
  });

  app.post("/api/admin/courier-earnings/:id/pay", isAdmin, async (req, res) => {
    try {
      const earning = await db.execute({
        sql: "SELECT * FROM courier_earnings WHERE id = ?",
        args: [req.params.id]
      });
      
      if (earning.rows[0]?.status === 'paid') {
        return res.status(400).json({ message: "Zaten ödendi" });
      }

      await db.execute({
        sql: "UPDATE courier_earnings SET status = 'paid' WHERE id = ?",
        args: [req.params.id]
      });

      const amount = earning.rows[0].amount as number + (earning.rows[0].distance_bonus as number || 0) + (earning.rows[0].dynamic_bonus as number || 0) + (earning.rows[0].waiting_bonus as number || 0) + (earning.rows[0].tip as number || 0);

      await db.execute({
        sql: "UPDATE couriers SET total_earnings = total_earnings + ?, pending_earnings = pending_earnings - ? WHERE user_id = ?",
        args: [amount, amount, earning.rows[0].courier_id]
      });

      res.json({ message: "Ödeme yapıldı" });
    } catch (e) {
      res.status(500).json({ message: "Ödeme işlemi başarısız" });
    }
  });

  // Helper function to calculate distance
  function calculateDistance(lat1: number, lon1: number, lat2: number, lon2: number) {
    const R = 6371; // km
    const dLat = (lat2 - lat1) * Math.PI / 180;
    const dLon = (lon2 - lon1) * Math.PI / 180;
    const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
      Math.sin(dLon / 2) * Math.sin(dLon / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return R * c;
  }

  app.post("/api/courier/orders/:id/status", isCourier, async (req: any, res) => {
    const { status } = req.body;
    try {
      // Only allow couriers to set 'on_way' or 'delivered'
      if (status !== 'on_way' && status !== 'delivered') {
        return res.status(400).json({ message: "Geçersiz durum" });
      }

      const orderResult = await db.execute({
        sql: "SELECT o.*, r.latitude as r_lat, r.longitude as r_lng FROM orders o JOIN restaurants r ON o.restaurant_id = r.id WHERE o.id = ?",
        args: [req.params.id]
      });
      const order = orderResult.rows[0];

      if (status === 'delivered' && order.status !== 'delivered') {
        // Calculate earnings
        const settingsResult = await db.execute("SELECT * FROM settings");
        const settings: Record<string, string> = {};
        settingsResult.rows.forEach(row => {
          settings[row.key as string] = row.value as string;
        });

        const baseFee = parseFloat(settings.courier_base_fee || '20');
        const dist36 = parseFloat(settings.courier_dist_3_6 || '10');
        const dist6plus = parseFloat(settings.courier_dist_6_plus || '20');
        const busyBonus = parseFloat(settings.busy_hour_bonus || '5');

        const distance = calculateDistance(
          order.r_lat as number, order.r_lng as number,
          order.delivery_lat as number, order.delivery_lng as number
        );

        let distanceBonus = 0;
        if (distance > 6) distanceBonus = dist6plus;
        else if (distance > 3) distanceBonus = dist36;

        let dynamicBonus = 0;
        const hour = new Date().getHours();
        if (hour >= 18 && hour <= 22) dynamicBonus = busyBonus;

        const totalEarning = baseFee + distanceBonus + dynamicBonus;

        await db.execute({
          sql: "INSERT INTO courier_earnings (id, courier_id, order_id, amount, distance_bonus, dynamic_bonus, status) VALUES (?, ?, ?, ?, ?, ?, ?)",
          args: [Math.random().toString(36).substr(2, 9), req.userId, req.params.id, baseFee, distanceBonus, dynamicBonus, 'pending']
        });

        await db.execute({
          sql: "UPDATE couriers SET pending_earnings = pending_earnings + ? WHERE user_id = ?",
          args: [totalEarning, req.userId]
        });

        await db.execute({
          sql: "UPDATE orders SET courier_earnings = ? WHERE id = ?",
          args: [totalEarning, req.params.id]
        });
      }

      await db.execute({
        sql: "UPDATE orders SET status = ? WHERE id = ? AND courier_id = ?",
        args: [status, req.params.id, req.userId],
      });
      res.json({ message: "Sipariş durumu güncellendi" });
    } catch (e) {
      console.error(e);
      res.status(500).json({ message: "Sipariş güncellenemedi" });
    }
  });

  app.get("/api/courier/stats", isCourier, async (req: any, res) => {
    try {
      const stats = await db.execute({
        sql: "SELECT COUNT(*) as completed_orders, SUM(total_amount * 0.05) as earnings FROM orders WHERE courier_id = ? AND status = 'delivered'",
        args: [req.userId],
      });
      const rating = await db.execute({
        sql: "SELECT rating FROM couriers WHERE user_id = ?",
        args: [req.userId],
      });
      res.json({
        completed_orders: stats.rows[0].completed_orders,
        earnings: stats.rows[0].earnings || 0,
        rating: rating.rows[0]?.rating || 5.0
      });
    } catch (e) {
      res.status(500).json({ message: "İstatistikler yüklenemedi" });
    }
  });

  app.get("/api/courier/heatmap", isCourier, async (req: any, res) => {
    try {
      const result = await db.execute("SELECT latitude, longitude FROM orders WHERE status = 'pending' OR status = 'preparing'");
      res.json(result.rows);
    } catch (e) {
      res.status(500).json({ message: "Isı haritası verileri yüklenemedi" });
    }
  });

  app.get("/api/restaurant/my-restaurant", isRestaurant, async (req: any, res) => {
    try {
      const result = await db.execute({
        sql: "SELECT * FROM restaurants WHERE owner_id = ?",
        args: [req.userId],
      });
      res.json(result.rows[0]);
    } catch (e) {
      res.status(500).json({ message: "Restoran bilgileri yüklenemedi" });
    }
  });

  app.get("/api/restaurant/analytics", isRestaurant, async (req: any, res) => {
    try {
      const restaurant = await db.execute({ sql: "SELECT id FROM restaurants WHERE owner_id = ?", args: [req.userId] });
      const rId = restaurant.rows[0]?.id;
      
      const totalOrders = await db.execute({ sql: "SELECT COUNT(*) as count FROM orders WHERE restaurant_id = ?", args: [rId] });
      const totalRevenue = await db.execute({ sql: "SELECT SUM(total_amount) as total FROM orders WHERE restaurant_id = ?", args: [rId] });
      const topProduct = await db.execute({ 
        sql: "SELECT m.name FROM menu_items m JOIN order_items oi ON m.id = oi.menu_item_id JOIN orders o ON oi.order_id = o.id WHERE o.restaurant_id = ? GROUP BY m.id ORDER BY COUNT(*) DESC LIMIT 1", 
        args: [rId] 
      });

      res.json({
        total_orders: totalOrders.rows[0].count || 0,
        total_revenue: totalRevenue.rows[0].total || 0,
        top_product: topProduct.rows[0]?.name || "Henüz veri yok"
      });
    } catch (e) {
      res.status(500).json({ message: "Analitik verileri yüklenemedi" });
    }
  });

  app.get("/api/restaurant/finance", isRestaurant, async (req: any, res) => {
    try {
      // Mock data for now
      res.json({
        commission_rate: 10,
        net_earnings: 13905,
        payment_history: [
          { date: '2026-03-27', amount: 5000, deduction: 500 },
          { date: '2026-03-26', amount: 4500, deduction: 450 },
        ]
      });
    } catch (e) {
      res.status(500).json({ message: "Finans verileri yüklenemedi" });
    }
  });

  app.post("/api/restaurant/update", isRestaurant, async (req: any, res) => {
    const { name, description, image_url, cuisine_type, min_order_amount, is_active, is_busy, address, latitude, longitude, service_zones } = req.body;
    try {
      await db.execute({
        sql: "UPDATE restaurants SET name = ?, description = ?, image_url = ?, cuisine_type = ?, min_order_amount = ?, is_active = ?, is_busy = ?, address = ?, latitude = ?, longitude = ?, service_zones = ? WHERE owner_id = ?",
        args: [name || '', description || null, image_url || null, cuisine_type || '', min_order_amount || 0, is_active ? 1 : 0, is_busy ? 1 : 0, address || null, latitude || null, longitude || null, service_zones || null, req.userId],
      });
      res.json({ message: "Restoran güncellendi" });
    } catch (e) {
      res.status(500).json({ message: "Güncelleme başarısız" });
    }
  });

  app.get("/api/restaurant/menu", isRestaurant, async (req: any, res) => {
    try {
      const restaurant = await db.execute({ sql: "SELECT id FROM restaurants WHERE owner_id = ?", args: [req.userId] });
      const rId = restaurant.rows[0]?.id;
      const result = await db.execute({ sql: "SELECT * FROM menu_items WHERE restaurant_id = ?", args: [rId] });
      res.json(result.rows);
    } catch (e) {
      res.status(500).json({ message: "Menü yüklenemedi" });
    }
  });

  app.post("/api/restaurant/menu", isRestaurant, async (req: any, res) => {
    const { id, category_id, name, description, price, image_url, is_available, is_campaign, campaign_price } = req.body;
    try {
      const restaurant = await db.execute({ sql: "SELECT id FROM restaurants WHERE owner_id = ?", args: [req.userId] });
      const rId = restaurant.rows[0]?.id;
      if (!rId) return res.status(404).json({ message: "Restoran bulunamadı" });
      
      if (id) {
        await db.execute({
          sql: "UPDATE menu_items SET category_id = ?, name = ?, description = ?, price = ?, image_url = ?, is_available = ?, is_campaign = ?, campaign_price = ? WHERE id = ? AND restaurant_id = ?",
          args: [category_id || null, name || '', description || null, price || 0, image_url || null, is_available ? 1 : 0, is_campaign ? 1 : 0, campaign_price || null, id, rId],
        });
      } else {
        await db.execute({
          sql: "INSERT INTO menu_items (id, category_id, restaurant_id, name, description, price, image_url, is_available, is_campaign, campaign_price) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
          args: [Math.random().toString(36).substr(2, 9), category_id || null, rId, name || '', description || null, price || 0, image_url || null, is_available ? 1 : 0, is_campaign ? 1 : 0, campaign_price || null],
        });
      }
      res.json({ message: "Menü öğesi kaydedildi" });
    } catch (e) {
      console.error(e);
      res.status(500).json({ message: "Kaydetme başarısız" });
    }
  });

  app.get("/api/restaurant/orders", isRestaurant, async (req: any, res) => {
    try {
      const restaurant = await db.execute({ sql: "SELECT id FROM restaurants WHERE owner_id = ?", args: [req.userId] });
      const rId = restaurant.rows[0]?.id;
      const result = await db.execute({ sql: "SELECT o.*, u.name as customer_name FROM orders o JOIN users u ON o.user_id = u.id WHERE o.restaurant_id = ? ORDER BY o.created_at DESC", args: [rId] });
      res.json(result.rows);
    } catch (e) {
      res.status(500).json({ message: "Siparişler yüklenemedi" });
    }
  });

  app.post("/api/restaurant/orders/:id/status", isRestaurant, async (req, res) => {
    const { status } = req.body;
    try {
      await db.execute({
        sql: "UPDATE orders SET status = ? WHERE id = ?",
        args: [status, req.params.id],
      });
      res.json({ message: "Sipariş durumu güncellendi" });
    } catch (e) {
      res.status(500).json({ message: "Güncelleme başarısız" });
    }
  });

  app.get("/api/restaurant/couriers", isRestaurant, async (req, res) => {
    try {
      const result = await db.execute("SELECT u.name, c.* FROM couriers c JOIN users u ON c.user_id = u.id");
      res.json(result.rows);
    } catch (e) {
      res.status(500).json({ message: "Kuryeler yüklenemedi" });
    }
  });

  // Advanced Features Routes
  app.get("/api/campaigns", async (req, res) => {
    try {
      const result = await db.execute("SELECT * FROM campaigns WHERE is_active = 1 AND (end_date IS NULL OR end_date > CURRENT_TIMESTAMP)");
      res.json(result.rows);
    } catch (e) {
      res.status(500).json({ message: "Kampanyalar yüklenemedi" });
    }
  });

  app.post("/api/coupons/validate", authenticate, async (req: any, res) => {
    const { code, restaurantId, totalAmount } = req.body;
    try {
      const result = await db.execute({
        sql: "SELECT * FROM coupons WHERE code = ? AND is_active = 1 AND (valid_until IS NULL OR valid_until > CURRENT_TIMESTAMP)",
        args: [code]
      });
      const coupon = result.rows[0];

      if (!coupon) return res.status(404).json({ message: "Geçersiz veya süresi dolmuş kupon" });
      if (coupon.restaurant_id && coupon.restaurant_id !== restaurantId) {
        return res.status(400).json({ message: "Bu kupon bu restoran için geçerli değil" });
      }
      if (totalAmount < (coupon.min_order_amount as number)) {
        return res.status(400).json({ message: `Minimum sepet tutarı ${coupon.min_order_amount} TL olmalıdır` });
      }
      if (coupon.usage_limit && (coupon.used_count as number) >= (coupon.usage_limit as number)) {
        return res.status(400).json({ message: "Kupon kullanım limiti dolmuş" });
      }

      res.json(coupon);
    } catch (e) {
      res.status(500).json({ message: "Kupon doğrulanamadı" });
    }
  });

  app.get("/api/cart", authenticate, async (req: any, res) => {
    try {
      const result = await db.execute({
        sql: "SELECT c.*, m.name, m.price, m.image_url FROM cart_items c JOIN menu_items m ON c.menu_item_id = m.id WHERE c.user_id = ?",
        args: [req.userId]
      });
      res.json(result.rows);
    } catch (e) {
      res.status(500).json({ message: "Sepet yüklenemedi" });
    }
  });

  app.post("/api/cart", authenticate, async (req: any, res) => {
    const { restaurantId, menuItemId, quantity, options } = req.body;
    try {
      const id = Math.random().toString(36).substr(2, 9);
      await db.execute({
        sql: "INSERT INTO cart_items (id, user_id, restaurant_id, menu_item_id, quantity, options) VALUES (?, ?, ?, ?, ?, ?)",
        args: [id, req.userId, restaurantId, menuItemId, quantity, JSON.stringify(options || [])]
      });
      res.json({ id, message: "Sepete eklendi" });
    } catch (e) {
      res.status(500).json({ message: "Sepete eklenemedi" });
    }
  });

  app.delete("/api/cart", authenticate, async (req: any, res) => {
    try {
      await db.execute({
        sql: "DELETE FROM cart_items WHERE user_id = ?",
        args: [req.userId]
      });
      res.json({ message: "Sepet temizlendi" });
    } catch (e) {
      res.status(500).json({ message: "Sepet temizlenemedi" });
    }
  });

  app.post("/api/reviews", authenticate, async (req: any, res) => {
    const { restaurantId, orderId, ratingSpeed, ratingTaste, ratingService, comment } = req.body;
    try {
      const id = Math.random().toString(36).substr(2, 9);
      await db.execute({
        sql: "INSERT INTO reviews (id, user_id, restaurant_id, order_id, rating_speed, rating_taste, rating_service, comment) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
        args: [id, req.userId, restaurantId, orderId, ratingSpeed, ratingTaste, ratingService, comment]
      });
      
      // Update restaurant rating
      const ratings = await db.execute({
        sql: "SELECT AVG((rating_speed + rating_taste + rating_service) / 3.0) as avg_rating FROM reviews WHERE restaurant_id = ?",
        args: [restaurantId]
      });
      await db.execute({
        sql: "UPDATE restaurants SET rating = ? WHERE id = ?",
        args: [ratings.rows[0].avg_rating, restaurantId]
      });

      res.json({ message: "Değerlendirmeniz için teşekkürler" });
    } catch (e) {
      res.status(500).json({ message: "Değerlendirme gönderilemedi" });
    }
  });

  app.get("/api/orders/:id/messages", authenticate, async (req: any, res) => {
    try {
      const result = await db.execute({
        sql: "SELECT * FROM courier_messages WHERE order_id = ? ORDER BY created_at ASC",
        args: [req.params.id]
      });
      res.json(result.rows);
    } catch (e) {
      res.status(500).json({ message: "Mesajlar yüklenemedi" });
    }
  });

  app.post("/api/orders/:id/messages", authenticate, async (req: any, res) => {
    const { receiverId, message } = req.body;
    try {
      const id = Math.random().toString(36).substr(2, 9);
      await db.execute({
        sql: "INSERT INTO courier_messages (id, order_id, sender_id, receiver_id, message) VALUES (?, ?, ?, ?, ?)",
        args: [id, req.params.id, req.userId, receiverId, message]
      });
      
      io.to(`order_${req.params.id}`).emit("new_message", { id, senderId: req.userId, message });
      
      res.json({ id, message: "Mesaj gönderildi" });
    } catch (e) {
      res.status(500).json({ message: "Mesaj gönderilemedi" });
    }
  });

  app.post("/api/support/tickets", authenticate, async (req: any, res) => {
    const { subject, message } = req.body;
    try {
      const ticketId = Math.random().toString(36).substr(2, 9);
      await db.execute({
        sql: "INSERT INTO support_tickets (id, user_id, subject) VALUES (?, ?, ?)",
        args: [ticketId, req.userId, subject]
      });

      const msgId = Math.random().toString(36).substr(2, 9);
      await db.execute({
        sql: "INSERT INTO support_messages (id, ticket_id, sender_id, message) VALUES (?, ?, ?, ?)",
        args: [msgId, ticketId, req.userId, message]
      });

      // Bot response
      const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY || "" });
      const response = await ai.models.generateContent({
        model: "gemini-3-flash-preview",
        contents: `Kullanıcı destek talebi açtı. Konu: ${subject}. Mesaj: ${message}. Lütfen Yemeksepeti tarzında nazik bir bot cevabı ver.`,
      });

      const botMsgId = Math.random().toString(36).substr(2, 9);
      await db.execute({
        sql: "INSERT INTO support_messages (id, ticket_id, sender_id, message, is_bot) VALUES (?, ?, ?, ?, ?)",
        args: [botMsgId, ticketId, 'bot', response.text || "Size en kısa sürede dönüş yapacağız.", 1]
      });

      res.json({ ticketId, botResponse: response.text });
    } catch (e) {
      res.status(500).json({ message: "Destek talebi oluşturulamadı" });
    }
  });

  app.get("/api/support/tickets", authenticate, async (req: any, res) => {
    try {
      const result = await db.execute({
        sql: "SELECT * FROM support_tickets WHERE user_id = ? ORDER BY created_at DESC",
        args: [req.userId]
      });
      res.json(result.rows);
    } catch (e) {
      res.status(500).json({ message: "Talepler yüklenemedi" });
    }
  });

  app.post("/api/orders/:id/refund", isRestaurant, async (req, res) => {
    const { amount, reason } = req.body;
    try {
      await db.execute({
        sql: "UPDATE orders SET refund_amount = ?, refund_status = ?, status = 'cancelled' WHERE id = ?",
        args: [amount, amount > 0 ? 'partial' : 'full', req.params.id]
      });
      res.json({ message: "İade işlemi başlatıldı" });
    } catch (e) {
      res.status(500).json({ message: "İade işlemi başarısız" });
    }
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  server.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
