import React, { useState, useEffect, useRef } from 'react';
import { NavLink } from 'react-router-dom';
import { 
  Settings, Store, Truck, Plus, Save, Trash2, Upload, Layout as LayoutIcon, 
  User, CreditCard, BarChart, PieChart, Megaphone, ShieldCheck, Users, Star,
  ClipboardList, LayoutDashboard, Utensils, Tag, Cpu, ChevronRight, Search, 
  Bell, ArrowLeft, CheckCircle2, AlertCircle, X, Menu, Filter, Download, 
  ExternalLink, Eye, Edit, MoreVertical, LogOut, Home, Clock, MapPin, Power, Package
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { MapContainer, TileLayer, Marker, useMap, useMapEvents } from 'react-leaflet';
import L from 'leaflet';

// Fix for default marker icon in Leaflet
import icon from 'leaflet/dist/images/marker-icon.png';
import iconShadow from 'leaflet/dist/images/marker-shadow.png';

let DefaultIcon = L.icon({
    iconUrl: icon,
    shadowUrl: iconShadow,
    iconSize: [25, 41],
    iconAnchor: [12, 41]
});

L.Marker.prototype.options.icon = DefaultIcon;

function ChangeView({ center }: { center: [number, number] }) {
  const map = useMap();
  useEffect(() => {
    map.setView(center);
  }, [center, map]);
  return null;
}

function MapEventsHandler({ onLocationSelect }: { onLocationSelect: (lat: number, lng: number) => void }) {
  useMapEvents({
    click(e) {
      onLocationSelect(e.latlng.lat, e.latlng.lng);
    },
  });
  return null;
}
import { toast } from 'sonner';
import { useAppContext } from '../AppContext';

interface PosConfig {
  merchantId: string;
  apiKey: string;
  secretKey: string;
  environment: 'sandbox' | 'production';
}

interface Restaurant {
  id: string;
  name: string;
  owner_id: string;
  commission_rate: number;
  is_active: boolean;
  status: 'pending' | 'approved' | 'rejected';
  operating_hours: string;
  menu_status: 'approved' | 'pending' | 'needs_revision';
  region: string;
  business_type?: 'restaurant' | 'market';
}

interface Courier {
  user_id: string;
  name: string;
  email: string;
  commission_rate: number;
  status: 'idle' | 'on_way' | 'passive';
  vehicle_type: string;
  application_status: 'pending' | 'approved' | 'rejected';
  performance_score: number;
  assigned_region: string;
  penalties: number;
  rewards: number;
}

export default function Admin() {
  const { settings: globalSettings, refreshSettings } = useAppContext();
  const [activeTab, setActiveTab] = useState<'general' | 'pos' | 'restaurants' | 'markets' | 'couriers' | 'users' | 'finance' | 'analytics' | 'marketing' | 'system' | 'payments' | 'categories' | 'packages' | 'blacklist' | 'ban_logs' | 'courier_earnings'>('general');
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);

  const navGroups = [
    {
      title: 'Yönetim',
      items: [
        { id: 'orders', label: 'Siparişler', desc: 'Tüm siparişler', icon: ClipboardList, color: 'text-orange-600', bg: 'bg-orange-50' },
        { id: 'categories', label: 'Kategoriler', desc: 'Menü grupları', icon: LayoutIcon, color: 'text-blue-500', bg: 'bg-blue-50' },
        { id: 'restaurants', label: 'Restoranlar', desc: 'İşletme ayarları', icon: Utensils, color: 'text-orange-500', bg: 'bg-orange-50' },
        { id: 'markets', label: 'Marketler', desc: 'Market yönetimi', icon: Store, color: 'text-blue-600', bg: 'bg-blue-50' },
        { id: 'couriers', label: 'Kuryeler', desc: 'Saha personeli', icon: Truck, color: 'text-emerald-500', bg: 'bg-emerald-50' },
      ]
    },
    {
      title: 'Kullanıcılar',
      items: [
        { id: 'users', label: 'Kullanıcılar', desc: 'Müşteri yönetimi', icon: Users, color: 'text-purple-500', bg: 'bg-purple-50' },
        { id: 'blacklist', label: 'Kara Liste', desc: 'Email/Tel/IP Engelle', icon: ShieldCheck, color: 'text-red-500', bg: 'bg-red-50' },
        { id: 'ban_logs', label: 'Ban Logları', desc: 'Güvenlik kayıtları', icon: Clock, color: 'text-gray-600', bg: 'bg-gray-100' },
      ]
    },
    {
      title: 'Finans',
      items: [
        { id: 'finance', label: 'Finans Özeti', desc: 'Gelir raporları', icon: BarChart, color: 'text-rose-500', bg: 'bg-rose-50' },
        { id: 'courier_earnings', label: 'Kurye Kazanç', desc: 'Otomatik hesaplama', icon: BarChart, color: 'text-emerald-600', bg: 'bg-emerald-50' },
        { id: 'pos', label: 'Sanal POS', desc: 'Ödeme geçidi', icon: CreditCard, color: 'text-slate-500', bg: 'bg-slate-50' },
        { id: 'payments', label: 'Ödemeler', desc: 'Kurye hakediş', icon: CreditCard, color: 'text-indigo-500', bg: 'bg-indigo-50' },
        { id: 'packages', label: 'Paketler', desc: 'Üyelik paketleri', icon: Package, color: 'text-amber-600', bg: 'bg-amber-50' },
        { id: 'analytics', label: 'Analitik', desc: 'Veri analizi', icon: PieChart, color: 'text-cyan-500', bg: 'bg-cyan-50' },
      ]
    },
    {
      title: 'Pazarlama',
      items: [
        { id: 'marketing', label: 'Pazarlama', desc: 'Kampanyalar', icon: Megaphone, color: 'text-amber-500', bg: 'bg-amber-50' },
      ]
    },
    {
      title: 'Sistem',
      items: [
        { id: 'system', label: 'Sistem', desc: 'Sunucu durumu', icon: ShieldCheck, color: 'text-gray-500', bg: 'bg-gray-50' },
        { id: 'general', label: 'Genel', desc: 'Uygulama ayarları', icon: Settings, color: 'text-primary', bg: 'bg-primary/10' },
      ]
    }
  ];
  const [blacklist, setBlacklist] = useState<any[]>([]);
  const [banLogs, setBanLogs] = useState<any[]>([]);
  const [courierEarnings, setCourierEarnings] = useState<any[]>([]);
  const [isBanModalOpen, setIsBanModalOpen] = useState(false);
  const [selectedUserForBan, setSelectedUserForBan] = useState<any>(null);
  const [banForm, setBanForm] = useState({ reason: '', durationDays: 0 });
  const [isBlacklistModalOpen, setIsBlacklistModalOpen] = useState(false);
  const [blacklistForm, setBlacklistForm] = useState({ type: 'email', value: '', reason: '' });
  const [courierSettings, setCourierSettings] = useState({
    courier_base_fee: '20',
    courier_dist_3_6: '10',
    courier_dist_6_plus: '20',
    busy_hour_bonus: '5',
    waiting_fee_per_min: '0.5'
  });
  const [newPackage, setNewPackage] = useState({ id: '', name: '', price: 0, duration_days: 30, features: [] });
  const [appSettings, setAppSettings] = useState({
    app_name: '',
    app_logo: ''
  });
  const [posConfig, setPosConfig] = useState<PosConfig>({
    merchantId: '',
    apiKey: '',
    secretKey: '',
    environment: 'sandbox'
  });
  const [restaurants, setRestaurants] = useState<Restaurant[]>([]);
  const [categories, setCategories] = useState<any[]>([]);
  const [orders, setOrders] = useState<any[]>([]);
  const [payments, setPayments] = useState<any[]>([]);
  const [newPayment, setNewPayment] = useState({ courier_id: '', amount: 0, description: '' });
  const [couriers, setCouriers] = useState<Courier[]>([]);
  const [adminMapCenter, setAdminMapCenter] = useState<[number, number]>([41.0082, 28.9784]);

  const handleAdminReverseGeocode = async (lat: number, lng: number) => {
    try {
      const res = await fetch(`https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}`);
      const data = await res.json();
      const address = data.display_name || "Seçilen Konum";
      setNewRestaurant(prev => ({ ...prev, latitude: lat, longitude: lng, address }));
      setAdminMapCenter([lat, lng]);
      toast.success("Konum seçildi");
    } catch (e) {
      setNewRestaurant(prev => ({ ...prev, latitude: lat, longitude: lng }));
      setAdminMapCenter([lat, lng]);
    }
  };
  const [isCourierModalOpen, setIsCourierModalOpen] = useState(false);
  const [newCourier, setNewCourier] = useState({ name: '', email: '', commission_rate: 10, vehicle_type: '', assigned_region: '' });
  const [isRestaurantModalOpen, setIsRestaurantModalOpen] = useState(false);
  const [isRestaurantDeleteModalOpen, setIsRestaurantDeleteModalOpen] = useState(false);
  const [restaurantToDelete, setRestaurantToDelete] = useState<string | null>(null);
  const [newRestaurant, setNewRestaurant] = useState({ name: '', owner_id: '', commission_rate: 10, region: 'Merkez', business_type: 'restaurant' as 'restaurant' | 'market' });
  const [users, setUsers] = useState<any[]>([]);
  const [finance, setFinance] = useState({ total_revenue: 0, total_orders: 0, commission_revenue: 0 });
  const [analytics, setAnalytics] = useState({ daily_orders: 0, daily_revenue: 0, active_restaurants: 0, active_couriers: 0 });
  const [marketing, setMarketing] = useState({ active_campaigns: 0, total_coupons: 0 });
  const [system, setSystem] = useState({ server_status: '', uptime: '', version: '' });
  const [subscriptionPackages, setSubscriptionPackages] = useState<any[]>([]);

  const handleAddPayment = async () => {
    try {
      const res = await fetch('/api/admin/courier-payments', {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        },
        body: JSON.stringify(newPayment)
      });
      if (res.ok) {
        toast.success('Ödeme eklendi');
        fetchPayments();
        setNewPayment({ courier_id: '', amount: 0, description: '' });
      }
    } catch (e) {
      toast.error('Ödeme eklenemedi');
    }
  };

  const handleDeletePayment = async (id: string) => {
    if (!confirm('Bu ödemeyi silmek istediğinize emin misiniz?')) return;
    try {
      const res = await fetch(`/api/admin/courier-payments/delete/${id}`, {
        method: 'POST',
        headers: { 
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        }
      });
      if (res.ok) {
        toast.success('Ödeme silindi');
        fetchPayments();
      }
    } catch (e) {
      toast.error('Silme başarısız');
    }
  };

  const handleSaveCategory = async (category: any) => {
    try {
      const res = await fetch('/api/admin/categories', {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        },
        body: JSON.stringify(category)
      });
      if (res.ok) {
        toast.success('Kategori kaydedildi');
        fetchCategories();
      }
    } catch (e) {
      toast.error('Kayıt başarısız');
    }
  };

  const handleDeleteCategory = async (id: string) => {
    if (!confirm('Bu kategoriyi silmek istediğinize emin misiniz?')) return;
    try {
      const res = await fetch(`/api/admin/categories/delete/${id}`, {
        method: 'POST',
        headers: { 
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        }
      });
      if (res.ok) {
        toast.success('Kategori silindi');
        fetchCategories();
      }
    } catch (e) {
      toast.error('Silme başarısız');
    }
  };
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (globalSettings) {
      setAppSettings({
        app_name: globalSettings.app_name || '',
        app_logo: globalSettings.app_logo || ''
      });
    }
  }, [globalSettings]);

  const fetchSubscriptionPackages = async () => {
    try {
      const res = await fetch('/api/admin/packages', {
        headers: { 'Authorization': `Bearer ${localStorage.getItem('token')}` }
      });
      if (res.ok) setSubscriptionPackages(await res.json());
    } catch (e) {
      console.error(e);
    }
  };

  const handleSavePackage = async () => {
    try {
      const res = await fetch('/api/admin/packages', {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        },
        body: JSON.stringify(newPackage)
      });
      if (res.ok) {
        toast.success('Paket kaydedildi');
        fetchSubscriptionPackages();
        setNewPackage({ id: '', name: '', price: 0, duration_days: 30, features: [] });
      }
    } catch (e) {
      toast.error('Kayıt başarısız');
    }
  };

  useEffect(() => {
    fetchPosConfig();
    fetchRestaurants();
    fetchCategories();
    fetchCouriers();
    fetchUsers();
    fetchFinance();
    fetchAnalytics();
    fetchMarketing();
    fetchSystem();
    fetchPayments();
    fetchOrders();
    fetchSubscriptionPackages();
    fetchBlacklist();
    fetchBanLogs();
    fetchCourierEarnings();
    fetchCourierSettings();
  }, []);

  const fetchBlacklist = async () => {
    try {
      const res = await fetch('/api/admin/blacklist', {
        headers: { 'Authorization': `Bearer ${localStorage.getItem('token')}` }
      });
      if (res.ok) setBlacklist(await res.json());
    } catch (e) { console.error(e); }
  };

  const fetchBanLogs = async () => {
    try {
      const res = await fetch('/api/admin/ban-logs', {
        headers: { 'Authorization': `Bearer ${localStorage.getItem('token')}` }
      });
      if (res.ok) setBanLogs(await res.json());
    } catch (e) { console.error(e); }
  };

  const fetchCourierEarnings = async () => {
    try {
      const res = await fetch('/api/admin/courier-earnings', {
        headers: { 'Authorization': `Bearer ${localStorage.getItem('token')}` }
      });
      if (res.ok) setCourierEarnings(await res.json());
    } catch (e) { console.error(e); }
  };

  const fetchCourierSettings = async () => {
    try {
      const res = await fetch('/api/settings');
      if (res.ok) {
        const data = await res.json();
        setCourierSettings({
          courier_base_fee: data.courier_base_fee || '20',
          courier_dist_3_6: data.courier_dist_3_6 || '10',
          courier_dist_6_plus: data.courier_dist_6_plus || '20',
          busy_hour_bonus: data.busy_hour_bonus || '5',
          waiting_fee_per_min: data.waiting_fee_per_min || '0.5'
        });
      }
    } catch (e) { console.error(e); }
  };

  const handleBanUser = async () => {
    if (!selectedUserForBan) return;
    try {
      const res = await fetch(`/api/admin/users/${selectedUserForBan.id}/ban`, {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        },
        body: JSON.stringify(banForm)
      });
      if (res.ok) {
        toast.success('Kullanıcı banlandı');
        setIsBanModalOpen(false);
        fetchUsers();
        fetchBanLogs();
      }
    } catch (e) { toast.error('İşlem başarısız'); }
  };

  const handleUnbanUser = async (id: string) => {
    try {
      const res = await fetch(`/api/admin/users/${id}/unban`, {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${localStorage.getItem('token')}` }
      });
      if (res.ok) {
        toast.success('Ban kaldırıldı');
        fetchUsers();
        fetchBanLogs();
      }
    } catch (e) { toast.error('İşlem başarısız'); }
  };

  const handleAddToBlacklist = async () => {
    try {
      const res = await fetch('/api/admin/blacklist', {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        },
        body: JSON.stringify(blacklistForm)
      });
      if (res.ok) {
        toast.success('Kara listeye eklendi');
        setIsBlacklistModalOpen(false);
        fetchBlacklist();
        setBlacklistForm({ type: 'email', value: '', reason: '' });
      }
    } catch (e) { toast.error('İşlem başarısız'); }
  };

  const handleRemoveFromBlacklist = async (id: string) => {
    try {
      const res = await fetch(`/api/admin/blacklist/${id}`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${localStorage.getItem('token')}` }
      });
      if (res.ok) {
        toast.success('Kara listeden kaldırıldı');
        fetchBlacklist();
      }
    } catch (e) { toast.error('İşlem başarısız'); }
  };

  const handlePayCourier = async (id: string) => {
    try {
      const res = await fetch(`/api/admin/courier-earnings/${id}/pay`, {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${localStorage.getItem('token')}` }
      });
      if (res.ok) {
        toast.success('Ödeme yapıldı');
        fetchCourierEarnings();
        fetchCouriers();
      }
    } catch (e) { toast.error('Ödeme başarısız'); }
  };

  const handleSaveCourierSettings = async () => {
    try {
      const res = await fetch('/api/admin/settings', {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        },
        body: JSON.stringify(courierSettings)
      });
      if (res.ok) {
        toast.success('Kurye ayarları kaydedildi');
        refreshSettings();
      }
    } catch (e) { toast.error('Kayıt başarısız'); }
  };

  const fetchOrders = async () => {
    try {
      const res = await fetch('/api/admin/orders', {
        headers: { 'Authorization': `Bearer ${localStorage.getItem('token')}` }
      });
      if (res.ok) setOrders(await res.json());
    } catch (e) {
      console.error(e);
    }
  };

  const fetchPayments = async () => {
    try {
      const res = await fetch('/api/admin/courier-payments', {
        headers: { 'Authorization': `Bearer ${localStorage.getItem('token')}` }
      });
      if (res.ok) setPayments(await res.json());
    } catch (e) {
      console.error(e);
    }
  };

  const fetchUsers = async () => {
    try {
      const res = await fetch('/api/admin/users', {
        headers: { 'Authorization': `Bearer ${localStorage.getItem('token')}` }
      });
      if (res.ok) setUsers(await res.json());
    } catch (e) {
      console.error(e);
    }
  };

  const fetchFinance = async () => {
    try {
      const res = await fetch('/api/admin/finance', {
        headers: { 'Authorization': `Bearer ${localStorage.getItem('token')}` }
      });
      if (res.ok) setFinance(await res.json());
    } catch (e) {
      console.error(e);
    }
  };

  const fetchAnalytics = async () => {
    try {
      const res = await fetch('/api/admin/analytics', {
        headers: { 'Authorization': `Bearer ${localStorage.getItem('token')}` }
      });
      if (res.ok) setAnalytics(await res.json());
    } catch (e) {
      console.error(e);
    }
  };

  const fetchMarketing = async () => {
    try {
      const res = await fetch('/api/admin/marketing', {
        headers: { 'Authorization': `Bearer ${localStorage.getItem('token')}` }
      });
      if (res.ok) setMarketing(await res.json());
    } catch (e) {
      console.error(e);
    }
  };

  const fetchSystem = async () => {
    try {
      const res = await fetch('/api/admin/system', {
        headers: { 'Authorization': `Bearer ${localStorage.getItem('token')}` }
      });
      if (res.ok) setSystem(await res.json());
    } catch (e) {
      console.error(e);
    }
  };

  const fetchPosConfig = async () => {
    try {
      const res = await fetch('/api/admin/pos-config', {
        headers: { 'Authorization': `Bearer ${localStorage.getItem('token')}` }
      });
      if (res.ok) {
        const data = await res.json();
        if (data) setPosConfig(data);
      }
    } catch (e) {
      console.error(e);
    }
  };

  const fetchRestaurants = async () => {
    try {
      const res = await fetch('/api/admin/restaurants', {
        headers: { 'Authorization': `Bearer ${localStorage.getItem('token')}` }
      });
      if (res.ok) setRestaurants(await res.json());
    } catch (e) {
      console.error(e);
    }
  };

  const fetchCategories = async () => {
    try {
      const res = await fetch('/api/admin/categories', {
        headers: { 'Authorization': `Bearer ${localStorage.getItem('token')}` }
      });
      if (res.ok) setCategories(await res.json());
    } catch (e) {
      console.error(e);
    }
  };

  const fetchCouriers = async () => {
    try {
      const res = await fetch('/api/admin/couriers', {
        headers: { 'Authorization': `Bearer ${localStorage.getItem('token')}` }
      });
      if (res.ok) setCouriers(await res.json());
    } catch (e) {
      console.error(e);
    }
  };

  const handleSaveAppSettings = async () => {
    try {
      const res = await fetch('/api/admin/settings', {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        },
        body: JSON.stringify(appSettings)
      });
      if (res.ok) {
        toast.success('Uygulama ayarları kaydedildi');
        await refreshSettings();
      }
    } catch (e) {
      toast.error('Kayıt başarısız');
    }
  };

  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const formData = new FormData();
    formData.append('file', file);
    formData.append('type', 'general');

    try {
      const res = await fetch('/api/upload', {
        method: 'POST',
        body: formData
      });
      if (res.ok) {
        const { url } = await res.json();
        setAppSettings({ ...appSettings, app_logo: url });
        toast.success('Logo yüklendi');
      }
    } catch (e) {
      toast.error('Logo yükleme başarısız');
    }
  };

  const handleSavePos = async () => {
    try {
      const res = await fetch('/api/admin/pos-config', {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        },
        body: JSON.stringify(posConfig)
      });
      if (res.ok) toast.success('POS ayarları kaydedildi');
    } catch (e) {
      toast.error('Kayıt başarısız');
    }
  };

  const handleDeleteRestaurant = (id: string) => {
    setRestaurantToDelete(id);
    setIsRestaurantDeleteModalOpen(true);
  };

  const confirmDeleteRestaurant = async () => {
    if (!restaurantToDelete) return;
    try {
      const res = await fetch(`/api/admin/restaurants/delete/${restaurantToDelete}`, {
        method: 'POST',
        headers: { 
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        }
      });
      if (res.ok) {
        toast.success('Restoran silindi');
        fetchRestaurants();
        setIsRestaurantDeleteModalOpen(false);
        setRestaurantToDelete(null);
      }
    } catch (e) {
      toast.error('Silme başarısız');
    }
  };

  const handleSaveRestaurant = async (restaurant: Partial<Restaurant>) => {
    try {
      const res = await fetch('/api/admin/restaurants', {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        },
        body: JSON.stringify(restaurant)
      });
      if (res.ok) {
        toast.success('Restoran kaydedildi');
        fetchRestaurants();
      }
    } catch (e) {
      toast.error('Kayıt başarısız');
    }
  };

  const handleSaveCourier = async (courier: Partial<Courier>) => {
    try {
      let userId = courier.user_id;
      
      // 1. Create user if it doesn't exist (new courier)
      if (!userId) {
        const userRes = await fetch('/api/admin/users', {
          method: 'POST',
          headers: { 
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${localStorage.getItem('token')}`
          },
          body: JSON.stringify({ name: courier.name, email: courier.email, role: 'courier' })
        });
        if (!userRes.ok) throw new Error('Kullanıcı oluşturulamadı');
        const userData = await userRes.json();
        userId = userData.id;
      }

      // 2. Create or Update courier
      const res = await fetch('/api/admin/couriers', {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        },
        body: JSON.stringify({ ...courier, user_id: userId })
      });
      if (res.ok) {
        toast.success('Kurye kaydedildi');
        fetchCouriers();
      }
    } catch (e) {
      toast.error('Kayıt başarısız');
    }
  };

  return (
    <div className="min-h-screen bg-[#f8fafc] flex">
      {/* Sidebar - Desktop */}
      <aside className="hidden lg:flex flex-col w-72 bg-white border-r border-gray-100 sticky top-0 h-screen overflow-y-auto">
        <div className="p-6 border-b border-gray-50">
          <NavLink to="/" className="flex items-center gap-3 hover:opacity-80 transition-opacity">
            <div className="bg-primary p-2 rounded-xl">
              <ShieldCheck className="text-white w-6 h-6" />
            </div>
            <div>
              <h1 className="text-lg font-bold text-gray-900 leading-tight">Yemekbox</h1>
              <p className="text-[10px] text-gray-400 font-bold uppercase tracking-widest">Süper Admin</p>
            </div>
          </NavLink>
        </div>

        <nav className="flex-1 p-4 space-y-8">
          {navGroups.map((group) => (
            <div key={group.title}>
              <h3 className="px-4 text-[10px] font-bold text-gray-400 uppercase tracking-widest mb-3">{group.title}</h3>
              <div className="space-y-1">
                {group.items.map((item) => (
                  <button
                    key={item.id}
                    onClick={() => setActiveTab(item.id as any)}
                    className={`w-full flex items-center px-4 py-2.5 rounded-xl transition-all text-left group ${
                      activeTab === item.id 
                        ? 'bg-primary/10 text-primary font-bold' 
                        : 'text-gray-500 hover:bg-gray-50 hover:text-gray-900'
                    }`}
                  >
                    <div className={`p-1.5 rounded-lg mr-3 transition-colors ${
                      activeTab === item.id ? 'bg-primary text-white' : 'bg-gray-100 text-gray-400 group-hover:bg-gray-200'
                    }`}>
                      <item.icon size={16} />
                    </div>
                    <span className="text-sm">{item.label}</span>
                  </button>
                ))}
              </div>
            </div>
          ))}
        </nav>

        <div className="p-4 border-t border-gray-50">
          <div className="flex items-center gap-3 p-3 bg-gray-50 rounded-2xl">
            <div className="h-10 w-10 rounded-full bg-white flex items-center justify-center shadow-sm">
              <User size={20} className="text-gray-400" />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-bold text-gray-900 truncate">Admin</p>
              <p className="text-[10px] text-gray-400 truncate">mobilomer@gmail.com</p>
            </div>
          </div>
        </div>
      </aside>

      {/* Mobile Sidebar Overlay */}
      <AnimatePresence>
        {isSidebarOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsSidebarOpen(false)}
              className="fixed inset-0 bg-black/50 z-40 lg:hidden backdrop-blur-sm"
            />
            <motion.aside
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ type: 'spring', damping: 25, stiffness: 200 }}
              className="fixed inset-y-0 left-0 w-72 bg-white z-50 lg:hidden flex flex-col shadow-2xl"
            >
              <div className="p-6 border-b border-gray-50 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="bg-primary p-2 rounded-xl">
                    <ShieldCheck className="text-white w-6 h-6" />
                  </div>
                  <h1 className="text-lg font-bold text-gray-900">Yemekbox</h1>
                </div>
                <button onClick={() => setIsSidebarOpen(false)} className="p-2 text-gray-400 hover:bg-gray-50 rounded-xl">
                  <X size={24} />
                </button>
              </div>
              <nav className="flex-1 p-4 overflow-y-auto space-y-8">
                {navGroups.map((group) => (
                  <div key={group.title}>
                    <h3 className="px-4 text-[10px] font-bold text-gray-400 uppercase tracking-widest mb-3">{group.title}</h3>
                    <div className="space-y-1">
                      {group.items.map((item) => (
                        <button
                          key={item.id}
                          onClick={() => {
                            setActiveTab(item.id as any);
                            setIsSidebarOpen(false);
                          }}
                          className={`w-full flex items-center px-4 py-3 rounded-xl transition-all text-left ${
                            activeTab === item.id 
                              ? 'bg-primary/10 text-primary font-bold' 
                              : 'text-gray-500 hover:bg-gray-50'
                          }`}
                        >
                          <item.icon size={20} className="mr-3" />
                          <span className="text-sm">{item.label}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </nav>
            </motion.aside>
          </>
        )}
      </AnimatePresence>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Mobile Header */}
        <header className="lg:hidden bg-white border-b border-gray-100 p-4 sticky top-0 z-30 flex items-center justify-between">
          <button onClick={() => setIsSidebarOpen(true)} className="p-2 text-gray-600 hover:bg-gray-50 rounded-xl">
            <Menu size={24} />
          </button>
          <div className="flex items-center gap-2">
            <div className="bg-primary p-1.5 rounded-lg">
              <ShieldCheck className="text-white w-5 h-5" />
            </div>
            <span className="font-bold text-gray-900">Yemekbox Admin</span>
          </div>
          <div className="w-10" /> {/* Spacer */}
        </header>

        <main className="p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
          {/* Dashboard Header - Desktop only */}
          <div className="hidden lg:flex items-center justify-between mb-8">
            <div>
              <h2 className="text-2xl font-bold text-gray-900">
                {navGroups.flatMap(g => g.items).find(i => i.id === activeTab)?.label || 'Panel'}
              </h2>
              <p className="text-sm text-gray-400 font-medium">
                {navGroups.flatMap(g => g.items).find(i => i.id === activeTab)?.desc || 'Yönetim paneli'}
              </p>
            </div>
            <div className="flex items-center gap-4">
              <div className="text-right hidden sm:block">
                <p className="text-xs font-bold text-gray-900">Hoş Geldiniz</p>
                <p className="text-[10px] text-gray-400">mobilomer@gmail.com</p>
              </div>
              <div className="h-10 w-10 rounded-full bg-white shadow-sm border border-gray-100 flex items-center justify-center">
                <User size={20} className="text-gray-400" />
              </div>
            </div>
          </div>

          <div className="bg-white rounded-3xl shadow-sm border border-gray-100 overflow-hidden min-h-[600px]">
          {activeTab === 'general' && (
            <div className="p-4 md:p-6 space-y-12">
              <div className="space-y-8 max-w-2xl">
                <h2 className="text-xl font-bold mb-6">Genel Uygulama Ayarları</h2>
                
                <div className="space-y-6">
                  <div className="space-y-2">
                    <label className="text-xs font-bold uppercase tracking-wider text-gray-400">Uygulama Adı</label>
                    <input
                      type="text"
                      value={appSettings.app_name}
                      onChange={(e) => setAppSettings({ ...appSettings, app_name: e.target.value })}
                      className="w-full rounded-xl border-gray-100 bg-gray-50 py-2.5 px-4 text-sm outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
                      placeholder="Örn: Yegitsin"
                    />
                  </div>

                  <div className="space-y-2">
                    <label className="text-xs font-bold uppercase tracking-wider text-gray-400">Uygulama Logosu</label>
                    <div className="flex items-center gap-6">
                      <div className="flex h-24 w-24 items-center justify-center rounded-2xl bg-gray-50 border-2 border-dashed border-gray-200 overflow-hidden">
                        {appSettings.app_logo ? (
                          <img src={appSettings.app_logo} alt="Logo" className="h-full w-full object-cover" referrerPolicy="no-referrer" />
                        ) : (
                          <Upload className="text-gray-300" size={32} />
                        )}
                      </div>
                      <div className="space-y-2">
                        <input
                          type="file"
                          ref={fileInputRef}
                          onChange={handleLogoUpload}
                          className="hidden"
                          accept="image/*"
                        />
                        <button
                          onClick={() => fileInputRef.current?.click()}
                          className="flex items-center px-4 py-2 bg-white border border-gray-200 text-gray-600 rounded-xl text-sm font-bold hover:bg-gray-50 transition-all"
                        >
                          <Upload className="w-4 h-4 mr-2" />
                          Logo Yükle
                        </button>
                        <p className="text-xs text-gray-400">Önerilen boyut: 512x512px</p>
                      </div>
                    </div>
                  </div>
                </div>

                <button
                  onClick={handleSaveAppSettings}
                  className="flex items-center px-8 py-3 bg-primary text-white rounded-xl font-bold hover:bg-primary/90 transition-all shadow-lg shadow-primary/20"
                >
                  <Save className="w-5 h-5 mr-2" />
                  Ayarları Kaydet
                </button>
              </div>

              <div className="space-y-8 max-w-2xl border-t pt-12">
                <h2 className="text-xl font-bold mb-6">Kurye Hakediş Ayarları</h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                  <div className="space-y-2">
                    <label className="text-xs font-bold uppercase tracking-wider text-gray-400">Sipariş Başı Sabit Ücret (₺)</label>
                    <input
                      type="number"
                      value={courierSettings.courier_base_fee}
                      onChange={(e) => setCourierSettings({ ...courierSettings, courier_base_fee: e.target.value })}
                      className="w-full rounded-xl border-gray-100 bg-gray-50 py-2.5 px-4 text-sm outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-xs font-bold uppercase tracking-wider text-gray-400">3-6 KM Ek Ücret (₺)</label>
                    <input
                      type="number"
                      value={courierSettings.courier_dist_3_6}
                      onChange={(e) => setCourierSettings({ ...courierSettings, courier_dist_3_6: e.target.value })}
                      className="w-full rounded-xl border-gray-100 bg-gray-50 py-2.5 px-4 text-sm outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-xs font-bold uppercase tracking-wider text-gray-400">6+ KM Ek Ücret (₺)</label>
                    <input
                      type="number"
                      value={courierSettings.courier_dist_6_plus}
                      onChange={(e) => setCourierSettings({ ...courierSettings, courier_dist_6_plus: e.target.value })}
                      className="w-full rounded-xl border-gray-100 bg-gray-50 py-2.5 px-4 text-sm outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-xs font-bold uppercase tracking-wider text-gray-400">Yoğun Saat Bonusu (₺)</label>
                    <input
                      type="number"
                      value={courierSettings.busy_hour_bonus}
                      onChange={(e) => setCourierSettings({ ...courierSettings, busy_hour_bonus: e.target.value })}
                      className="w-full rounded-xl border-gray-100 bg-gray-50 py-2.5 px-4 text-sm outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-xs font-bold uppercase tracking-wider text-gray-400">Bekleme Ücreti (₺/Dakika)</label>
                    <input
                      type="number"
                      value={courierSettings.waiting_fee_per_min}
                      onChange={(e) => setCourierSettings({ ...courierSettings, waiting_fee_per_min: e.target.value })}
                      className="w-full rounded-xl border-gray-100 bg-gray-50 py-2.5 px-4 text-sm outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
                    />
                  </div>
                </div>
                <button
                  onClick={handleSaveCourierSettings}
                  className="flex items-center px-8 py-3 bg-emerald-600 text-white rounded-xl font-bold hover:bg-emerald-700 transition-all shadow-lg shadow-emerald-600/20"
                >
                  <Save className="w-5 h-5 mr-2" />
                  Kurye Ayarlarını Kaydet
                </button>
              </div>
            </div>
          )}

          {activeTab === 'users' && (
            <div className="p-4 md:p-6">
              <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-6">
                <div>
                  <h2 className="text-lg font-bold text-gray-900">Müşteri Yönetimi</h2>
                  <p className="text-xs text-gray-400 font-medium uppercase tracking-wider">Kullanıcıları yönetin ve banlayın</p>
                </div>
                <button
                  onClick={() => setIsBlacklistModalOpen(true)}
                  className="bg-red-50 text-red-600 px-4 py-2 rounded-xl text-sm font-bold hover:bg-red-100 transition-all flex items-center gap-2"
                >
                  <ShieldCheck size={18} />
                  Kara Listeye Ekle
                </button>
              </div>

              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-gray-100">
                  <thead>
                    <tr className="bg-gray-50/50">
                      <th className="px-4 py-3 text-left text-[10px] font-bold text-gray-400 uppercase tracking-widest">İsim</th>
                      <th className="px-4 py-3 text-left text-[10px] font-bold text-gray-400 uppercase tracking-widest">Email / Tel</th>
                      <th className="px-4 py-3 text-left text-[10px] font-bold text-gray-400 uppercase tracking-widest">Son IP</th>
                      <th className="px-4 py-3 text-left text-[10px] font-bold text-gray-400 uppercase tracking-widest">Durum</th>
                      <th className="px-4 py-3 text-right text-[10px] font-bold text-gray-400 uppercase tracking-widest">İşlemler</th>
                    </tr>
                  </thead>
                  <tbody className="bg-white divide-y divide-gray-50">
                    {users.map((user) => (
                      <tr key={user.id} className="hover:bg-gray-50/50 transition-colors">
                        <td className="px-4 py-3 whitespace-nowrap">
                          <div className="text-xs font-bold text-gray-900">{user.name}</div>
                          <div className="text-[10px] text-gray-400">{user.role}</div>
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap">
                          <div className="text-xs text-gray-500">{user.email}</div>
                          <div className="text-[10px] text-gray-400">{user.phone || '-'}</div>
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap text-xs text-gray-400">{user.last_ip || '-'}</td>
                        <td className="px-4 py-3 whitespace-nowrap">
                          {user.is_banned ? (
                            <div className="space-y-1">
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-red-100 text-red-600">Yasaklı</span>
                              {user.ban_expires_at && (
                                <div className="text-[9px] text-red-400">Bitiş: {new Date(user.ban_expires_at).toLocaleDateString('tr-TR')}</div>
                              )}
                            </div>
                          ) : (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-green-100 text-green-600">Aktif</span>
                          )}
                        </td>
                        <td className="px-4 py-3 text-right whitespace-nowrap">
                          <div className="flex justify-end gap-1.5">
                            {user.is_banned ? (
                              <button 
                                onClick={() => handleUnbanUser(user.id)}
                                className="px-3 py-1 rounded-lg text-[10px] font-bold bg-green-50 text-green-600 hover:bg-green-100 transition-colors"
                              >
                                Banı Kaldır
                              </button>
                            ) : (
                              <button 
                                onClick={() => {
                                  setSelectedUserForBan(user);
                                  setIsBanModalOpen(true);
                                }}
                                className="px-3 py-1 rounded-lg text-[10px] font-bold bg-red-50 text-red-600 hover:bg-red-100 transition-colors"
                              >
                                Banla
                              </button>
                            )}
                            <button 
                              onClick={async () => {
                                if (!confirm('Bu kullanıcıyı silmek istediğinize emin misiniz?')) return;
                                try {
                                  const res = await fetch(`/api/admin/users/delete/${user.id}`, {
                                    method: 'POST',
                                    headers: { 'Authorization': `Bearer ${localStorage.getItem('token')}` }
                                  });
                                  if (res.ok) {
                                    toast.success('Kullanıcı silindi');
                                    fetchUsers();
                                  }
                                } catch (e) { toast.error('Silme başarısız'); }
                              }}
                              className="p-1.5 text-red-500 hover:bg-red-50 rounded-lg transition-colors"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {activeTab === 'blacklist' && (
            <div className="p-4 md:p-6">
              <div className="flex justify-between items-center mb-6">
                <div>
                  <h2 className="text-lg font-bold text-gray-900">Kara Liste</h2>
                  <p className="text-xs text-gray-400 font-medium uppercase tracking-wider">Email, Telefon veya IP bazlı engelleme</p>
                </div>
                <button
                  onClick={() => setIsBlacklistModalOpen(true)}
                  className="bg-primary text-white px-4 py-2 rounded-xl text-sm font-bold hover:bg-primary/90 transition-all flex items-center gap-2"
                >
                  <Plus size={18} />
                  Yeni Ekle
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {blacklist.map((item) => (
                  <div key={item.id} className="bg-white p-4 rounded-2xl border border-gray-100 shadow-sm flex justify-between items-start">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className={`px-2 py-0.5 rounded-full text-[9px] font-bold uppercase ${
                          item.type === 'email' ? 'bg-blue-100 text-blue-600' : 
                          item.type === 'phone' ? 'bg-purple-100 text-purple-600' : 
                          'bg-orange-100 text-orange-600'
                        }`}>
                          {item.type}
                        </span>
                        <span className="text-sm font-bold text-gray-900">{item.value}</span>
                      </div>
                      <p className="text-xs text-gray-500">{item.reason || 'Sebep belirtilmedi'}</p>
                      <p className="text-[10px] text-gray-400">{new Date(item.created_at).toLocaleDateString('tr-TR')}</p>
                    </div>
                    <button 
                      onClick={() => handleRemoveFromBlacklist(item.id)}
                      className="p-2 text-red-500 hover:bg-red-50 rounded-xl transition-colors"
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                ))}
                {blacklist.length === 0 && (
                  <div className="col-span-full text-center py-12 text-gray-400 italic text-sm">Kara liste boş.</div>
                )}
              </div>
            </div>
          )}

          {activeTab === 'courier_earnings' && (
            <div className="p-4 md:p-6">
              <div className="flex justify-between items-center mb-6">
                <div>
                  <h2 className="text-lg font-bold text-gray-900">Kurye Kazançları</h2>
                  <p className="text-xs text-gray-400 font-medium uppercase tracking-wider">Otomatik hesaplanan hakedişler</p>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-gray-100">
                  <thead>
                    <tr className="bg-gray-50/50">
                      <th className="px-4 py-3 text-left text-[10px] font-bold text-gray-400 uppercase tracking-widest">Kurye</th>
                      <th className="px-4 py-3 text-left text-[10px] font-bold text-gray-400 uppercase tracking-widest">Sipariş ID</th>
                      <th className="px-4 py-3 text-left text-[10px] font-bold text-gray-400 uppercase tracking-widest">Detaylar</th>
                      <th className="px-4 py-3 text-left text-[10px] font-bold text-gray-400 uppercase tracking-widest">Tutar</th>
                      <th className="px-4 py-3 text-left text-[10px] font-bold text-gray-400 uppercase tracking-widest">Durum</th>
                      <th className="px-4 py-3 text-right text-[10px] font-bold text-gray-400 uppercase tracking-widest">İşlem</th>
                    </tr>
                  </thead>
                  <tbody className="bg-white divide-y divide-gray-50">
                    {courierEarnings.map((earning) => (
                      <tr key={earning.id} className="hover:bg-gray-50/50 transition-colors">
                        <td className="px-4 py-3 whitespace-nowrap text-xs font-bold text-gray-900">{earning.courier_name}</td>
                        <td className="px-4 py-3 whitespace-nowrap text-xs text-gray-500">#{earning.order_id}</td>
                        <td className="px-4 py-3 whitespace-nowrap">
                          <div className="text-[10px] text-gray-500">Mesafe: {earning.distance_km} km</div>
                          <div className="text-[10px] text-gray-400">Tarih: {new Date(earning.created_at).toLocaleDateString('tr-TR')}</div>
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap text-sm font-bold text-emerald-600">₺{earning.amount}</td>
                        <td className="px-4 py-3 whitespace-nowrap">
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            earning.status === 'paid' ? 'bg-green-100 text-green-600' : 'bg-orange-100 text-orange-600'
                          }`}>
                            {earning.status === 'paid' ? 'Ödendi' : 'Beklemede'}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-right whitespace-nowrap">
                          {earning.status === 'pending' && (
                            <button 
                              onClick={() => handlePayCourier(earning.id)}
                              className="px-3 py-1 rounded-lg text-[10px] font-bold bg-emerald-50 text-emerald-600 hover:bg-emerald-100 transition-colors"
                            >
                              Öde
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                    {courierEarnings.length === 0 && (
                      <tr>
                        <td colSpan={6} className="text-center py-12 text-gray-400 italic text-sm">Henüz kazanç kaydı bulunmuyor.</td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {activeTab === 'finance' && (
            <div className="p-4 md:p-6">
              <div className="mb-6">
                <h2 className="text-lg font-bold text-gray-900">Finansal Özet</h2>
                <p className="text-xs text-gray-400 font-medium uppercase tracking-wider">Gelir ve Komisyon Raporları</p>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100 relative overflow-hidden">
                  <div className="absolute top-0 right-0 p-4 opacity-10">
                    <BarChart size={64} />
                  </div>
                  <p className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-1">Toplam Gelir</p>
                  <p className="text-3xl font-bold text-gray-900">{finance.total_revenue.toLocaleString('tr-TR', { style: 'currency', currency: 'TRY' })}</p>
                  <div className="mt-4 flex items-center text-xs text-emerald-600 font-bold">
                    <span>+12.5% geçen aya göre</span>
                  </div>
                </div>
                <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100 relative overflow-hidden">
                  <div className="absolute top-0 right-0 p-4 opacity-10">
                    <ClipboardList size={64} />
                  </div>
                  <p className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-1">Toplam Sipariş</p>
                  <p className="text-3xl font-bold text-gray-900">{finance.total_orders}</p>
                  <div className="mt-4 flex items-center text-xs text-blue-600 font-bold">
                    <span>Ort. { (finance.total_revenue / (finance.total_orders || 1)).toLocaleString('tr-TR', { style: 'currency', currency: 'TRY' }) } / sipariş</span>
                  </div>
                </div>
                <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100 relative overflow-hidden">
                  <div className="absolute top-0 right-0 p-4 opacity-10">
                    <PieChart size={64} />
                  </div>
                  <p className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-1">Komisyon Geliri</p>
                  <p className="text-3xl font-bold text-primary">{finance.commission_revenue.toLocaleString('tr-TR', { style: 'currency', currency: 'TRY' })}</p>
                  <div className="mt-4 flex items-center text-xs text-primary font-bold">
                    <span>Net platform kazancı</span>
                  </div>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'analytics' && (
            <div className="p-4 md:p-6">
              <div className="mb-6">
                <h2 className="text-lg font-bold text-gray-900">Analitik Veriler</h2>
                <p className="text-xs text-gray-400 font-medium uppercase tracking-wider">Sistem Performansı</p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {[
                  { label: 'Günlük Sipariş', value: analytics.daily_orders, icon: ClipboardList, color: 'text-blue-500', bg: 'bg-blue-50' },
                  { label: 'Günlük Gelir', value: analytics.daily_revenue.toLocaleString('tr-TR', { style: 'currency', currency: 'TRY' }), icon: BarChart, color: 'text-emerald-500', bg: 'bg-emerald-50' },
                  { label: 'Aktif Restoranlar', value: analytics.active_restaurants, icon: Store, color: 'text-orange-500', bg: 'bg-orange-50' },
                  { label: 'Aktif Kuryeler', value: analytics.active_couriers, icon: Truck, color: 'text-purple-500', bg: 'bg-purple-50' },
                ].map((stat, i) => (
                  <div key={i} className="bg-white p-4 rounded-2xl shadow-sm border border-gray-100 flex items-center gap-4">
                    <div className={`p-3 rounded-xl ${stat.bg} ${stat.color}`}>
                      <stat.icon size={24} />
                    </div>
                    <div>
                      <p className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">{stat.label}</p>
                      <p className="text-xl font-bold text-gray-900">{stat.value}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {activeTab === 'marketing' && (
            <div className="p-4 md:p-6">
              <div className="mb-6">
                <h2 className="text-lg font-bold text-gray-900">Pazarlama</h2>
                <p className="text-xs text-gray-400 font-medium uppercase tracking-wider">Kampanya Yönetimi</p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {[
                  { label: 'Aktif Kampanyalar', value: marketing.active_campaigns, icon: Megaphone, color: 'text-amber-500', bg: 'bg-amber-50' },
                  { label: 'Toplam Kupon', value: marketing.total_coupons, icon: LayoutIcon, color: 'text-indigo-500', bg: 'bg-indigo-50' },
                ].map((stat, i) => (
                  <div key={i} className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100 flex items-center gap-6">
                    <div className={`p-4 rounded-2xl ${stat.bg} ${stat.color}`}>
                      <stat.icon size={32} />
                    </div>
                    <div>
                      <p className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-1">{stat.label}</p>
                      <p className="text-3xl font-bold text-gray-900">{stat.value}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {activeTab === 'payments' && (
            <div className="p-4 md:p-6">
              <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-6">
                <div>
                  <h2 className="text-lg font-bold text-gray-900">Detaylı Veri Görünümü</h2>
                  <p className="text-xs text-gray-400 font-medium uppercase tracking-wider">Kurye Ödemeleri</p>
                </div>
              </div>

              <div className="bg-gray-50/50 p-4 rounded-2xl border border-gray-100 mb-6">
                <h3 className="text-xs font-bold uppercase tracking-wider text-gray-400 mb-4">Yeni Ödeme Ekle</h3>
                <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
                  <select
                    className="rounded-xl border-gray-100 bg-white py-2 px-3 text-xs outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
                    onChange={(e) => setNewPayment({ ...newPayment, courier_id: e.target.value })}
                    value={newPayment.courier_id}
                  >
                    <option value="">Kurye Seç</option>
                    {couriers.map(c => <option key={c.user_id} value={c.user_id}>{c.name}</option>)}
                  </select>
                  <input
                    type="number"
                    placeholder="Tutar"
                    className="rounded-xl border-gray-100 bg-white py-2 px-3 text-xs outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
                    onChange={(e) => setNewPayment({ ...newPayment, amount: parseFloat(e.target.value) })}
                    value={newPayment.amount || ''}
                  />
                  <input
                    type="text"
                    placeholder="Açıklama"
                    className="rounded-xl border-gray-100 bg-white py-2 px-3 text-xs outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
                    onChange={(e) => setNewPayment({ ...newPayment, description: e.target.value })}
                    value={newPayment.description}
                  />
                  <button
                    onClick={handleAddPayment}
                    className="flex items-center justify-center px-4 py-2 bg-primary text-white rounded-xl text-xs font-bold hover:bg-primary/90 transition-all shadow-md shadow-primary/20"
                  >
                    <Plus className="w-4 h-4 mr-2" />
                    Ödeme Ekle
                  </button>
                </div>
              </div>

              {/* Mobile View for Payments */}
              <div className="md:hidden space-y-4 mb-6">
                {payments.map((p) => (
                  <div key={p.id} className="bg-white p-4 rounded-2xl border border-gray-100 shadow-sm space-y-3">
                    <div className="flex justify-between items-start">
                      <div>
                        <p className="text-xs font-bold text-gray-900">{p.courier_name}</p>
                        <p className="text-[10px] text-gray-400">{new Date(p.payment_date).toLocaleDateString('tr-TR')}</p>
                      </div>
                      <p className="text-sm font-bold text-emerald-600">{p.amount.toLocaleString('tr-TR', { style: 'currency', currency: 'TRY' })}</p>
                    </div>
                    <p className="text-xs text-gray-500 bg-gray-50 p-2 rounded-lg">{p.description}</p>
                    <div className="flex justify-end">
                      <button 
                        onClick={() => handleDeletePayment(p.id)} 
                        className="flex items-center gap-2 px-3 py-1.5 text-red-500 bg-red-50 rounded-xl text-[10px] font-bold transition-colors"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        Sil
                      </button>
                    </div>
                  </div>
                ))}
                {payments.length === 0 && (
                  <div className="text-center py-8 text-gray-400 text-xs italic bg-white rounded-2xl border border-dashed border-gray-200">
                    Henüz ödeme kaydı bulunmuyor.
                  </div>
                )}
              </div>

              {/* Desktop View for Payments */}
              <div className="hidden md:block overflow-x-auto">
                <table className="min-w-full divide-y divide-gray-100">
                  <thead>
                    <tr className="bg-gray-50/50">
                      <th className="px-4 py-3 text-left text-[10px] font-bold text-gray-400 uppercase tracking-widest">Kurye</th>
                      <th className="px-4 py-3 text-left text-[10px] font-bold text-gray-400 uppercase tracking-widest">Tutar</th>
                      <th className="px-4 py-3 text-left text-[10px] font-bold text-gray-400 uppercase tracking-widest">Açıklama</th>
                      <th className="px-4 py-3 text-left text-[10px] font-bold text-gray-400 uppercase tracking-widest">Tarih</th>
                      <th className="px-4 py-3 text-right text-[10px] font-bold text-gray-400 uppercase tracking-widest">İşlemler</th>
                    </tr>
                  </thead>
                  <tbody className="bg-white divide-y divide-gray-50">
                    {payments.map((p) => (
                      <tr key={p.id} className="hover:bg-gray-50/50 transition-colors">
                        <td className="px-4 py-3 text-xs font-bold text-gray-900">{p.courier_name}</td>
                        <td className="px-4 py-3 text-xs font-bold text-emerald-600">{p.amount.toLocaleString('tr-TR', { style: 'currency', currency: 'TRY' })}</td>
                        <td className="px-4 py-3 text-xs text-gray-500">{p.description}</td>
                        <td className="px-4 py-3 text-xs text-gray-400">{new Date(p.payment_date).toLocaleDateString('tr-TR')}</td>
                        <td className="px-4 py-3 text-right">
                          <button 
                            onClick={() => handleDeletePayment(p.id)} 
                            className="p-1.5 text-red-500 hover:bg-red-50 rounded-lg transition-colors"
                            title="Sil"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </td>
                      </tr>
                    ))}
                    {payments.length === 0 && (
                      <tr>
                        <td colSpan={5} className="px-4 py-8 text-center text-gray-400 text-xs italic">
                          Henüz ödeme kaydı bulunmuyor.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {activeTab === 'orders' && (
            <div className="p-4 md:p-6">
              <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-6">
                <div>
                  <h2 className="text-lg font-bold text-gray-900">Tüm Siparişler</h2>
                  <p className="text-xs text-gray-400 font-medium uppercase tracking-wider">Sipariş ve Kurye Yönetimi</p>
                </div>
              </div>

              {/* Mobile View for Orders */}
              <div className="md:hidden space-y-4">
                {orders.map((order) => (
                  <div key={order.id} className="bg-white p-4 rounded-2xl border border-gray-100 shadow-sm space-y-3">
                    <div className="flex justify-between items-start">
                      <div>
                        <p className="text-xs font-bold text-gray-900">#{order.id.slice(-6).toUpperCase()}</p>
                        <p className="text-[10px] text-gray-400">{new Date(order.created_at).toLocaleString('tr-TR')}</p>
                      </div>
                      <select
                        value={order.status}
                        onChange={async (e) => {
                          try {
                            const res = await fetch(`/api/admin/orders/${order.id}`, {
                              method: 'POST',
                              headers: { 
                                'Content-Type': 'application/json',
                                'Authorization': `Bearer ${localStorage.getItem('token')}`
                              },
                              body: JSON.stringify({ ...order, status: e.target.value })
                            });
                            if (res.ok) {
                              toast.success('Durum güncellendi');
                              fetchOrders();
                            }
                          } catch (e) { toast.error('Güncelleme başarısız'); }
                        }}
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold outline-none border-none ${
                          order.status === 'delivered' ? 'bg-green-100 text-green-600' :
                          order.status === 'cancelled' ? 'bg-red-100 text-red-600' :
                          'bg-blue-100 text-blue-600'
                        }`}
                      >
                        <option value="pending">Beklemede</option>
                        <option value="preparing">Hazırlanıyor</option>
                        <option value="ready">Hazır</option>
                        <option value="on_way">Yolda</option>
                        <option value="delivered">Teslim Edildi</option>
                        <option value="cancelled">İptal Edildi</option>
                      </select>
                    </div>
                    <div className="grid grid-cols-2 gap-2 text-[10px]">
                      <div>
                        <p className="text-gray-400 uppercase font-bold tracking-wider">Restoran</p>
                        <p className="text-gray-900 font-medium">{order.restaurant_name}</p>
                      </div>
                      <div>
                        <p className="text-gray-400 uppercase font-bold tracking-wider">Müşteri</p>
                        <p className="text-gray-900 font-medium">{order.customer_name}</p>
                      </div>
                    </div>
                    <div className="space-y-2 pt-2 border-t border-gray-50">
                      <label className="text-[10px] font-bold text-gray-400 uppercase">Kurye Ata</label>
                      <select
                        value={order.courier_id || ''}
                        onChange={async (e) => {
                          try {
                            const res = await fetch(`/api/admin/orders/${order.id}`, {
                              method: 'POST',
                              headers: { 
                                'Content-Type': 'application/json',
                                'Authorization': `Bearer ${localStorage.getItem('token')}`
                              },
                              body: JSON.stringify({ ...order, courier_id: e.target.value })
                            });
                            if (res.ok) {
                              toast.success('Kurye atandı');
                              fetchOrders();
                            }
                          } catch (e) { toast.error('Atama başarısız'); }
                        }}
                        className="w-full rounded-xl border-gray-100 bg-gray-50 py-2 px-3 text-[10px] outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
                      >
                        <option value="">Kurye Seçin</option>
                        {couriers.map(c => (
                          <option key={c.user_id} value={c.user_id}>{c.name}</option>
                        ))}
                      </select>
                    </div>
                    <div className="pt-2 border-t border-gray-50 flex justify-between items-center">
                      <p className="text-xs font-bold text-gray-400">Toplam Tutar</p>
                      <p className="text-sm font-bold text-gray-900">{order.total_amount.toLocaleString('tr-TR', { style: 'currency', currency: 'TRY' })}</p>
                    </div>
                  </div>
                ))}
                {orders.length === 0 && (
                  <div className="text-center py-8 text-gray-400 text-xs italic bg-white rounded-2xl border border-dashed border-gray-200">
                    Henüz sipariş bulunmuyor.
                  </div>
                )}
              </div>

              {/* Desktop View for Orders */}
              <div className="hidden md:block overflow-x-auto">
                <table className="min-w-full divide-y divide-gray-100">
                  <thead>
                    <tr className="bg-gray-50/50">
                      <th className="px-4 py-3 text-left text-[10px] font-bold text-gray-400 uppercase tracking-widest">Sipariş ID</th>
                      <th className="px-4 py-3 text-left text-[10px] font-bold text-gray-400 uppercase tracking-widest">Restoran</th>
                      <th className="px-4 py-3 text-left text-[10px] font-bold text-gray-400 uppercase tracking-widest">Müşteri</th>
                      <th className="px-4 py-3 text-left text-[10px] font-bold text-gray-400 uppercase tracking-widest">Tutar</th>
                      <th className="px-4 py-3 text-left text-[10px] font-bold text-gray-400 uppercase tracking-widest">Durum</th>
                      <th className="px-4 py-3 text-left text-[10px] font-bold text-gray-400 uppercase tracking-widest">Kurye</th>
                      <th className="px-4 py-3 text-left text-[10px] font-bold text-gray-400 uppercase tracking-widest">Tarih</th>
                    </tr>
                  </thead>
                  <tbody className="bg-white divide-y divide-gray-50">
                    {orders.map((order) => (
                      <tr key={order.id} className="hover:bg-gray-50/50 transition-colors">
                        <td className="px-4 py-3 whitespace-nowrap text-xs font-bold text-gray-900">#{order.id.slice(-6).toUpperCase()}</td>
                        <td className="px-4 py-3 whitespace-nowrap text-xs text-gray-500">{order.restaurant_name}</td>
                        <td className="px-4 py-3 whitespace-nowrap text-xs text-gray-500">{order.customer_name}</td>
                        <td className="px-4 py-3 whitespace-nowrap text-xs font-bold text-gray-900">{order.total_amount.toLocaleString('tr-TR', { style: 'currency', currency: 'TRY' })}</td>
                        <td className="px-4 py-3 whitespace-nowrap">
                          <select
                            value={order.status}
                            onChange={async (e) => {
                              try {
                                const res = await fetch(`/api/admin/orders/${order.id}`, {
                                  method: 'POST',
                                  headers: { 
                                    'Content-Type': 'application/json',
                                    'Authorization': `Bearer ${localStorage.getItem('token')}`
                                  },
                                  body: JSON.stringify({ ...order, status: e.target.value })
                                });
                                if (res.ok) {
                                  toast.success('Durum güncellendi');
                                  fetchOrders();
                                }
                              } catch (e) { toast.error('Güncelleme başarısız'); }
                            }}
                            className={`px-2 py-1 rounded-lg text-[10px] font-bold outline-none border-none ${
                              order.status === 'delivered' ? 'bg-green-100 text-green-600' :
                              order.status === 'cancelled' ? 'bg-red-100 text-red-600' :
                              'bg-blue-100 text-blue-600'
                            }`}
                          >
                            <option value="pending">Beklemede</option>
                            <option value="preparing">Hazırlanıyor</option>
                            <option value="ready">Hazır</option>
                            <option value="on_way">Yolda</option>
                            <option value="delivered">Teslim Edildi</option>
                            <option value="cancelled">İptal Edildi</option>
                          </select>
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap">
                          <select
                            value={order.courier_id || ''}
                            onChange={async (e) => {
                              try {
                                const res = await fetch(`/api/admin/orders/${order.id}`, {
                                  method: 'POST',
                                  headers: { 
                                    'Content-Type': 'application/json',
                                    'Authorization': `Bearer ${localStorage.getItem('token')}`
                                  },
                                  body: JSON.stringify({ ...order, courier_id: e.target.value })
                                });
                                if (res.ok) {
                                  toast.success('Kurye atandı');
                                  fetchOrders();
                                }
                              } catch (e) { toast.error('Atama başarısız'); }
                            }}
                            className="rounded-lg border-gray-100 bg-gray-50 py-1 px-2 text-[10px] outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
                          >
                            <option value="">Kurye Seçin</option>
                            {couriers.map(c => (
                              <option key={c.user_id} value={c.user_id}>{c.name}</option>
                            ))}
                          </select>
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap text-xs text-gray-400">{new Date(order.created_at).toLocaleString('tr-TR')}</td>
                      </tr>
                    ))}
                    {orders.length === 0 && (
                      <tr>
                        <td colSpan={7} className="px-4 py-8 text-center text-gray-400 text-xs italic">
                          Henüz sipariş bulunmuyor.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {activeTab === 'system' && (
            <div className="p-4 md:p-6">
              <div className="mb-6">
                <h2 className="text-lg font-bold text-gray-900">Sistem Bilgileri</h2>
                <p className="text-xs text-gray-400 font-medium uppercase tracking-wider">Sunucu ve Altyapı Durumu</p>
              </div>
              <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
                <div className="p-6 space-y-6">
                  <div className="flex items-center justify-between py-3 border-b border-gray-50">
                    <div className="flex items-center gap-3">
                      <div className="w-2 h-2 rounded-full bg-green-500 animate-pulse" />
                      <p className="text-sm font-medium text-gray-500">Sunucu Durumu</p>
                    </div>
                    <p className="text-sm font-bold text-gray-900">{system.server_status || 'Çalışıyor'}</p>
                  </div>
                  <div className="flex items-center justify-between py-3 border-b border-gray-50">
                    <p className="text-sm font-medium text-gray-500 ml-5">Çalışma Süresi (Uptime)</p>
                    <p className="text-sm font-bold text-gray-900">{system.uptime || '99.9%'}</p>
                  </div>
                  <div className="flex items-center justify-between py-3">
                    <p className="text-sm font-medium text-gray-500 ml-5">Sistem Sürümü</p>
                    <p className="text-sm font-bold text-gray-900">{system.version || 'v2.4.0-stable'}</p>
                  </div>
                </div>
                <div className="bg-gray-50 p-4 flex items-center justify-center">
                  <p className="text-[10px] text-gray-400 font-bold uppercase tracking-widest">Tüm sistemler optimize edildi</p>
                </div>
              </div>
            </div>
          )}
          
          {activeTab === 'categories' && (
            <div className="p-4 md:p-6">
              <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-6">
                <div>
                  <h2 className="text-lg font-bold text-gray-900">Detaylı Veri Görünümü</h2>
                  <p className="text-xs text-gray-400 font-medium uppercase tracking-wider">Kategoriler</p>
                </div>
                <button 
                  onClick={() => handleSaveCategory({ name: 'Yeni Kategori', restaurant_id: '' })}
                  className="flex items-center px-4 py-2 bg-primary text-white rounded-xl text-sm font-bold hover:bg-primary/90 transition-all shadow-md shadow-primary/20"
                >
                  <Plus className="w-4 h-4 mr-2" />
                  Yeni Kategori
                </button>
              </div>
              
              {/* Mobile View for Categories */}
              <div className="md:hidden space-y-4">
                {categories.map((cat) => (
                  <div key={cat.id} className="bg-white p-4 rounded-2xl border border-gray-100 shadow-sm space-y-4">
                    <div className="space-y-3">
                      <div>
                        <label className="text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-1 block">Kategori Adı</label>
                        <input
                          type="text"
                          value={cat.name}
                          onChange={(e) => {
                            const newCats = [...categories];
                            const idx = newCats.findIndex(c => c.id === cat.id);
                            newCats[idx].name = e.target.value;
                            setCategories(newCats);
                          }}
                          className="w-full rounded-xl border-gray-100 bg-gray-50 py-2 px-3 text-xs outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
                        />
                      </div>
                      <div>
                        <label className="text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-1 block">İkon</label>
                        <input
                          type="text"
                          value={cat.icon || ''}
                          onChange={(e) => {
                            const newCats = [...categories];
                            const idx = newCats.findIndex(c => c.id === cat.id);
                            newCats[idx].icon = e.target.value;
                            setCategories(newCats);
                          }}
                          className="w-full rounded-xl border-gray-100 bg-gray-50 py-2 px-3 text-xs outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
                          placeholder="Örn: Pizza"
                        />
                      </div>
                    </div>
                    <div className="flex gap-2 pt-2 border-t border-gray-50">
                      <button 
                        onClick={() => handleSaveCategory(cat)} 
                        className="flex-1 flex items-center justify-center gap-2 py-2 bg-primary/10 text-primary rounded-xl text-xs font-bold transition-colors"
                      >
                        <Save className="w-4 h-4" />
                        Kaydet
                      </button>
                      <button 
                        onClick={() => handleDeleteCategory(cat.id)} 
                        className="flex-1 flex items-center justify-center gap-2 py-2 bg-red-50 text-red-500 rounded-xl text-xs font-bold transition-colors"
                      >
                        <Trash2 className="w-4 h-4" />
                        Sil
                      </button>
                    </div>
                  </div>
                ))}
                {categories.length === 0 && (
                  <div className="text-center py-8 text-gray-400 text-xs italic bg-white rounded-2xl border border-dashed border-gray-200">
                    Henüz kategori bulunmuyor.
                  </div>
                )}
              </div>

              {/* Desktop View for Categories */}
              <div className="hidden md:block overflow-x-auto">
                <table className="min-w-full divide-y divide-gray-100">
                  <thead>
                    <tr className="bg-gray-50/50">
                      <th className="px-4 py-3 text-left text-[10px] font-bold text-gray-400 uppercase tracking-widest">Kategori Adı</th>
                      <th className="px-4 py-3 text-left text-[10px] font-bold text-gray-400 uppercase tracking-widest">İkon</th>
                      <th className="px-4 py-3 text-right text-[10px] font-bold text-gray-400 uppercase tracking-widest">İşlemler</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-50">
                    {categories.map((cat) => (
                      <tr key={cat.id} className="hover:bg-gray-50/50 transition-colors">
                        <td className="px-4 py-3">
                          <input
                            type="text"
                            value={cat.name}
                            onChange={(e) => {
                              const newCats = [...categories];
                              const idx = newCats.findIndex(c => c.id === cat.id);
                              newCats[idx].name = e.target.value;
                              setCategories(newCats);
                            }}
                            className="w-full rounded-lg border-gray-100 bg-gray-50 py-1.5 px-3 text-xs outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
                          />
                        </td>
                        <td className="px-4 py-3">
                          <input
                            type="text"
                            value={cat.icon || ''}
                            onChange={(e) => {
                              const newCats = [...categories];
                              const idx = newCats.findIndex(c => c.id === cat.id);
                              newCats[idx].icon = e.target.value;
                              setCategories(newCats);
                            }}
                            className="w-full rounded-lg border-gray-100 bg-gray-50 py-1.5 px-3 text-xs outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
                            placeholder="Örn: Pizza"
                          />
                        </td>
                        <td className="px-4 py-3 text-right whitespace-nowrap">
                          <div className="flex justify-end gap-1.5">
                            <button 
                              onClick={() => handleSaveCategory(cat)} 
                              className="p-1.5 text-primary hover:bg-primary/10 rounded-lg transition-colors"
                              title="Kaydet"
                            >
                              <Save className="w-4 h-4" />
                            </button>
                            <button 
                              onClick={() => handleDeleteCategory(cat.id)} 
                              className="p-1.5 text-red-500 hover:bg-red-50 rounded-lg transition-colors"
                              title="Sil"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                    {categories.length === 0 && (
                      <tr>
                        <td colSpan={3} className="px-4 py-8 text-center text-gray-400 text-xs italic">
                          Henüz kategori bulunmuyor.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {activeTab === 'packages' && (
            <div className="p-6 space-y-8">
              <div className="flex justify-between items-center">
                <div>
                  <h2 className="text-xl font-bold text-gray-900">Üyelik Paketleri</h2>
                  <p className="text-xs text-gray-400 font-medium uppercase tracking-wider">Restoranlar için satış paketleri</p>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                <div className="space-y-6">
                  <h3 className="font-bold text-gray-900 uppercase tracking-wider text-xs">Yeni Paket Ekle / Düzenle</h3>
                  <div className="space-y-4 bg-gray-50 p-6 rounded-2xl border border-gray-100">
                    <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-1">
                        <label className="text-[10px] font-bold text-gray-400 uppercase">Paket ID</label>
                        <input
                          type="text"
                          value={newPackage.id}
                          onChange={(e) => setNewPackage({ ...newPackage, id: e.target.value })}
                          className="w-full rounded-xl border-gray-200 py-2 px-4 text-sm outline-none focus:ring-2 focus:ring-primary/20"
                          placeholder="Örn: gold_monthly"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-[10px] font-bold text-gray-400 uppercase">Paket Adı</label>
                        <input
                          type="text"
                          value={newPackage.name}
                          onChange={(e) => setNewPackage({ ...newPackage, name: e.target.value })}
                          className="w-full rounded-xl border-gray-200 py-2 px-4 text-sm outline-none focus:ring-2 focus:ring-primary/20"
                          placeholder="Örn: Gold Üyelik"
                        />
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-1">
                        <label className="text-[10px] font-bold text-gray-400 uppercase">Fiyat (₺)</label>
                        <input
                          type="number"
                          value={newPackage.price}
                          onChange={(e) => setNewPackage({ ...newPackage, price: parseFloat(e.target.value) })}
                          className="w-full rounded-xl border-gray-200 py-2 px-4 text-sm outline-none focus:ring-2 focus:ring-primary/20"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-[10px] font-bold text-gray-400 uppercase">Süre (Gün)</label>
                        <input
                          type="number"
                          value={newPackage.duration_days}
                          onChange={(e) => setNewPackage({ ...newPackage, duration_days: parseInt(e.target.value) })}
                          className="w-full rounded-xl border-gray-200 py-2 px-4 text-sm outline-none focus:ring-2 focus:ring-primary/20"
                        />
                      </div>
                    </div>
                    <button
                      onClick={handleSavePackage}
                      className="w-full bg-primary text-white py-3 rounded-xl font-bold shadow-lg shadow-primary/20 hover:bg-primary/90 transition-all"
                    >
                      Paketi Kaydet
                    </button>
                  </div>
                </div>

                <div className="space-y-6">
                  <h3 className="font-bold text-gray-900 uppercase tracking-wider text-xs">Mevcut Paketler</h3>
                  <div className="grid grid-cols-1 gap-4">
                    {subscriptionPackages.map((pkg) => (
                      <div key={pkg.id} className="bg-white p-4 rounded-2xl border border-gray-100 flex justify-between items-center shadow-sm">
                        <div>
                          <h4 className="font-bold text-gray-900">{pkg.name}</h4>
                          <p className="text-xs text-gray-400 font-medium">{pkg.duration_days} Gün • ₺{pkg.price}</p>
                        </div>
                        <div className="flex gap-2">
                          <button 
                            onClick={() => setNewPackage(pkg)}
                            className="p-2 text-blue-500 hover:bg-blue-50 rounded-xl transition-colors"
                          >
                            <Edit size={18} />
                          </button>
                          <button 
                            onClick={async () => {
                              if (!confirm('Silmek istediğinize emin misiniz?')) return;
                              await fetch(`/api/admin/packages/delete/${pkg.id}`, {
                                method: 'POST',
                                headers: { 'Authorization': `Bearer ${localStorage.getItem('token')}` }
                              });
                              fetchSubscriptionPackages();
                            }}
                            className="p-2 text-red-500 hover:bg-red-50 rounded-xl transition-colors"
                          >
                            <Trash2 size={18} />
                          </button>
                        </div>
                      </div>
                    ))}
                    {subscriptionPackages.length === 0 && (
                      <div className="text-center py-12 bg-gray-50 rounded-3xl border border-dashed border-gray-200">
                        <Package className="w-12 h-12 text-gray-300 mx-auto mb-3" />
                        <p className="text-sm text-gray-400 font-medium uppercase tracking-wider">Henüz paket tanımlanmadı</p>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'pos' && (
            <div className="p-6 space-y-8">
              <div className="flex justify-between items-center">
                <div>
                  <h2 className="text-xl font-bold text-gray-900">Ödeme Yöntemleri & Sanal POS</h2>
                  <p className="text-xs text-gray-400 font-medium uppercase tracking-wider">PayTR ve diğer ödeme sistemleri entegrasyonu</p>
                </div>
                <button
                  onClick={handleSavePos}
                  className="bg-primary text-white px-8 py-3 rounded-xl font-bold shadow-lg shadow-primary/20 hover:bg-primary/90 transition-all flex items-center"
                >
                  <Save className="w-5 h-5 mr-2" />
                  Ayarları Kaydet
                </button>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                <div className="space-y-6">
                  <div className="bg-white p-6 rounded-3xl border border-gray-100 shadow-sm space-y-6">
                    <div className="flex items-center gap-4 mb-2">
                      <div className="bg-blue-50 p-3 rounded-2xl">
                        <CreditCard className="text-blue-600 w-6 h-6" />
                      </div>
                      <div>
                        <h3 className="font-bold text-gray-900">PayTR Entegrasyonu</h3>
                        <p className="text-xs text-gray-400">Sanal POS ayarlarınızı buradan yönetin</p>
                      </div>
                    </div>

                    <div className="space-y-4">
                      <div className="space-y-1">
                        <label className="text-[10px] font-bold text-gray-400 uppercase">Mağaza No (Merchant ID)</label>
                        <input
                          type="text"
                          value={posConfig.merchantId}
                          onChange={(e) => setPosConfig({ ...posConfig, merchantId: e.target.value })}
                          className="w-full rounded-xl border-gray-100 bg-gray-50 py-2.5 px-4 text-sm outline-none focus:ring-2 focus:ring-primary/20"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-[10px] font-bold text-gray-400 uppercase">Mağaza API Key</label>
                        <input
                          type="password"
                          value={posConfig.apiKey}
                          onChange={(e) => setPosConfig({ ...posConfig, apiKey: e.target.value })}
                          className="w-full rounded-xl border-gray-100 bg-gray-50 py-2.5 px-4 text-sm outline-none focus:ring-2 focus:ring-primary/20"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-[10px] font-bold text-gray-400 uppercase">Mağaza API Secret</label>
                        <input
                          type="password"
                          value={posConfig.secretKey}
                          onChange={(e) => setPosConfig({ ...posConfig, secretKey: e.target.value })}
                          className="w-full rounded-xl border-gray-100 bg-gray-50 py-2.5 px-4 text-sm outline-none focus:ring-2 focus:ring-primary/20"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-[10px] font-bold text-gray-400 uppercase">Çalışma Modu</label>
                        <select
                          value={posConfig.environment}
                          onChange={(e) => setPosConfig({ ...posConfig, environment: e.target.value as any })}
                          className="w-full rounded-xl border-gray-100 bg-gray-50 py-2.5 px-4 text-sm outline-none focus:ring-2 focus:ring-primary/20"
                        >
                          <option value="sandbox">Test (Sandbox)</option>
                          <option value="production">Canlı (Production)</option>
                        </select>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="space-y-6">
                  <div className="bg-emerald-50 p-6 rounded-3xl border border-emerald-100">
                    <h3 className="font-bold text-emerald-900 mb-2">Entegrasyon Durumu</h3>
                    <div className="flex items-center gap-2 text-emerald-600 text-sm font-bold">
                      <CheckCircle2 size={18} />
                      <span>Sistem ödeme almaya hazır</span>
                    </div>
                    <p className="text-xs text-emerald-700/60 mt-2">
                      PayTR ayarlarınız doğru yapılandırıldığında müşterileriniz kredi kartı ile ödeme yapabilir.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'restaurants' && (
            <div className="p-4 md:p-6">
              <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-6">
                <div>
                  <h2 className="text-lg font-bold text-gray-900">Detaylı Veri Görünümü</h2>
                  <p className="text-xs text-gray-400 font-medium uppercase tracking-wider">Restoranlar</p>
                </div>
                <button 
                  onClick={() => {
                    setNewRestaurant({ ...newRestaurant, business_type: 'restaurant' });
                    setIsRestaurantModalOpen(true);
                  }}
                  className="w-full sm:w-auto flex items-center justify-center px-4 py-2 bg-primary text-white rounded-xl text-sm font-bold hover:bg-primary/90 transition-all shadow-md shadow-primary/20"
                >
                  <Plus className="w-4 h-4 mr-2" />
                  Yeni Restoran
                </button>
              </div>
              
              {/* Mobile Card View */}
              <div className="md:hidden space-y-4">
                {restaurants.filter(r => r.business_type === 'restaurant' || !r.business_type).map((res) => (
                  <div key={res.id} className="bg-white p-4 rounded-2xl border border-gray-100 shadow-sm space-y-4">
                    <div className="flex justify-between items-start">
                      <div>
                        <h3 className="font-bold text-gray-900">{res.name}</h3>
                        <p className="text-[10px] text-gray-400">Sahip ID: {res.owner_id}</p>
                      </div>
                      <div className="flex flex-col items-end gap-1">
                        <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">Komisyon</span>
                        <input
                          type="number"
                          value={res.commission_rate}
                          onChange={(e) => {
                            const newRes = [...restaurants];
                            const idx = newRes.findIndex(r => r.id === res.id);
                            newRes[idx].commission_rate = parseFloat(e.target.value);
                            setRestaurants(newRes);
                          }}
                          className="w-16 rounded-lg border-gray-100 bg-gray-50 py-1 px-2 text-xs text-right outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div className="space-y-1">
                        <label className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">Durum</label>
                        <select
                          value={res.status}
                          onChange={(e) => {
                            const newRes = [...restaurants];
                            const idx = newRes.findIndex(r => r.id === res.id);
                            newRes[idx].status = e.target.value as any;
                            setRestaurants(newRes);
                          }}
                          className="w-full rounded-lg border-gray-100 bg-gray-50 py-1.5 px-2 text-[10px] font-bold outline-none"
                        >
                          <option value="pending">Bekliyor</option>
                          <option value="approved">Onaylı</option>
                          <option value="rejected">Reddedildi</option>
                        </select>
                      </div>
                      <div className="space-y-1">
                        <label className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">Menü</label>
                        <select
                          value={res.menu_status}
                          onChange={(e) => {
                            const newRes = [...restaurants];
                            const idx = newRes.findIndex(r => r.id === res.id);
                            newRes[idx].menu_status = e.target.value as any;
                            setRestaurants(newRes);
                          }}
                          className="w-full rounded-lg border-gray-100 bg-gray-50 py-1.5 px-2 text-[10px] font-bold outline-none"
                        >
                          <option value="pending">Bekliyor</option>
                          <option value="approved">Onaylı</option>
                          <option value="needs_revision">Revize Gerekli</option>
                        </select>
                      </div>
                    </div>

                    <div className="flex justify-between items-center pt-3 border-t border-gray-50">
                      <div className="text-[10px] text-gray-500">
                        <span className="font-bold">{res.region || 'Merkez'}</span> • {res.operating_hours || '09:00-22:00'}
                      </div>
                      <div className="flex gap-2">
                        <button 
                          onClick={() => handleSaveRestaurant({ ...res, is_active: !res.is_active })} 
                          className={`p-2 rounded-xl transition-all ${
                            res.is_active 
                              ? 'bg-emerald-50 text-emerald-600 hover:bg-emerald-100' 
                              : 'bg-gray-50 text-gray-400 hover:bg-gray-100'
                          }`}
                          title={res.is_active ? 'Restoranı Kapat' : 'Restoranı Aç'}
                        >
                          <Power className="w-4 h-4" />
                        </button>
                        <button 
                          onClick={() => {
                            setNewRestaurant(res);
                            setIsRestaurantModalOpen(true);
                          }}
                          className="p-2 text-blue-500 bg-blue-50 rounded-xl"
                          title="Düzenle"
                        >
                          <Edit className="w-4 h-4" />
                        </button>
                        <button 
                          onClick={() => handleSaveRestaurant(res)} 
                          className="p-2 text-primary bg-primary/5 rounded-xl"
                        >
                          <Save className="w-4 h-4" />
                        </button>
                        <button 
                          onClick={() => handleDeleteRestaurant(res.id)} 
                          className="p-2 text-red-500 bg-red-50 rounded-xl"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              {/* Desktop Table View */}
              <div className="hidden md:block overflow-x-auto">
                <table className="min-w-full divide-y divide-gray-100">
                  <thead>
                    <tr className="bg-gray-50/50">
                      <th className="px-4 py-3 text-left text-[10px] font-bold text-gray-400 uppercase tracking-widest">Restoran Bilgileri</th>
                      <th className="px-4 py-3 text-left text-[10px] font-bold text-gray-400 uppercase tracking-widest">Komisyon (%)</th>
                      <th className="px-4 py-3 text-left text-[10px] font-bold text-gray-400 uppercase tracking-widest">Durum</th>
                      <th className="px-4 py-3 text-left text-[10px] font-bold text-gray-400 uppercase tracking-widest">Menü Durumu</th>
                      <th className="px-4 py-3 text-left text-[10px] font-bold text-gray-400 uppercase tracking-widest">Bölge & Saatler</th>
                      <th className="px-4 py-3 text-right text-[10px] font-bold text-gray-400 uppercase tracking-widest">İşlemler</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-50">
                    {restaurants.filter(r => r.business_type === 'restaurant' || !r.business_type).map((res) => (
                      <tr key={res.id} className="hover:bg-gray-50/50 transition-colors">
                        <td className="px-4 py-3">
                          <div className="font-bold text-gray-900 text-xs">{res.name}</div>
                          <div className="text-[10px] text-gray-400">Sahip ID: {res.owner_id}</div>
                        </td>
                        <td className="px-4 py-3">
                          <input
                            type="number"
                            value={res.commission_rate}
                            onChange={(e) => {
                              const newRes = [...restaurants];
                              const idx = newRes.findIndex(r => r.id === res.id);
                              newRes[idx].commission_rate = parseFloat(e.target.value);
                              setRestaurants(newRes);
                            }}
                            className="w-16 rounded-lg border-gray-100 bg-gray-50 py-1 px-2 text-xs outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
                          />
                        </td>
                        <td className="px-4 py-3">
                          <select
                            value={res.status}
                            onChange={(e) => {
                              const newRes = [...restaurants];
                              const idx = newRes.findIndex(r => r.id === res.id);
                              newRes[idx].status = e.target.value as any;
                              setRestaurants(newRes);
                            }}
                            className="rounded-lg border-gray-100 bg-gray-50 py-1 px-2 text-[10px] font-bold outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
                          >
                            <option value="pending">Bekliyor</option>
                            <option value="approved">Onaylı</option>
                            <option value="rejected">Reddedildi</option>
                          </select>
                        </td>
                        <td className="px-4 py-3">
                          <select
                            value={res.menu_status}
                            onChange={(e) => {
                              const newRes = [...restaurants];
                              const idx = newRes.findIndex(r => r.id === res.id);
                              newRes[idx].menu_status = e.target.value as any;
                              setRestaurants(newRes);
                            }}
                            className="rounded-lg border-gray-100 bg-gray-50 py-1 px-2 text-[10px] font-bold outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
                          >
                            <option value="pending">Bekliyor</option>
                            <option value="approved">Onaylı</option>
                            <option value="needs_revision">Revize Gerekli</option>
                          </select>
                        </td>
                        <td className="px-4 py-3">
                          <div className="text-xs text-gray-600 font-medium">{res.region || 'Merkez'}</div>
                          <input
                            type="text"
                            value={res.operating_hours || '09:00-22:00'}
                            onChange={(e) => {
                              const newRes = [...restaurants];
                              const idx = newRes.findIndex(r => r.id === res.id);
                              newRes[idx].operating_hours = e.target.value;
                              setRestaurants(newRes);
                            }}
                            className="w-24 mt-1 rounded-lg border-gray-100 bg-gray-50 py-0.5 px-2 text-[10px] outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
                          />
                        </td>
                        <td className="px-4 py-3 text-right whitespace-nowrap">
                          <div className="flex justify-end gap-1.5">
                            <button 
                              onClick={() => handleSaveRestaurant({ ...res, is_active: !res.is_active })} 
                              className={`p-1.5 rounded-lg transition-all ${
                                res.is_active 
                                  ? 'text-emerald-600 hover:bg-emerald-50' 
                                  : 'text-gray-400 hover:bg-gray-50'
                              }`}
                              title={res.is_active ? 'Restoranı Kapat' : 'Restoranı Aç'}
                            >
                              <Power className="w-4 h-4" />
                            </button>
                            <button 
                              onClick={() => {
                                setNewRestaurant(res);
                                setIsRestaurantModalOpen(true);
                              }}
                              className="p-1.5 text-blue-500 hover:bg-blue-50 rounded-lg transition-colors"
                              title="Düzenle"
                            >
                              <Edit className="w-4 h-4" />
                            </button>
                            <button 
                              onClick={() => handleSaveRestaurant(res)} 
                              className="p-1.5 text-primary hover:bg-primary/10 rounded-lg transition-colors"
                            >
                              <Save className="w-4 h-4" />
                            </button>
                            <button 
                              onClick={() => handleDeleteRestaurant(res.id)} 
                              className="p-1.5 text-red-500 hover:bg-red-50 rounded-lg transition-colors"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {activeTab === 'markets' && (
            <div className="p-4 md:p-6">
              <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-6">
                <div>
                  <h2 className="text-lg font-bold text-gray-900">Detaylı Veri Görünümü</h2>
                  <p className="text-xs text-gray-400 font-medium uppercase tracking-wider">Marketler</p>
                </div>
                <button 
                  onClick={() => {
                    setNewRestaurant({ ...newRestaurant, business_type: 'market' });
                    setIsRestaurantModalOpen(true);
                  }}
                  className="w-full sm:w-auto flex items-center justify-center px-4 py-2 bg-blue-600 text-white rounded-xl text-sm font-bold hover:bg-blue-700 transition-all shadow-md shadow-blue-200"
                >
                  <Plus className="w-4 h-4 mr-2" />
                  Yeni Market
                </button>
              </div>
              
              {/* Mobile Card View */}
              <div className="md:hidden space-y-4">
                {restaurants.filter(r => r.business_type === 'market').map((res) => (
                  <div key={res.id} className="bg-white p-4 rounded-2xl border border-gray-100 shadow-sm space-y-4">
                    <div className="flex justify-between items-start">
                      <div>
                        <h3 className="font-bold text-gray-900">{res.name}</h3>
                        <p className="text-[10px] text-gray-400">Sahip ID: {res.owner_id}</p>
                      </div>
                      <div className="flex flex-col items-end gap-1">
                        <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">Komisyon</span>
                        <input
                          type="number"
                          value={res.commission_rate}
                          onChange={(e) => {
                            const newRes = [...restaurants];
                            const idx = newRes.findIndex(r => r.id === res.id);
                            newRes[idx].commission_rate = parseFloat(e.target.value);
                            setRestaurants(newRes);
                          }}
                          className="w-16 rounded-lg border-gray-100 bg-gray-50 py-1 px-2 text-xs text-right outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div className="space-y-1">
                        <label className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">Durum</label>
                        <select
                          value={res.status}
                          onChange={(e) => {
                            const newRes = [...restaurants];
                            const idx = newRes.findIndex(r => r.id === res.id);
                            newRes[idx].status = e.target.value as any;
                            setRestaurants(newRes);
                          }}
                          className="w-full rounded-lg border-gray-100 bg-gray-50 py-1.5 px-2 text-[10px] font-bold outline-none"
                        >
                          <option value="pending">Bekliyor</option>
                          <option value="approved">Onaylı</option>
                          <option value="rejected">Reddedildi</option>
                        </select>
                      </div>
                      <div className="space-y-1">
                        <label className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">Katalog</label>
                        <select
                          value={res.menu_status}
                          onChange={(e) => {
                            const newRes = [...restaurants];
                            const idx = newRes.findIndex(r => r.id === res.id);
                            newRes[idx].menu_status = e.target.value as any;
                            setRestaurants(newRes);
                          }}
                          className="w-full rounded-lg border-gray-100 bg-gray-50 py-1.5 px-2 text-[10px] font-bold outline-none"
                        >
                          <option value="pending">Bekliyor</option>
                          <option value="approved">Onaylı</option>
                          <option value="needs_revision">Revize Gerekli</option>
                        </select>
                      </div>
                    </div>

                    <div className="flex justify-between items-center pt-3 border-t border-gray-50">
                      <div className="text-[10px] text-gray-500">
                        <span className="font-bold">{res.region || 'Merkez'}</span> • {res.operating_hours || '09:00-22:00'}
                      </div>
                      <div className="flex gap-2">
                        <button 
                          onClick={() => handleSaveRestaurant({ ...res, is_active: !res.is_active })} 
                          className={`p-2 rounded-xl transition-all ${
                            res.is_active 
                              ? 'bg-emerald-50 text-emerald-600 hover:bg-emerald-100' 
                              : 'bg-gray-50 text-gray-400 hover:bg-gray-100'
                          }`}
                          title={res.is_active ? 'Marketi Kapat' : 'Marketi Aç'}
                        >
                          <Power className="w-4 h-4" />
                        </button>
                        <button 
                          onClick={() => {
                            setNewRestaurant(res);
                            setIsRestaurantModalOpen(true);
                          }}
                          className="p-2 text-blue-500 bg-blue-50 rounded-xl"
                          title="Düzenle"
                        >
                          <Edit className="w-4 h-4" />
                        </button>
                        <button 
                          onClick={() => handleSaveRestaurant(res)} 
                          className="p-2 text-blue-600 bg-blue-50 rounded-xl"
                        >
                          <Save className="w-4 h-4" />
                        </button>
                        <button 
                          onClick={() => handleDeleteRestaurant(res.id)} 
                          className="p-2 text-red-500 bg-red-50 rounded-xl"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              {/* Desktop Table View */}
              <div className="hidden md:block overflow-x-auto">
                <table className="min-w-full divide-y divide-gray-100">
                  <thead>
                    <tr className="bg-gray-50/50">
                      <th className="px-4 py-3 text-left text-[10px] font-bold text-gray-400 uppercase tracking-widest">Market Bilgileri</th>
                      <th className="px-4 py-3 text-left text-[10px] font-bold text-gray-400 uppercase tracking-widest">Komisyon (%)</th>
                      <th className="px-4 py-3 text-left text-[10px] font-bold text-gray-400 uppercase tracking-widest">Durum</th>
                      <th className="px-4 py-3 text-left text-[10px] font-bold text-gray-400 uppercase tracking-widest">Katalog Durumu</th>
                      <th className="px-4 py-3 text-left text-[10px] font-bold text-gray-400 uppercase tracking-widest">Bölge & Saatler</th>
                      <th className="px-4 py-3 text-right text-[10px] font-bold text-gray-400 uppercase tracking-widest">İşlemler</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-50">
                    {restaurants.filter(r => r.business_type === 'market').map((res) => (
                      <tr key={res.id} className="hover:bg-gray-50/50 transition-colors">
                        <td className="px-4 py-3">
                          <div className="font-bold text-gray-900 text-xs">{res.name}</div>
                          <div className="text-[10px] text-gray-400">Sahip ID: {res.owner_id}</div>
                        </td>
                        <td className="px-4 py-3">
                          <input
                            type="number"
                            value={res.commission_rate}
                            onChange={(e) => {
                              const newRes = [...restaurants];
                              const idx = newRes.findIndex(r => r.id === res.id);
                              newRes[idx].commission_rate = parseFloat(e.target.value);
                              setRestaurants(newRes);
                            }}
                            className="w-16 rounded-lg border-gray-100 bg-gray-50 py-1 px-2 text-xs outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
                          />
                        </td>
                        <td className="px-4 py-3">
                          <select
                            value={res.status}
                            onChange={(e) => {
                              const newRes = [...restaurants];
                              const idx = newRes.findIndex(r => r.id === res.id);
                              newRes[idx].status = e.target.value as any;
                              setRestaurants(newRes);
                            }}
                            className="rounded-lg border-gray-100 bg-gray-50 py-1 px-2 text-[10px] font-bold outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
                          >
                            <option value="pending">Bekliyor</option>
                            <option value="approved">Onaylı</option>
                            <option value="rejected">Reddedildi</option>
                          </select>
                        </td>
                        <td className="px-4 py-3">
                          <select
                            value={res.menu_status}
                            onChange={(e) => {
                              const newRes = [...restaurants];
                              const idx = newRes.findIndex(r => r.id === res.id);
                              newRes[idx].menu_status = e.target.value as any;
                              setRestaurants(newRes);
                            }}
                            className="rounded-lg border-gray-100 bg-gray-50 py-1 px-2 text-[10px] font-bold outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
                          >
                            <option value="pending">Bekliyor</option>
                            <option value="approved">Onaylı</option>
                            <option value="needs_revision">Revize Gerekli</option>
                          </select>
                        </td>
                        <td className="px-4 py-3">
                          <div className="text-xs text-gray-600 font-medium">{res.region || 'Merkez'}</div>
                          <input
                            type="text"
                            value={res.operating_hours || '09:00-22:00'}
                            onChange={(e) => {
                              const newRes = [...restaurants];
                              const idx = newRes.findIndex(r => r.id === res.id);
                              newRes[idx].operating_hours = e.target.value;
                              setRestaurants(newRes);
                            }}
                            className="w-24 mt-1 rounded-lg border-gray-100 bg-gray-50 py-0.5 px-2 text-[10px] outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
                          />
                        </td>
                        <td className="px-4 py-3 text-right whitespace-nowrap">
                          <div className="flex justify-end gap-1.5">
                            <button 
                              onClick={() => handleSaveRestaurant({ ...res, is_active: !res.is_active })} 
                              className={`p-1.5 rounded-lg transition-all ${
                                res.is_active 
                                  ? 'text-emerald-600 hover:bg-emerald-50' 
                                  : 'text-gray-400 hover:bg-gray-50'
                              }`}
                              title={res.is_active ? 'Marketi Kapat' : 'Marketi Aç'}
                            >
                              <Power className="w-4 h-4" />
                            </button>
                            <button 
                              onClick={() => {
                                setNewRestaurant(res);
                                setIsRestaurantModalOpen(true);
                              }}
                              className="p-1.5 text-blue-500 hover:bg-blue-50 rounded-lg transition-colors"
                              title="Düzenle"
                            >
                              <Edit className="w-4 h-4" />
                            </button>
                            <button 
                              onClick={() => handleSaveRestaurant(res)} 
                              className="p-1.5 text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                            >
                              <Save className="w-4 h-4" />
                            </button>
                            <button 
                              onClick={() => handleDeleteRestaurant(res.id)} 
                              className="p-1.5 text-red-500 hover:bg-red-50 rounded-lg transition-colors"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {activeTab === 'couriers' && (
            <div className="p-4 md:p-6">
              <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-6">
                <div>
                  <h2 className="text-lg font-bold text-gray-900">Detaylı Veri Görünümü</h2>
                  <p className="text-xs text-gray-400 font-medium uppercase tracking-wider">Kuryeler</p>
                </div>
                <button 
                  onClick={() => setIsCourierModalOpen(true)}
                  className="w-full sm:w-auto flex items-center justify-center px-4 py-2 bg-primary text-white rounded-xl text-sm font-bold hover:bg-primary/90 transition-all shadow-md shadow-primary/20"
                >
                  <Plus className="w-4 h-4 mr-2" />
                  Yeni Kurye
                </button>
              </div>
              
              {/* Mobile Card View */}
              <div className="md:hidden space-y-4">
                {couriers.map((courier) => (
                  <div key={courier.user_id} className="bg-white p-4 rounded-2xl border border-gray-100 shadow-sm space-y-4">
                    <div className="flex justify-between items-start">
                      <div className="flex items-center gap-3">
                        <div className="bg-emerald-50 p-2 rounded-xl text-emerald-500">
                          <Truck size={20} />
                        </div>
                        <div>
                          <h3 className="font-bold text-gray-900">{courier.name}</h3>
                          <p className="text-[10px] text-gray-400">{courier.email}</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-1 bg-yellow-50 px-2 py-0.5 rounded-lg">
                        <Star className="w-3 h-3 text-yellow-500 fill-yellow-500" />
                        <span className="text-[10px] font-bold text-yellow-700">{courier.performance_score || '0.0'}</span>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div className="space-y-1">
                        <label className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">Komisyon (%)</label>
                        <input
                          type="number"
                          value={courier.commission_rate}
                          onChange={(e) => {
                            const newCouriers = [...couriers];
                            const idx = newCouriers.findIndex(c => c.user_id === courier.user_id);
                            newCouriers[idx].commission_rate = parseFloat(e.target.value);
                            setCouriers(newCouriers);
                          }}
                          className="w-full rounded-lg border-gray-100 bg-gray-50 py-1.5 px-2 text-xs outline-none"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">Durum</label>
                        <select
                          value={courier.application_status}
                          onChange={(e) => {
                            const newCouriers = [...couriers];
                            const idx = newCouriers.findIndex(c => c.user_id === courier.user_id);
                            newCouriers[idx].application_status = e.target.value as any;
                            setCouriers(newCouriers);
                          }}
                          className="w-full rounded-lg border-gray-100 bg-gray-50 py-1.5 px-2 text-[10px] font-bold outline-none"
                        >
                          <option value="pending">Bekliyor</option>
                          <option value="approved">Onaylı</option>
                          <option value="rejected">Reddedildi</option>
                        </select>
                      </div>
                    </div>

                    <div className="flex justify-between items-center pt-3 border-t border-gray-50">
                      <div className="text-[10px] text-gray-500 font-medium">
                        {courier.vehicle_type || 'Belirtilmemiş'} • {courier.assigned_region || 'Bölge Yok'}
                      </div>
                      <div className="flex gap-2">
                        <button 
                          onClick={() => handleSaveCourier(courier)} 
                          className="p-2 text-primary bg-primary/5 rounded-xl"
                        >
                          <Save className="w-4 h-4" />
                        </button>
                        <button 
                          onClick={async () => {
                            if (!confirm('Bu kuryeyi silmek istediğinize emin misiniz?')) return;
                            try {
                              const res = await fetch(`/api/admin/couriers/delete/${courier.user_id}`, {
                                method: 'POST',
                                headers: { 'Authorization': `Bearer ${localStorage.getItem('token')}` }
                              });
                              if (res.ok) {
                                toast.success('Kurye silindi');
                                fetchCouriers();
                              }
                            } catch (e) {
                              toast.error('Silme başarısız');
                            }
                          }}
                          className="p-2 text-red-500 bg-red-50 rounded-xl"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              {/* Desktop Table View */}
              <div className="hidden md:block overflow-x-auto">
                <table className="min-w-full divide-y divide-gray-100">
                  <thead>
                    <tr className="bg-gray-50/50">
                      <th className="px-4 py-3 text-left text-[10px] font-bold text-gray-400 uppercase tracking-widest">Kurye Bilgileri</th>
                      <th className="px-4 py-3 text-left text-[10px] font-bold text-gray-400 uppercase tracking-widest">Komisyon (%)</th>
                      <th className="px-4 py-3 text-left text-[10px] font-bold text-gray-400 uppercase tracking-widest">Durum</th>
                      <th className="px-4 py-3 text-left text-[10px] font-bold text-gray-400 uppercase tracking-widest">Performans</th>
                      <th className="px-4 py-3 text-right text-[10px] font-bold text-gray-400 uppercase tracking-widest">İşlemler</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-50">
                    {couriers.map((courier) => (
                      <tr key={courier.user_id} className="hover:bg-gray-50/50 transition-colors">
                        <td className="px-4 py-3">
                          <div className="font-bold text-gray-900 text-xs">{courier.name}</div>
                          <div className="text-[10px] text-gray-400">{courier.email}</div>
                        </td>
                        <td className="px-4 py-3">
                          <input
                            type="number"
                            value={courier.commission_rate}
                            onChange={(e) => {
                              const newCouriers = [...couriers];
                              const idx = newCouriers.findIndex(c => c.user_id === courier.user_id);
                              newCouriers[idx].commission_rate = parseFloat(e.target.value);
                              setCouriers(newCouriers);
                            }}
                            className="w-16 rounded-lg border-gray-100 bg-gray-50 py-1 px-2 text-xs outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
                          />
                        </td>
                        <td className="px-4 py-3">
                          <select
                            value={courier.application_status}
                            onChange={(e) => {
                              const newCouriers = [...couriers];
                              const idx = newCouriers.findIndex(c => c.user_id === courier.user_id);
                              newCouriers[idx].application_status = e.target.value as any;
                              setCouriers(newCouriers);
                            }}
                            className="rounded-lg border-gray-100 bg-gray-50 py-1 px-2 text-[10px] font-bold outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
                          >
                            <option value="pending">Bekliyor</option>
                            <option value="approved">Onaylı</option>
                            <option value="rejected">Reddedildi</option>
                          </select>
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-1">
                            <Star className="w-3 h-3 text-yellow-400 fill-yellow-400" />
                            <span className="text-xs font-bold text-gray-700">{courier.performance_score || '0.0'}</span>
                          </div>
                        </td>
                        <td className="px-4 py-3 text-right whitespace-nowrap">
                          <div className="flex justify-end gap-1.5">
                            <button 
                              onClick={() => handleSaveCourier(courier)} 
                              className="p-1.5 text-primary hover:bg-primary/10 rounded-lg transition-colors"
                              title="Kaydet"
                            >
                              <Save className="w-4 h-4" />
                            </button>
                            <button 
                              onClick={async () => {
                                if (!confirm('Bu kuryeyi silmek istediğinize emin misiniz?')) return;
                                try {
                                  const res = await fetch(`/api/admin/couriers/delete/${courier.user_id}`, {
                                    method: 'POST',
                                    headers: { 'Authorization': `Bearer ${localStorage.getItem('token')}` }
                                  });
                                  if (res.ok) {
                                    toast.success('Kurye silindi');
                                    fetchCouriers();
                                  }
                                } catch (e) {
                                  toast.error('Silme başarısız');
                                }
                              }}
                              className="p-1.5 text-red-500 hover:bg-red-50 rounded-lg transition-colors"
                              title="Sil"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
          {isCourierModalOpen && (
            <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-[100] p-4">
              <motion.div 
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                className="bg-white p-6 rounded-3xl shadow-2xl w-full max-w-md border border-gray-100"
              >
                <div className="flex items-center gap-3 mb-6">
                  <div className="bg-emerald-50 p-2 rounded-xl text-emerald-500">
                    <Truck size={24} />
                  </div>
                  <h2 className="text-xl font-bold text-gray-900">Yeni Kurye Ekle</h2>
                </div>
                
                <div className="space-y-4">
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-bold uppercase tracking-wider text-gray-400 ml-1">Kurye Adı</label>
                    <input
                      type="text"
                      placeholder="Örn: Ahmet Yılmaz"
                      value={newCourier.name}
                      onChange={(e) => setNewCourier({ ...newCourier, name: e.target.value })}
                      className="w-full rounded-xl border-gray-100 bg-gray-50 p-3 text-sm outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-bold uppercase tracking-wider text-gray-400 ml-1">E-posta Adresi</label>
                    <input
                      type="email"
                      placeholder="kurye@yemekbox.com"
                      value={newCourier.email}
                      onChange={(e) => setNewCourier({ ...newCourier, email: e.target.value })}
                      className="w-full rounded-xl border-gray-100 bg-gray-50 p-3 text-sm outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <label className="text-[10px] font-bold uppercase tracking-wider text-gray-400 ml-1">Komisyon (%)</label>
                      <input
                        type="number"
                        value={newCourier.commission_rate}
                        onChange={(e) => setNewCourier({ ...newCourier, commission_rate: parseFloat(e.target.value) })}
                        className="w-full rounded-xl border-gray-100 bg-gray-50 p-3 text-sm outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <label className="text-[10px] font-bold uppercase tracking-wider text-gray-400 ml-1">Araç Tipi</label>
                      <input
                        type="text"
                        placeholder="Motosiklet"
                        value={newCourier.vehicle_type}
                        onChange={(e) => setNewCourier({ ...newCourier, vehicle_type: e.target.value })}
                        className="w-full rounded-xl border-gray-100 bg-gray-50 p-3 text-sm outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
                      />
                    </div>
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-bold uppercase tracking-wider text-gray-400 ml-1">Çalışma Bölgesi</label>
                    <input
                      type="text"
                      placeholder="Beşiktaş, İstanbul"
                      value={newCourier.assigned_region}
                      onChange={(e) => setNewCourier({ ...newCourier, assigned_region: e.target.value })}
                      className="w-full rounded-xl border-gray-100 bg-gray-50 p-3 text-sm outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
                    />
                  </div>
                  
                  <div className="flex gap-3 mt-8">
                    <button
                      onClick={() => setIsCourierModalOpen(false)}
                      className="flex-1 rounded-xl bg-gray-100 py-3.5 font-bold text-gray-600 hover:bg-gray-200 transition-colors"
                    >
                      İptal
                    </button>
                    <button
                      onClick={async () => {
                        await handleSaveCourier({ ...newCourier, status: 'idle', application_status: 'approved', performance_score: 0, penalties: 0, rewards: 0 });
                        setIsCourierModalOpen(false);
                        setNewCourier({ name: '', email: '', commission_rate: 10, vehicle_type: '', assigned_region: '' });
                      }}
                      className="flex-1 rounded-xl bg-primary py-3.5 font-bold text-white shadow-lg shadow-primary/20 hover:bg-primary/90 transition-all"
                    >
                      Kaydet
                    </button>
                  </div>
                </div>
              </motion.div>
            </div>
          )}
          {isRestaurantModalOpen && (
            <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-[100] p-4">
              <motion.div 
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                className="bg-white p-6 rounded-3xl shadow-2xl w-full max-w-4xl border border-gray-100 overflow-y-auto max-h-[90vh]"
              >
                <div className="flex items-center justify-between mb-6">
                  <div className="flex items-center gap-3">
                    <div className={`${newRestaurant.business_type === 'market' ? 'bg-blue-50 text-blue-600' : 'bg-orange-50 text-orange-500'} p-2 rounded-xl`}>
                      {newRestaurant.business_type === 'market' ? <Store size={24} /> : <Utensils size={24} />}
                    </div>
                    <h2 className="text-xl font-bold text-gray-900">{newRestaurant.id ? 'İşletmeyi Düzenle' : `Yeni ${newRestaurant.business_type === 'market' ? 'Market' : 'Restoran'} Ekle`}</h2>
                  </div>
                  <button onClick={() => {
                    setIsRestaurantModalOpen(false);
                    setNewRestaurant({ name: '', owner_id: '', commission_rate: 10, region: 'Merkez', business_type: 'restaurant' });
                  }} className="p-2 hover:bg-gray-100 rounded-xl transition-colors">
                    <X size={20} className="text-gray-400" />
                  </button>
                </div>
                
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                  <div className="space-y-4">
                    <div className="space-y-1.5">
                      <label className="text-[10px] font-bold uppercase tracking-wider text-gray-400 ml-1">{newRestaurant.business_type === 'market' ? 'Market' : 'Restoran'} Adı</label>
                      <input
                        type="text"
                        placeholder={`Örn: ${newRestaurant.business_type === 'market' ? 'Merkez Market' : 'Gurme Burger'}`}
                        value={newRestaurant.name}
                        onChange={(e) => setNewRestaurant({ ...newRestaurant, name: e.target.value })}
                        className="w-full rounded-xl border-gray-100 bg-gray-50 p-3 text-sm outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <label className="text-[10px] font-bold uppercase tracking-wider text-gray-400 ml-1">Sahip ID (Kullanıcı ID)</label>
                      <input
                        type="text"
                        placeholder="Kullanıcı ID giriniz"
                        value={newRestaurant.owner_id}
                        onChange={(e) => setNewRestaurant({ ...newRestaurant, owner_id: e.target.value })}
                        className="w-full rounded-xl border-gray-100 bg-gray-50 p-3 text-sm outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-1.5">
                        <label className="text-[10px] font-bold uppercase tracking-wider text-gray-400 ml-1">Komisyon (%)</label>
                        <input
                          type="number"
                          value={newRestaurant.commission_rate}
                          onChange={(e) => setNewRestaurant({ ...newRestaurant, commission_rate: parseFloat(e.target.value) })}
                          className="w-full rounded-xl border-gray-100 bg-gray-50 p-3 text-sm outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
                        />
                      </div>
                      <div className="space-y-1.5">
                        <label className="text-[10px] font-bold uppercase tracking-wider text-gray-400 ml-1">Bölge</label>
                        <input
                          type="text"
                          placeholder="Merkez"
                          value={newRestaurant.region}
                          onChange={(e) => setNewRestaurant({ ...newRestaurant, region: e.target.value })}
                          className="w-full rounded-xl border-gray-100 bg-gray-50 p-3 text-sm outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
                        />
                      </div>
                    </div>
                    <div className="space-y-1.5">
                      <label className="text-[10px] font-bold uppercase tracking-wider text-gray-400 ml-1">Adres</label>
                      <textarea
                        placeholder="Adres haritadan seçildiğinde otomatik dolar..."
                        value={newRestaurant.address || ''}
                        onChange={(e) => setNewRestaurant({ ...newRestaurant, address: e.target.value })}
                        className="w-full rounded-xl border-gray-100 bg-gray-50 p-3 text-sm outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary h-20"
                      />
                    </div>
                  </div>

                  <div className="space-y-4">
                    <label className="text-[10px] font-bold uppercase tracking-wider text-gray-400 ml-1 block">Konum Seçin (Haritaya Tıklayın)</label>
                    <div className="h-[300px] rounded-2xl overflow-hidden border border-gray-100 relative cursor-crosshair">
                      <MapContainer
                        center={adminMapCenter}
                        zoom={13}
                        style={{ width: '100%', height: '100%' }}
                      >
                        <ChangeView center={adminMapCenter} />
                        <MapEventsHandler onLocationSelect={handleAdminReverseGeocode} />
                        <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
                        {newRestaurant.latitude && newRestaurant.longitude && (
                          <Marker position={[newRestaurant.latitude, newRestaurant.longitude]} />
                        )}
                      </MapContainer>
                    </div>
                    <div className="flex gap-3 mt-4">
                      <button
                        onClick={() => {
                          setIsRestaurantModalOpen(false);
                          setNewRestaurant({ name: '', owner_id: '', commission_rate: 10, region: 'Merkez', business_type: 'restaurant' });
                        }}
                        className="flex-1 rounded-xl bg-gray-100 py-3.5 font-bold text-gray-600 hover:bg-gray-200 transition-colors"
                      >
                        İptal
                      </button>
                      <button
                        onClick={async () => {
                          await handleSaveRestaurant({ ...newRestaurant, is_active: newRestaurant.id ? newRestaurant.is_active : true, status: newRestaurant.id ? newRestaurant.status : 'pending', operating_hours: newRestaurant.id ? newRestaurant.operating_hours : '09:00-22:00', menu_status: newRestaurant.id ? newRestaurant.menu_status : 'pending' });
                          setIsRestaurantModalOpen(false);
                          setNewRestaurant({ name: '', owner_id: '', commission_rate: 10, region: 'Merkez', business_type: 'restaurant' });
                        }}
                        className={`flex-1 rounded-xl py-3.5 font-bold text-white shadow-lg transition-all ${
                          newRestaurant.business_type === 'market' 
                            ? 'bg-blue-600 shadow-blue-200 hover:bg-blue-700' 
                            : 'bg-primary shadow-primary/20 hover:bg-primary/90'
                        }`}
                      >
                        {newRestaurant.id ? 'Güncelle' : 'Kaydet'}
                      </button>
                    </div>
                  </div>
                </div>
              </motion.div>
            </div>
          )}
          {isRestaurantDeleteModalOpen && (
            <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-[110] p-4">
              <motion.div 
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                className="bg-white p-6 rounded-3xl shadow-2xl w-full max-w-sm border border-gray-100"
              >
                <div className="flex items-center gap-3 mb-6">
                  <div className="bg-red-50 p-2 rounded-xl text-red-500">
                    <AlertCircle size={24} />
                  </div>
                  <h2 className="text-xl font-bold text-gray-900">Restoranı Sil</h2>
                </div>
                
                <p className="text-sm text-gray-600 mb-8">
                  Bu restoranı silmek istediğinize emin misiniz? Bu işlem geri alınamaz.
                </p>
                
                <div className="flex gap-3">
                  <button
                    onClick={() => {
                      setIsRestaurantDeleteModalOpen(false);
                      setRestaurantToDelete(null);
                    }}
                    className="flex-1 rounded-xl bg-gray-100 py-3.5 font-bold text-gray-600 hover:bg-gray-200 transition-colors"
                  >
                    İptal
                  </button>
                  <button
                    onClick={confirmDeleteRestaurant}
                    className="flex-1 rounded-xl bg-red-500 py-3.5 font-bold text-white shadow-lg shadow-red-500/20 hover:bg-red-600 transition-all"
                  >
                    Sil
                  </button>
                </div>
              </motion.div>
            </div>
          )}
        </div>
      </main>
    </div>

        {/* Ban Modal */}
        <AnimatePresence>
          {isBanModalOpen && (
            <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
              <motion.div 
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.95 }}
                className="bg-white rounded-3xl shadow-xl w-full max-w-md overflow-hidden"
              >
                <div className="p-6 border-b border-gray-100 flex justify-between items-center bg-red-50">
                  <h3 className="text-lg font-bold text-red-900 flex items-center gap-2">
                    <ShieldCheck className="w-5 h-5" />
                    Kullanıcıyı Banla
                  </h3>
                  <button onClick={() => setIsBanModalOpen(false)} className="text-red-400 hover:text-red-600">
                    <X size={24} />
                  </button>
                </div>
                <div className="p-6 space-y-4">
                  <div className="p-3 bg-gray-50 rounded-2xl">
                    <div className="text-xs font-bold text-gray-400 uppercase mb-1">Kullanıcı</div>
                    <div className="text-sm font-bold text-gray-900">{selectedUserForBan?.name}</div>
                    <div className="text-xs text-gray-500">{selectedUserForBan?.email}</div>
                  </div>
                  <div className="space-y-2">
                    <label className="text-xs font-bold text-gray-400 uppercase">Ban Sebebi</label>
                    <select 
                      value={banForm.reason}
                      onChange={(e) => setBanForm({ ...banForm, reason: e.target.value })}
                      className="w-full rounded-xl border-gray-100 bg-gray-50 py-2.5 px-4 text-sm outline-none focus:ring-2 focus:ring-red-500/20 focus:border-red-500"
                    >
                      <option value="">Sebep Seçin</option>
                      <option value="Sahte Sipariş">Sahte Sipariş</option>
                      <option value="Kötüye Kullanım">Kötüye Kullanım</option>
                      <option value="Ödeme Sorunu">Ödeme Sorunu</option>
                      <option value="Diğer">Diğer</option>
                    </select>
                    {banForm.reason === 'Diğer' && (
                      <input 
                        type="text"
                        placeholder="Sebep yazın..."
                        className="w-full mt-2 rounded-xl border-gray-100 bg-gray-50 py-2.5 px-4 text-sm outline-none focus:ring-2 focus:ring-red-500/20 focus:border-red-500"
                        onChange={(e) => setBanForm({ ...banForm, reason: e.target.value })}
                      />
                    )}
                  </div>
                  <div className="space-y-2">
                    <label className="text-xs font-bold text-gray-400 uppercase">Süre (Gün)</label>
                    <select 
                      value={banForm.durationDays}
                      onChange={(e) => setBanForm({ ...banForm, durationDays: parseInt(e.target.value) })}
                      className="w-full rounded-xl border-gray-100 bg-gray-50 py-2.5 px-4 text-sm outline-none focus:ring-2 focus:ring-red-500/20 focus:border-red-500"
                    >
                      <option value="0">Süresiz</option>
                      <option value="1">1 Gün</option>
                      <option value="3">3 Gün</option>
                      <option value="7">7 Gün</option>
                      <option value="30">30 Gün</option>
                    </select>
                  </div>
                </div>
                <div className="p-6 bg-gray-50 flex gap-3">
                  <button 
                    onClick={() => setIsBanModalOpen(false)}
                    className="flex-1 py-3 rounded-2xl text-sm font-bold text-gray-600 bg-white border border-gray-200 hover:bg-gray-100 transition-all"
                  >
                    Vazgeç
                  </button>
                  <button 
                    onClick={handleBanUser}
                    className="flex-1 py-3 rounded-2xl text-sm font-bold text-white bg-red-600 hover:bg-red-700 transition-all shadow-lg shadow-red-600/20"
                  >
                    Banla
                  </button>
                </div>
              </motion.div>
            </div>
          )}
        </AnimatePresence>

        {/* Blacklist Modal */}
        <AnimatePresence>
          {isBlacklistModalOpen && (
            <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
              <motion.div 
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.95 }}
                className="bg-white rounded-3xl shadow-xl w-full max-w-md overflow-hidden"
              >
                <div className="p-6 border-b border-gray-100 flex justify-between items-center bg-gray-50">
                  <h3 className="text-lg font-bold text-gray-900 flex items-center gap-2">
                    <ShieldCheck className="w-5 h-5 text-red-500" />
                    Kara Listeye Ekle
                  </h3>
                  <button onClick={() => setIsBlacklistModalOpen(false)} className="text-gray-400 hover:text-gray-600">
                    <X size={24} />
                  </button>
                </div>
                <div className="p-6 space-y-4">
                  <div className="space-y-2">
                    <label className="text-xs font-bold text-gray-400 uppercase">Tip</label>
                    <div className="flex gap-2">
                      {['email', 'phone', 'ip'].map((type) => (
                        <button
                          key={type}
                          onClick={() => setBlacklistForm({ ...blacklistForm, type })}
                          className={`flex-1 py-2 rounded-xl text-xs font-bold border transition-all ${
                            blacklistForm.type === type ? 'bg-primary text-white border-primary' : 'bg-white text-gray-600 border-gray-200 hover:bg-gray-50'
                          }`}
                        >
                          {type === 'email' ? 'Email' : type === 'phone' ? 'Telefon' : 'IP'}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="space-y-2">
                    <label className="text-xs font-bold text-gray-400 uppercase">Değer</label>
                    <input 
                      type="text"
                      value={blacklistForm.value}
                      onChange={(e) => setBlacklistForm({ ...blacklistForm, value: e.target.value })}
                      placeholder={blacklistForm.type === 'email' ? 'example@mail.com' : blacklistForm.type === 'phone' ? '5XXXXXXXXX' : '192.168.1.1'}
                      className="w-full rounded-xl border-gray-100 bg-gray-50 py-2.5 px-4 text-sm outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-xs font-bold text-gray-400 uppercase">Sebep</label>
                    <input 
                      type="text"
                      value={blacklistForm.reason}
                      onChange={(e) => setBlacklistForm({ ...blacklistForm, reason: e.target.value })}
                      placeholder="Neden engelleniyor?"
                      className="w-full rounded-xl border-gray-100 bg-gray-50 py-2.5 px-4 text-sm outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
                    />
                  </div>
                </div>
                <div className="p-6 bg-gray-50 flex gap-3">
                  <button 
                    onClick={() => setIsBlacklistModalOpen(false)}
                    className="flex-1 py-3 rounded-2xl text-sm font-bold text-gray-600 bg-white border border-gray-200 hover:bg-gray-100 transition-all"
                  >
                    Vazgeç
                  </button>
                  <button 
                    onClick={handleAddToBlacklist}
                    className="flex-1 py-3 rounded-2xl text-sm font-bold text-white bg-primary hover:bg-primary/90 transition-all shadow-lg shadow-primary/20"
                  >
                    Engelle
                  </button>
                </div>
              </motion.div>
            </div>
          )}
        </AnimatePresence>
      </div>
    );
  }
