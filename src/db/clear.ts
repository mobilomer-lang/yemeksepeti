import { db } from './index';

async function clear() {
  console.log('🧹 Clearing database...');
  await db.execute('PRAGMA foreign_keys = OFF');
  await db.execute('DELETE FROM menu_items');
  await db.execute('DELETE FROM categories');
  await db.execute('DELETE FROM restaurants');
  await db.execute("DELETE FROM users WHERE role = 'restaurant'");
  await db.execute('PRAGMA foreign_keys = ON');
  console.log('✅ Database cleared!');
}
clear();
