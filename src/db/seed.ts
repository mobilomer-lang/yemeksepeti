import { db } from './index';
import { randomUUID } from 'node:crypto';

async function seed() {
  console.log('🌱 Seeding database...');

  // Create a default user for restaurants
  const ownerId = randomUUID();
  try {
    await db.execute({
      sql: 'INSERT INTO users (id, name, email, password, role) VALUES (?, ?, ?, ?, ?)',
      args: [ownerId, 'Restaurant Owner', 'owner@example.com', 'password123', 'restaurant']
    });
  } catch (e) {
    console.log('User already exists, skipping.');
  }

  const categoriesData = [
    { name: 'Burger', count: 5 },
    { name: 'Pizza', count: 5 },
    { name: 'Sushi', count: 3 },
    { name: 'Tatlı', count: 3 },
    { name: 'İçecek', count: 5 },
    { name: 'Kebap', count: 5 },
    { name: 'Ev Yemekleri', count: 5 }
  ];
  
  // Create restaurants
  for (const cat of categoriesData) {
    for (let i = 0; i < cat.count; i++) {
        const restaurantId = randomUUID();
        // Use specific keywords for better relevance
        let keyword = cat.name.toLowerCase();
        if (keyword === 'ev yemekleri') keyword = 'home-cooked-meal';
        else if (keyword === 'tatlı') keyword = 'dessert';
        else if (keyword === 'içecek') keyword = 'beverage';
        else if (keyword === 'kebap') keyword = 'kebab';
        
        const restaurantImageUrl = `https://loremflickr.com/800/600/${keyword},restaurant`;
        await db.execute({
            sql: 'INSERT INTO restaurants (id, owner_id, name, cuisine_type, is_active, status, image_url) VALUES (?, ?, ?, ?, ?, ?, ?)',
            args: [restaurantId, ownerId, `${cat.name} Restaurant ${i+1}`, cat.name, 1, 'approved', restaurantImageUrl]
        });
        
        // Create category for the restaurant
        const categoryId = randomUUID();
        await db.execute({
            sql: 'INSERT INTO categories (id, restaurant_id, name) VALUES (?, ?, ?)',
            args: [categoryId, restaurantId, cat.name]
        });

        // Create menu item
        const menuItemImageUrl = `https://loremflickr.com/400/300/${keyword},food`;
        await db.execute({
            sql: 'INSERT INTO menu_items (id, category_id, restaurant_id, name, price, image_url) VALUES (?, ?, ?, ?, ?, ?)',
            args: [randomUUID(), categoryId, restaurantId, `${cat.name} Item ${i+1}`, 100, menuItemImageUrl]
        });
    }
  }
  
  console.log('✅ Seeding completed successfully!');
}
seed();
