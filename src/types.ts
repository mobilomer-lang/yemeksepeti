export interface User {
  id: string;
  name: string;
  email: string;
  phone?: string;
  role: 'user' | 'restaurant' | 'courier' | 'admin';
  avatar_url?: string;
  address?: string;
  latitude?: number;
  longitude?: number;
}

export interface ServiceZone {
  id: string;
  name: string;
  type: 'polygon' | 'circle';
  path?: { lat: number; lng: number }[];
  center?: { lat: number; lng: number };
  radius?: number;
  delivery_fee: number;
  min_order_amount: number;
  delivery_time_minutes: number;
}

export interface Restaurant {
  id: string;
  name: string;
  description: string;
  image_url: string;
  cuisine_type: string;
  rating: number;
  delivery_time: string;
  min_order_amount: number;
  is_active: boolean;
  is_busy: boolean;
  address: string;
  latitude: number;
  longitude: number;
  service_zones?: string; // JSON string of zones (Polygon/Circle)
  business_type: 'restaurant' | 'market';
  package_type?: 'standard' | 'gold' | 'unlimited';
  payment_settings?: {
    paytr_merchant_id?: string;
    paytr_merchant_key?: string;
    paytr_merchant_salt?: string;
    is_active?: boolean;
  };
}

export interface MenuItemOption {
  id: string;
  name: string;
  price: number;
  is_available: boolean;
}

export interface MenuItemOptionGroup {
  id: string;
  name: string;
  is_required: boolean;
  min_selection?: number;
  max_selection?: number;
  options: MenuItemOption[];
}

export interface MenuItem {
  id: string;
  category_id: string;
  restaurant_id: string;
  name: string;
  description: string;
  price: number;
  image_url: string;
  is_available: boolean;
  allergens?: string;
  option_groups?: MenuItemOptionGroup[];
  stock_quantity?: number;
  available_hours?: string;
}

export interface CartItem extends MenuItem {
  quantity: number;
  selectedOptions?: any[];
}

export interface Order {
  id: string;
  user_id: string;
  restaurant_id: string;
  courier_id?: string;
  status: 'pending' | 'preparing' | 'on_way' | 'delivered' | 'cancelled';
  courier_status?: 'assigned' | 'at_restaurant' | 'picked_up' | 'at_customer' | 'delivered';
  total_amount: number;
  delivery_fee?: number;
  delivery_address: string;
  delivery_lat?: number;
  delivery_lng?: number;
  payment_method: 'card' | 'cash' | 'food_card';
  payment_status: 'pending' | 'paid';
  notes?: string;
  scheduled_at?: string;
  refund_amount?: number;
  refund_status?: 'none' | 'partial' | 'full';
  created_at: string;
  items: CartItem[];
  is_batch?: boolean;
  batch_id?: string;
}

export interface Coupon {
  id: string;
  code: string;
  discount_type: 'percent' | 'fixed';
  discount_value: number;
  min_order_amount: number;
  usage_limit?: number;
  used_count?: number;
  restaurant_id?: string;
  valid_until?: string;
  is_active: boolean;
}

export interface Campaign {
  id: string;
  title: string;
  description: string;
  image_url: string;
  type: string;
  config: string;
  start_date: string;
  end_date: string;
  is_active: boolean;
}

export interface Message {
  id: string;
  order_id: string;
  sender_id: string;
  receiver_id: string;
  message: string;
  created_at: string;
}

export interface SupportTicket {
  id: string;
  user_id: string;
  subject: string;
  status: 'open' | 'closed';
  created_at: string;
}

export interface SupportMessage {
  id: string;
  ticket_id: string;
  sender_id: string;
  message: string;
  is_bot: boolean;
  created_at: string;
}

export interface CourierProfile {
  id: string;
  user_id: string;
  is_online: boolean;
  daily_earnings: number;
  cash_collected: number;
  rating: number;
  total_deliveries: number;
  badges: string[];
  vehicle_type: 'bike' | 'moto' | 'car';
  current_lat?: number;
  current_lng?: number;
}

export interface AdminSettings {
  payment_methods: {
    paytr: {
      is_active: boolean;
      merchant_id: string;
      merchant_key: string;
      merchant_salt: string;
    };
    cash_on_delivery: boolean;
  };
  subscription_packages: {
    id: string;
    name: string;
    price: number;
    features: string[];
  }[];
}
