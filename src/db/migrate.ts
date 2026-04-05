import { db } from './index';

async function migrate() {
  console.log('🚀 Starting migration...');

  try {
    // Users table
    await db.execute(`
      CREATE TABLE IF NOT EXISTS users (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        email TEXT UNIQUE NOT NULL,
        password TEXT NOT NULL,
        phone TEXT,
        role TEXT DEFAULT 'user', -- user, restaurant, courier, admin
        avatar_url TEXT,
        status TEXT DEFAULT 'active', -- active, banned
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )
    `);
    try { await db.execute("ALTER TABLE users ADD COLUMN status TEXT DEFAULT 'active'"); } catch (e) {}

    // Courier Performance
    await db.execute(`
      CREATE TABLE IF NOT EXISTS courier_performance (
        user_id TEXT PRIMARY KEY,
        total_orders INTEGER DEFAULT 0,
        rating REAL DEFAULT 5.0,
        FOREIGN KEY (user_id) REFERENCES users(id)
      )
    `);

    // Courier Penalties/Rewards
    await db.execute(`
      CREATE TABLE IF NOT EXISTS courier_penalties_rewards (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        type TEXT NOT NULL, -- penalty, reward
        amount REAL NOT NULL,
        reason TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (user_id) REFERENCES users(id)
      )
    `);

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
        owner_id TEXT NOT NULL,
        name TEXT NOT NULL,
        description TEXT,
        image_url TEXT,
        cuisine_type TEXT,
        rating REAL DEFAULT 0,
        delivery_time TEXT,
        min_order_amount REAL DEFAULT 0,
        commission_rate REAL DEFAULT 10.0, -- Default 10%
        is_active BOOLEAN DEFAULT 1,
        address TEXT,
        latitude REAL,
        longitude REAL,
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
        is_campaign BOOLEAN DEFAULT 0,
        campaign_price REAL,
        allergens TEXT,
        stock_quantity INTEGER DEFAULT -1, -- -1 for infinite
        available_hours TEXT, -- JSON or string range
        FOREIGN KEY (category_id) REFERENCES categories(id),
        FOREIGN KEY (restaurant_id) REFERENCES restaurants(id)
      )
    `);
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
        status TEXT DEFAULT 'pending', -- pending, preparing, on_way, delivered, cancelled
        total_amount REAL NOT NULL,
        delivery_fee REAL DEFAULT 0,
        delivery_address TEXT NOT NULL,
        payment_method TEXT NOT NULL, -- card, cash, food_card
        payment_status TEXT DEFAULT 'pending',
        notes TEXT,
        scheduled_at DATETIME,
        refund_amount REAL DEFAULT 0,
        refund_status TEXT, -- none, partial, full
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (user_id) REFERENCES users(id),
        FOREIGN KEY (restaurant_id) REFERENCES restaurants(id),
        FOREIGN KEY (courier_id) REFERENCES users(id)
      )
    `);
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
        options TEXT, -- JSON string of selected options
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

    // Couriers table (Extended info)
    await db.execute(`
      CREATE TABLE IF NOT EXISTS couriers (
        user_id TEXT PRIMARY KEY,
        vehicle_type TEXT,
        status TEXT DEFAULT 'idle', -- idle, on_way, passive
        commission_rate REAL DEFAULT 5.0, -- Default 5%
        current_latitude REAL,
        current_longitude REAL,
        FOREIGN KEY (user_id) REFERENCES users(id)
      )
    `);

    // Notifications table
    await db.execute(`
      CREATE TABLE IF NOT EXISTS notifications (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        title TEXT NOT NULL,
        message TEXT NOT NULL,
        is_read BOOLEAN DEFAULT 0,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (user_id) REFERENCES users(id)
      )
    `);

    // Settings table (for POS config, etc.)
    await db.execute(`
      CREATE TABLE IF NOT EXISTS settings (
        key TEXT PRIMARY KEY,
        value TEXT NOT NULL
      )
    `);

    console.log('✅ Migration completed successfully!');
  } catch (error) {
    console.error('❌ Migration failed:', error);
    process.exit(1);
  }
}

migrate();
