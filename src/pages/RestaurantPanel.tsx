import React, { useState, useEffect, useRef } from 'react';
import { io } from 'socket.io-client';
import { Store, Utensils, ClipboardList, Truck, Save, Plus, Upload, Star, MapPin, Search, Layers, Trash2, Settings, Package, CheckCircle2, X, Clock } from 'lucide-react';
import { toast } from 'sonner';
import { motion, AnimatePresence } from 'motion/react';
import { MapContainer, TileLayer, Marker, Polygon, Circle, useMap, FeatureGroup, useMapEvents } from 'react-leaflet';
import { EditControl } from 'react-leaflet-draw';
import L from 'leaflet';

// Fix Leaflet marker icon issue
import icon from 'leaflet/dist/images/marker-icon.png';
import iconShadow from 'leaflet/dist/images/marker-shadow.png';

let DefaultIcon = L.icon({
    iconUrl: icon,
    shadowUrl: iconShadow,
    iconSize: [25, 41],
    iconAnchor: [12, 41]
});

L.Marker.prototype.options.icon = DefaultIcon;

interface Restaurant {
  id: string;
  name: string;
  description: string;
  image_url: string;
  cuisine_type: string;
  min_order_amount: number;
  commission_rate: number;
  is_active: boolean;
  is_busy: boolean;
  address?: string;
  latitude?: number;
  longitude?: number;
  service_zones?: string;
  business_type?: 'restaurant' | 'market';
}

interface ServiceZone {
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

const libraries: ("drawing" | "geometry" | "places" | "visualization")[] = ["drawing", "geometry", "places"];

interface MenuItemOption {
  id: string;
  name: string;
  price: number;
}

interface MenuItemOptionGroup {
  id: string;
  name: string;
  min_selection: number;
  max_selection: number;
  options: MenuItemOption[];
}

interface MenuItem {
  id: string;
  name: string;
  description: string;
  price: number;
  image_url: string;
  is_available: boolean;
  is_campaign: boolean;
  campaign_price: number;
  option_groups?: MenuItemOptionGroup[];
}

interface Order {
  id: string;
  customer_name: string;
  status: string;
  total_amount: number;
  created_at: string;
  courier_id: string;
}

interface Courier {
  user_id: string;
  name: string;
  status: 'idle' | 'on_way' | 'passive';
}

export default function RestaurantPanel() {
  const [activeTab, setActiveTab] = useState<'info' | 'menu' | 'orders' | 'analytics' | 'finance' | 'couriers' | 'service-area' | 'packages'>('info');
  const [restaurant, setRestaurant] = useState<Restaurant | null>(null);
  const [menu, setMenu] = useState<MenuItem[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [couriers, setCouriers] = useState<Courier[]>([]);
  const [analytics, setAnalytics] = useState<any>(null);
  const [finance, setFinance] = useState<any>(null);
  const [packages, setPackages] = useState<any[]>([]);
  const [isOptionsModalOpen, setIsOptionsModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<MenuItem | null>(null);
  const [uploading, setUploading] = useState(false);

  const handleOpenOptionsModal = (item: MenuItem) => {
    setEditingItem({ ...item, option_groups: item.option_groups || [] });
    setIsOptionsModalOpen(true);
  };

  const handleSaveOptions = async () => {
    if (!editingItem) return;
    try {
      const res = await fetch(`/api/restaurant/menu-items/${editingItem.id}/options`, {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        },
        body: JSON.stringify(editingItem)
      });
      if (res.ok) {
        toast.success('Ürün seçenekleri kaydedildi');
        fetchMenu();
        setIsOptionsModalOpen(false);
      }
    } catch (e) {
      toast.error('Kayıt başarısız');
    }
  };
  const [serviceZones, setServiceZones] = useState<ServiceZone[]>([]);
  const [mapCenter, setMapCenter] = useState<[number, number]>([41.0082, 28.9784]);
  const [searchAddress, setSearchAddress] = useState('');
  const socketRef = useRef<any>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const isMarket = restaurant?.business_type === 'market';

  // Helper component to update map view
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

  // Separate component for EditControl to ensure it's inside MapContainer context
  function MapDrawControl({ onCreated }: { onCreated: (e: any) => void }) {
    return (
      <FeatureGroup>
        <EditControl
          position="topright"
          onCreated={onCreated}
          draw={{
            rectangle: false,
            circle: true,
            polyline: false,
            circlemarker: false,
            marker: false,
          }}
        />
      </FeatureGroup>
    );
  }

  useEffect(() => {
    if (restaurant?.service_zones) {
      try {
        setServiceZones(JSON.parse(restaurant.service_zones));
      } catch (e) {
        console.error("Error parsing service zones", e);
      }
    }
    if (restaurant?.latitude && restaurant?.longitude) {
      setMapCenter([restaurant.latitude, restaurant.longitude]);
    }
  }, [restaurant]);

  useEffect(() => {
    fetchRestaurant();
    fetchMenu();
    fetchOrders();
    fetchCouriers();
    fetchAnalytics();
    fetchFinance();
    fetchPackages();

    // Initialize socket
    const token = localStorage.getItem('token');
    if (token) {
      socketRef.current = io(window.location.origin, { auth: { token } });
      socketRef.current.on('connect', () => {
        const userId = JSON.parse(atob(token.split('.')[1])).userId;
        socketRef.current.emit('join_restaurant', userId);
      });
      socketRef.current.on('new_order', (data: any) => {
        toast.info('Yeni Sipariş Geldi!', {
          description: `Tutar: ₺${data.totalAmount}`,
          duration: 10000,
        });
        playAlertSound();
        fetchOrders();
      });
    }

    // Initialize audio
    audioRef.current = new Audio('https://assets.mixkit.co/active_storage/sfx/2869/2869-preview.mp3');

    return () => {
      if (socketRef.current) socketRef.current.disconnect();
    };
  }, []);

  const playAlertSound = () => {
    if (audioRef.current) {
      audioRef.current.play().catch(e => console.log('Audio play failed', e));
    }
  };

  const toggleBusyMode = async () => {
    if (!restaurant) return;
    const newBusyState = !restaurant.is_busy;
    try {
      const res = await fetch('/api/restaurant/update', {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        },
        body: JSON.stringify({ ...restaurant, is_busy: newBusyState })
      });
      if (res.ok) {
        setRestaurant({ ...restaurant, is_busy: newBusyState });
        toast.success(newBusyState ? 'Yoğunluk modu aktif edildi (+20 dk)' : 'Yoğunluk modu kapatıldı');
      }
    } catch (e) {
      toast.error('Güncelleme başarısız');
    }
  };

  const fetchRestaurant = async () => {
    try {
      const res = await fetch('/api/restaurant/my-restaurant', {
        headers: { 'Authorization': `Bearer ${localStorage.getItem('token')}` }
      });
      if (res.ok) setRestaurant(await res.json());
    } catch (e) { console.error(e); }
  };

  const fetchMenu = async () => {
    try {
      const res = await fetch('/api/restaurant/menu', {
        headers: { 'Authorization': `Bearer ${localStorage.getItem('token')}` }
      });
      if (res.ok) setMenu(await res.json());
    } catch (e) { console.error(e); }
  };

  const fetchOrders = async () => {
    try {
      const res = await fetch('/api/restaurant/orders', {
        headers: { 'Authorization': `Bearer ${localStorage.getItem('token')}` }
      });
      if (res.ok) setOrders(await res.json());
    } catch (e) { console.error(e); }
  };

  const fetchCouriers = async () => {
    try {
      const res = await fetch('/api/restaurant/couriers', {
        headers: { 'Authorization': `Bearer ${localStorage.getItem('token')}` }
      });
      if (res.ok) setCouriers(await res.json());
    } catch (e) { console.error(e); }
  };

  const fetchAnalytics = async () => {
    try {
      const res = await fetch('/api/restaurant/analytics', {
        headers: { 'Authorization': `Bearer ${localStorage.getItem('token')}` }
      });
      if (res.ok) setAnalytics(await res.json());
    } catch (e) { console.error(e); }
  };

  const fetchFinance = async () => {
    try {
      const res = await fetch('/api/restaurant/finance', {
        headers: { 'Authorization': `Bearer ${localStorage.getItem('token')}` }
      });
      if (res.ok) setFinance(await res.json());
    } catch (e) { console.error(e); }
  };

  const fetchPackages = async () => {
    try {
      const res = await fetch('/api/restaurant/packages', {
        headers: { 'Authorization': `Bearer ${localStorage.getItem('token')}` }
      });
      if (res.ok) setPackages(await res.json());
    } catch (e) { console.error(e); }
  };

  const handleBuyPackage = async (packageId: string) => {
    try {
      const res = await fetch('/api/restaurant/packages/buy', {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        },
        body: JSON.stringify({ packageId })
      });
      if (res.ok) {
        toast.success('Paket satın alındı');
        fetchRestaurant();
      }
    } catch (e) { toast.error('Satın alma başarısız'); }
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>, type: 'restaurant' | 'menu', callback: (url: string) => void) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploading(true);
    const formData = new FormData();
    formData.append('file', file);
    formData.append('type', type);

    try {
      const res = await fetch('/api/upload', {
        method: 'POST',
        body: formData
      });
      if (res.ok) {
        const data = await res.json();
        callback(data.url);
        toast.success('Resim yüklendi');
      }
    } catch (e) {
      toast.error('Yükleme başarısız');
    } finally {
      setUploading(false);
    }
  };

  const handleUpdateRestaurant = async () => {
    if (!restaurant) return;
    try {
      const res = await fetch('/api/restaurant/update', {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        },
        body: JSON.stringify({
          ...restaurant,
          service_zones: JSON.stringify(serviceZones)
        })
      });
      if (res.ok) toast.success('Restoran güncellendi');
    } catch (e) { toast.error('Güncelleme başarısız'); }
  };

  const handleGeocode = async () => {
    if (!searchAddress) return;
    try {
      const response = await fetch(`https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(searchAddress)}`);
      const data = await response.json();
      if (data && data.length > 0) {
        const { lat, lon, display_name } = data[0];
        const newLat = parseFloat(lat);
        const newLng = parseFloat(lon);
        setMapCenter([newLat, newLng]);
        setRestaurant(prev => prev ? { ...prev, latitude: newLat, longitude: newLng, address: display_name } : null);
        toast.success("Konum bulundu");
      } else {
        toast.error("Adres bulunamadı");
      }
    } catch (e) {
      toast.error("Konum aranırken hata oluştu");
    }
  };

  const handleReverseGeocode = async (lat: number, lng: number) => {
    if (!restaurant) return;
    try {
      const res = await fetch(`https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}`);
      const data = await res.json();
      const address = data.display_name || "Seçilen Konum";
      setRestaurant(prev => prev ? { ...prev, latitude: lat, longitude: lng, address } : null);
      setSearchAddress(address);
      setMapCenter([lat, lng]);
      toast.success("Konum seçildi");
    } catch (e) {
      setRestaurant(prev => prev ? { ...prev, latitude: lat, longitude: lng } : null);
      setMapCenter([lat, lng]);
    }
  };

  const onCreated = (e: any) => {
    const { layerType, layer } = e;
    
    if (layerType === 'polygon') {
      const latlngs = layer.getLatLngs()[0];
      const path = latlngs.map((p: any) => ({ lat: p.lat, lng: p.lng }));
      
      const newZone: ServiceZone = {
        id: Math.random().toString(36).substr(2, 9),
        name: `Poligon Bölge ${serviceZones.length + 1}`,
        type: 'polygon',
        path,
        delivery_fee: 0,
        min_order_amount: 0,
        delivery_time_minutes: 45 // Default middle value
      };
      setServiceZones([...serviceZones, newZone]);
    } else if (layerType === 'circle') {
      const center = layer.getLatLng();
      const radius = layer.getRadius();
      
      const newZone: ServiceZone = {
        id: Math.random().toString(36).substr(2, 9),
        name: `${(radius / 1000).toFixed(1)} km Daire`,
        type: 'circle',
        center: { lat: center.lat, lng: center.lng },
        radius,
        delivery_fee: 0,
        min_order_amount: 0,
        delivery_time_minutes: radius > 3000 ? 60 : 30
      };
      setServiceZones([...serviceZones, newZone]);
    }
    layer.remove(); // Remove the drawn layer, we'll render it from state
  };

  const addPresetCircle = (radiusKm: number) => {
    if (!restaurant?.latitude || !restaurant?.longitude) {
      toast.error("Önce restoran konumunu belirlemelisiniz");
      return;
    }
    const newZone: ServiceZone = {
      id: Math.random().toString(36).substr(2, 9),
      name: `${radiusKm} km Sabit Bölge`,
      type: 'circle',
      center: { lat: restaurant.latitude, lng: restaurant.longitude },
      radius: radiusKm * 1000,
      delivery_fee: 0,
      min_order_amount: 0,
      delivery_time_minutes: radiusKm > 3 ? 60 : 30
    };
    setServiceZones([...serviceZones, newZone]);
    toast.success(`${radiusKm} km bölge eklendi`);
  };

  const removeZone = (id: string) => {
    setServiceZones(serviceZones.filter(z => z.id !== id));
  };

  const updateZonePrice = (id: string, price: number) => {
    setServiceZones(serviceZones.map(z => z.id === id ? { ...z, price } : z));
  };

  const handleSaveMenuItem = async (item: Partial<MenuItem>) => {
    try {
      const res = await fetch('/api/restaurant/menu', {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        },
        body: JSON.stringify(item)
      });
      if (res.ok) {
        toast.success('Menü öğesi kaydedildi');
        fetchMenu();
      }
    } catch (e) { toast.error('Kayıt başarısız'); }
  };

  const handleUpdateOrderStatus = async (orderId: string, status: string) => {
    try {
      const res = await fetch(`/api/restaurant/orders/${orderId}/status`, {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        },
        body: JSON.stringify({ status })
      });
      if (res.ok) {
        toast.success('Sipariş güncellendi');
        fetchOrders();
      }
    } catch (e) { toast.error('Güncelleme başarısız'); }
  };

  if (!restaurant) return <div className="pt-20 text-center">Yükleniyor...</div>;

  return (
    <div className="min-h-screen bg-gray-50 pt-20 pb-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-7xl mx-auto">
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-8">
          <div className="flex items-center gap-4">
            <div className="bg-primary p-3 rounded-2xl text-white shadow-lg shadow-primary/20">
              {isMarket ? <Store size={32} /> : <Utensils size={32} />}
            </div>
            <div>
              <h1 className="text-3xl font-bold text-gray-900">{isMarket ? 'Market Paneli' : 'Restoran Paneli'}</h1>
              <p className="text-gray-500">{restaurant.name}</p>
            </div>
          </div>
          <div className="flex items-center gap-4">
            <button
              onClick={toggleBusyMode}
              className={`flex items-center gap-2 px-4 py-2 rounded-xl font-bold transition-all ${
                restaurant?.is_busy 
                  ? 'bg-red-500 text-white shadow-lg shadow-red-200' 
                  : 'bg-white text-gray-600 hover:bg-gray-100 border border-gray-100 shadow-sm'
              }`}
            >
              <Clock className={`w-4 h-4 ${restaurant?.is_busy ? 'animate-pulse' : ''}`} />
              {restaurant?.is_busy ? 'Çok Yoğun (+20 dk)' : 'Yoğunluk Modu'}
            </button>
            <div className="bg-accent/10 text-accent px-4 py-2 rounded-xl font-bold text-sm">
              Komisyon Oranı: %{restaurant.commission_rate}
            </div>
          </div>
        </div>
        
        <div className="flex flex-wrap gap-4 mb-8">
          <button
            onClick={() => setActiveTab('info')}
            className={`flex items-center px-6 py-3 rounded-xl font-bold transition-all ${
              activeTab === 'info' ? 'bg-primary text-white shadow-lg shadow-primary/20' : 'bg-white text-gray-600 hover:bg-gray-100'
            }`}
          >
            <Store className="w-5 h-5 mr-2" />
            {isMarket ? 'Market Bilgileri' : 'Restoran Bilgileri'}
          </button>
          <button
            onClick={() => setActiveTab('service-area')}
            className={`flex items-center px-6 py-3 rounded-xl font-bold transition-all ${
              activeTab === 'service-area' ? 'bg-primary text-white shadow-lg shadow-primary/20' : 'bg-white text-gray-600 hover:bg-gray-100'
            }`}
          >
            <Layers className="w-5 h-5 mr-2" />
            Hizmet Bölgesi
          </button>
          <button
            onClick={() => setActiveTab('menu')}
            className={`flex items-center px-6 py-3 rounded-xl font-bold transition-all ${
              activeTab === 'menu' ? 'bg-primary text-white shadow-lg shadow-primary/20' : 'bg-white text-gray-600 hover:bg-gray-100'
            }`}
          >
            <Utensils className="w-5 h-5 mr-2" />
            {isMarket ? 'Ürün Yönetimi' : 'Menü Yönetimi'}
          </button>
          <button
            onClick={() => setActiveTab('orders')}
            className={`flex items-center px-6 py-3 rounded-xl font-bold transition-all ${
              activeTab === 'orders' ? 'bg-primary text-white shadow-lg shadow-primary/20' : 'bg-white text-gray-600 hover:bg-gray-100'
            }`}
          >
            <ClipboardList className="w-5 h-5 mr-2" />
            Siparişler
          </button>
          <button
            onClick={() => setActiveTab('analytics')}
            className={`flex items-center px-6 py-3 rounded-xl font-bold transition-all ${
              activeTab === 'analytics' ? 'bg-primary text-white shadow-lg shadow-primary/20' : 'bg-white text-gray-600 hover:bg-gray-100'
            }`}
          >
            <Star className="w-5 h-5 mr-2" />
            Analitik
          </button>
          <button
            onClick={() => setActiveTab('finance')}
            className={`flex items-center px-6 py-3 rounded-xl font-bold transition-all ${
              activeTab === 'finance' ? 'bg-primary text-white shadow-lg shadow-primary/20' : 'bg-white text-gray-600 hover:bg-gray-100'
            }`}
          >
            <Plus className="w-5 h-5 mr-2" />
            Finans
          </button>
          <button
            onClick={() => setActiveTab('packages')}
            className={`flex items-center px-6 py-3 rounded-xl font-bold transition-all ${
              activeTab === 'packages' ? 'bg-primary text-white shadow-lg shadow-primary/20' : 'bg-white text-gray-600 hover:bg-gray-100'
            }`}
          >
            <Package className="w-5 h-5 mr-2" />
            Üyelik Paketleri
          </button>
        </div>

        <div className="bg-white rounded-2xl shadow-sm p-6 md:p-8">
          {activeTab === 'info' && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
              <div className="space-y-6">
                <div className="flex justify-between items-center mb-4">
                  <h2 className="text-xl font-bold text-gray-900">Genel Bilgiler</h2>
                  <button 
                    onClick={handleUpdateRestaurant}
                    className="bg-primary text-white px-6 py-2 rounded-xl font-bold shadow-lg shadow-primary/20 hover:bg-primary/90 transition-all flex items-center"
                  >
                    <Save className="w-4 h-4 mr-2" />
                    Kaydet
                  </button>
                </div>
                
                <div className="space-y-4">
                  <div>
                    <label className="text-xs font-bold uppercase tracking-wider text-gray-400 mb-2 block">{isMarket ? 'Market Adı' : 'Restoran Adı'}</label>
                    <input
                      type="text"
                      value={restaurant.name}
                      onChange={(e) => setRestaurant({ ...restaurant, name: e.target.value })}
                      className="w-full rounded-xl border-gray-100 bg-gray-50 py-2.5 px-4 text-sm outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-bold uppercase tracking-wider text-gray-400 mb-2 block">Açıklama</label>
                    <textarea
                      value={restaurant.description || ''}
                      onChange={(e) => setRestaurant({ ...restaurant, description: e.target.value })}
                      className="w-full rounded-xl border-gray-100 bg-gray-50 py-2.5 px-4 text-sm outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary h-24"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-bold uppercase tracking-wider text-gray-400 mb-2 block">Adres</label>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={searchAddress}
                        onChange={(e) => setSearchAddress(e.target.value)}
                        placeholder="Adres giriniz..."
                        className="flex-1 rounded-xl border-gray-100 bg-gray-50 py-2.5 px-4 text-sm outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
                      />
                      <button 
                        onClick={handleGeocode}
                        className="p-3 bg-primary text-white rounded-xl hover:bg-primary/90 transition-all"
                      >
                        <Search className="w-5 h-5" />
                      </button>
                    </div>
                    {restaurant.address && (
                      <p className="mt-2 text-xs text-gray-500 font-medium italic">
                        Onaylanan Adres: {restaurant.address}
                      </p>
                    )}
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="text-xs font-bold uppercase tracking-wider text-gray-400 mb-2 block">{isMarket ? 'Market Türü' : 'Mutfak Türü'}</label>
                      <input
                        type="text"
                        value={restaurant.cuisine_type}
                        onChange={(e) => setRestaurant({ ...restaurant, cuisine_type: e.target.value })}
                        className="w-full rounded-xl border-gray-100 bg-gray-50 py-2.5 px-4 text-sm outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
                      />
                    </div>
                    <div>
                      <label className="text-xs font-bold uppercase tracking-wider text-gray-400 mb-2 block">Min. Tutar (₺)</label>
                      <input
                        type="number"
                        value={restaurant.min_order_amount}
                        onChange={(e) => setRestaurant({ ...restaurant, min_order_amount: parseFloat(e.target.value) })}
                        className="w-full rounded-xl border-gray-100 bg-gray-50 py-2.5 px-4 text-sm outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
                      />
                    </div>
                  </div>
                  <div className="space-y-2">
                    <label className="text-xs font-bold uppercase tracking-wider text-gray-400 mb-2 block">Durum</label>
                    <div className="flex items-center gap-2 bg-gray-50 px-3 py-2 rounded-xl border border-gray-100">
                      <input
                        type="checkbox"
                        checked={restaurant.is_active}
                        onChange={(e) => setRestaurant({ ...restaurant, is_active: e.target.checked })}
                        className="rounded text-primary focus:ring-primary"
                      />
                      <span className="text-xs font-bold text-gray-600">{isMarket ? 'Market Açık' : 'Restoran Açık'}</span>
                    </div>
                  </div>
                </div>
              </div>

              <div className="space-y-6">
                <h2 className="text-xl font-bold text-gray-900">Konum Önizleme</h2>
                <div className="h-[350px] rounded-2xl overflow-hidden border border-gray-100 shadow-sm relative cursor-crosshair">
                  <MapContainer
                    center={mapCenter}
                    zoom={15}
                    style={{ width: '100%', height: '100%' }}
                    zoomControl={false}
                  >
                    <ChangeView center={mapCenter} />
                    <MapEventsHandler onLocationSelect={handleReverseGeocode} />
                    <TileLayer
                      url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                      attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
                    />
                    {restaurant.latitude && restaurant.longitude && (
                      <Marker position={[restaurant.latitude, restaurant.longitude]} />
                    )}
                  </MapContainer>
                  <div className="absolute top-4 right-4 z-[1000] bg-white/90 backdrop-blur px-3 py-1.5 rounded-lg border border-gray-100 shadow-sm pointer-events-none">
                    <p className="text-[10px] font-bold text-gray-500 uppercase">Haritaya tıklayarak konum seçin</p>
                  </div>
                </div>
                <div className="flex items-center gap-4">
                  <div className="relative">
                    <img 
                      src={restaurant.image_url || 'https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?w=800'} 
                      alt={restaurant.name}
                      className="w-20 h-20 rounded-2xl object-cover"
                    />
                    <label className="absolute -bottom-2 -right-2 p-2 bg-white rounded-xl shadow-lg border border-gray-100 cursor-pointer hover:bg-gray-50 transition-colors">
                      <Upload className="w-4 h-4 text-primary" />
                      <input type="file" className="hidden" onChange={(e) => handleImageUpload(e, 'restaurant', (url) => setRestaurant({ ...restaurant, image_url: url }))} />
                    </label>
                  </div>
                  <div>
                    <p className="text-sm font-bold text-gray-900">Restoran Görseli</p>
                    <p className="text-xs text-gray-400 mt-1">Logo veya mekan fotoğrafı yükleyebilirsiniz.</p>
                  </div>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'service-area' && (
            <div className="space-y-6">
              <div className="flex justify-between items-center mb-6">
                <h2 className="text-xl font-bold">Hizmet Bölgeleri ve Ücretlendirme</h2>
                <button
                  onClick={handleUpdateRestaurant}
                  className="bg-primary text-white px-6 py-2 rounded-xl font-bold shadow-lg shadow-primary/20 hover:bg-primary/90 transition-all flex items-center gap-2"
                >
                  <Save className="w-4 h-4" />
                  Kaydet
                </button>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                <div className="lg:col-span-2">
                  <div className="h-[500px] rounded-3xl overflow-hidden border border-gray-100 shadow-sm">
                    <MapContainer
                      center={mapCenter}
                      zoom={13}
                      style={{ width: '100%', height: '100%' }}
                    >
                      <ChangeView center={mapCenter} />
                      <TileLayer
                        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
                      />
                      <MapDrawControl onCreated={onCreated} />
                      {serviceZones.map((zone) => (
                        zone.type === 'polygon' && zone.path ? (
                          <Polygon
                            key={zone.id}
                            positions={zone.path.map(p => [p.lat, p.lng])}
                            pathOptions={{
                              fillColor: '#FF6B00',
                              fillOpacity: 0.2,
                              color: '#FF6B00',
                              weight: 2,
                            }}
                          />
                        ) : zone.type === 'circle' && zone.center && zone.radius ? (
                          <Circle
                            key={zone.id}
                            center={[zone.center.lat, zone.center.lng]}
                            radius={zone.radius}
                            pathOptions={{
                              fillColor: '#22c55e',
                              fillOpacity: 0.2,
                              color: '#22c55e',
                              weight: 2,
                            }}
                          />
                        ) : null
                      ))}
                      {restaurant?.latitude && restaurant?.longitude && (
                        <Marker position={[restaurant.latitude, restaurant.longitude]} />
                      )}
                    </MapContainer>
                  </div>
                  <div className="flex flex-wrap gap-2 mt-4">
                    <button
                      onClick={() => addPresetCircle(1)}
                      className="flex items-center gap-2 px-4 py-2 bg-blue-50 text-blue-600 rounded-xl text-xs font-bold hover:bg-blue-100 transition-all"
                    >
                      <Plus className="w-3 h-3" />
                      1 km Bölge Ekle
                    </button>
                    <button
                      onClick={() => addPresetCircle(5)}
                      className="flex items-center gap-2 px-4 py-2 bg-purple-50 text-purple-600 rounded-xl text-xs font-bold hover:bg-purple-100 transition-all"
                    >
                      <Plus className="w-3 h-3" />
                      5 km Bölge Ekle
                    </button>
                  </div>
                  <p className="mt-4 text-sm text-gray-500 italic">
                    * Harita üzerindeki çizim araçlarını kullanarak veya yukarıdaki butonlarla hizmet bölgelerinizi belirleyin.
                  </p>
                </div>

                <div className="space-y-4">
                  <h3 className="font-bold text-gray-900">Bölge Listesi</h3>
                  {serviceZones.length === 0 ? (
                    <div className="bg-gray-50 p-8 rounded-2xl border border-dashed border-gray-200 text-center">
                      <Layers className="w-8 h-8 text-gray-300 mx-auto mb-2" />
                      <p className="text-sm text-gray-400 font-medium">Henüz bölge eklenmedi</p>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {serviceZones.map((zone) => (
                        <div key={zone.id} className="bg-white p-4 rounded-2xl border border-gray-100 shadow-sm space-y-3">
                          <div className="flex justify-between items-center">
                            <input
                              type="text"
                              value={zone.name}
                              onChange={(e) => {
                                const newZones = serviceZones.map(z => z.id === zone.id ? { ...z, name: e.target.value } : z);
                                setServiceZones(newZones);
                              }}
                              className="font-bold text-gray-900 bg-transparent border-none p-0 focus:ring-0 w-48"
                            />
                            {zone.type === 'circle' && zone.radius && (
                              <div className="flex items-center gap-1">
                                <input
                                  type="number"
                                  value={(zone.radius / 1000).toFixed(1)}
                                  onChange={(e) => {
                                    const newRadius = parseFloat(e.target.value) * 1000;
                                    const newZones = serviceZones.map(z => z.id === zone.id ? { ...z, radius: newRadius } : z);
                                    setServiceZones(newZones);
                                  }}
                                  className="w-16 rounded-lg border-gray-100 bg-gray-50 py-1 px-2 text-[10px] font-bold outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
                                />
                                <span className="text-[10px] font-bold text-gray-400">km</span>
                              </div>
                            )}
                            <button 
                              onClick={() => removeZone(zone.id)}
                              className="text-red-500 hover:bg-red-50 p-1.5 rounded-lg transition-colors"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                          
                          <div className="grid grid-cols-3 gap-3">
                            <div className="space-y-1">
                              <label className="text-[10px] font-bold text-gray-400 uppercase">Teslimat Ücreti</label>
                              <div className="relative">
                                <input
                                  type="number"
                                  value={zone.delivery_fee}
                                  onChange={(e) => {
                                    const newZones = serviceZones.map(z => z.id === zone.id ? { ...z, delivery_fee: parseFloat(e.target.value) } : z);
                                    setServiceZones(newZones);
                                  }}
                                  className="w-full rounded-xl border-gray-100 bg-gray-50 py-2 px-3 text-sm outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
                                />
                                <span className="absolute right-3 top-1/2 -translate-y-1/2 text-[10px] font-bold text-gray-400">TL</span>
                              </div>
                            </div>
                            <div className="space-y-1">
                              <label className="text-[10px] font-bold text-gray-400 uppercase">Min. Sepet</label>
                              <div className="relative">
                                <input
                                  type="number"
                                  value={zone.min_order_amount}
                                  onChange={(e) => {
                                    const newZones = serviceZones.map(z => z.id === zone.id ? { ...z, min_order_amount: parseFloat(e.target.value) } : z);
                                    setServiceZones(newZones);
                                  }}
                                  className="w-full rounded-xl border-gray-100 bg-gray-50 py-2 px-3 text-sm outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
                                />
                                <span className="absolute right-3 top-1/2 -translate-y-1/2 text-[10px] font-bold text-gray-400">TL</span>
                              </div>
                            </div>
                            <div className="space-y-1">
                              <label className="text-[10px] font-bold text-gray-400 uppercase">Süre (Dk)</label>
                              <div className="relative">
                                <input
                                  type="number"
                                  value={zone.delivery_time_minutes}
                                  onChange={(e) => {
                                    const newZones = serviceZones.map(z => z.id === zone.id ? { ...z, delivery_time_minutes: parseInt(e.target.value) } : z);
                                    setServiceZones(newZones);
                                  }}
                                  className="w-full rounded-xl border-gray-100 bg-gray-50 py-2 px-3 text-sm outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
                                />
                                <span className="absolute right-3 top-1/2 -translate-y-1/2 text-[10px] font-bold text-gray-400">dk</span>
                              </div>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {activeTab === 'menu' && (
            <div className="space-y-6">
              <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-6">
                <h2 className="text-xl font-bold">Yemek Listesi</h2>
                <button 
                  onClick={() => handleSaveMenuItem({ name: 'Yeni Yemek', price: 0, is_available: true })}
                  className="flex items-center px-6 py-3 bg-primary text-white rounded-xl font-bold hover:bg-primary/90 transition-all shadow-lg shadow-primary/20"
                >
                  <Plus className="w-5 h-5 mr-2" />
                  Yeni Yemek Ekle
                </button>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {menu.map((item) => (
                  <div key={item.id} className="rounded-2xl border border-gray-100 p-4 flex flex-col sm:flex-row gap-4 hover:shadow-md transition-shadow">
                    <div className="relative group w-full sm:w-32 h-32 flex-shrink-0">
                      <img src={item.image_url || 'https://picsum.photos/seed/food/100/100'} alt={item.name} className="w-full h-full object-cover rounded-xl" />
                      <label className="absolute inset-0 flex items-center justify-center bg-black/50 text-white opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer rounded-xl">
                        <Upload className="w-5 h-5" />
                        <input 
                          type="file" 
                          className="hidden" 
                          onChange={(e) => handleImageUpload(e, 'menu', (url) => {
                            const newMenu = [...menu];
                            const idx = newMenu.findIndex(m => m.id === item.id);
                            newMenu[idx].image_url = url;
                            setMenu(newMenu);
                          })} 
                        />
                      </label>
                    </div>
                    <div className="flex-grow space-y-3">
                      <input
                        type="text"
                        value={item.name}
                        onChange={(e) => {
                          const newMenu = [...menu];
                          const idx = newMenu.findIndex(m => m.id === item.id);
                          newMenu[idx].name = e.target.value;
                          setMenu(newMenu);
                        }}
                        className="w-full rounded-xl border-gray-100 bg-gray-50 py-2 px-3 text-sm font-bold outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
                      />
                      <div className="flex flex-wrap gap-3">
                        <input
                          type="number"
                          value={item.price}
                          onChange={(e) => {
                            const newMenu = [...menu];
                            const idx = newMenu.findIndex(m => m.id === item.id);
                            newMenu[idx].price = parseFloat(e.target.value);
                            setMenu(newMenu);
                          }}
                          className="w-24 rounded-xl border-gray-100 bg-gray-50 py-2 px-3 text-sm outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
                          placeholder="Fiyat"
                        />
                        <div className="flex items-center gap-2 bg-gray-50 px-3 py-2 rounded-xl border border-gray-100">
                          <input
                            type="checkbox"
                            checked={item.is_campaign}
                            onChange={(e) => {
                              const newMenu = [...menu];
                              const idx = newMenu.findIndex(m => m.id === item.id);
                              newMenu[idx].is_campaign = e.target.checked;
                              setMenu(newMenu);
                            }}
                            className="rounded text-primary focus:ring-primary"
                          />
                          <span className="text-xs font-bold text-gray-600">Kampanya</span>
                        </div>
                        {item.is_campaign && (
                          <input
                            type="number"
                            value={item.campaign_price}
                            onChange={(e) => {
                              const newMenu = [...menu];
                              const idx = newMenu.findIndex(m => m.id === item.id);
                              newMenu[idx].campaign_price = parseFloat(e.target.value);
                              setMenu(newMenu);
                            }}
                            className="w-24 rounded-xl border-gray-100 bg-gray-50 py-2 px-3 text-sm outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
                            placeholder="Kampanya Fiyatı"
                          />
                        )}
                      </div>
                      <div className="flex justify-between items-center pt-2">
                        <button
                          onClick={() => handleOpenOptionsModal(item)}
                          className="text-[10px] px-3 py-1.5 rounded-full font-bold bg-gray-100 text-gray-600 hover:bg-gray-200 transition-colors"
                        >
                          Seçenekleri Düzenle
                        </button>
                        <button
                          onClick={() => {
                            const updatedItem = { ...item, is_available: !item.is_available };
                            const newMenu = [...menu];
                            const idx = newMenu.findIndex(m => m.id === item.id);
                            newMenu[idx] = updatedItem;
                            setMenu(newMenu);
                            handleSaveMenuItem(updatedItem);
                          }}
                          className={`text-xs px-3 py-1.5 rounded-full font-bold transition-colors ${
                            item.is_available ? 'bg-primary/10 text-primary' : 'bg-red-100 text-red-600'
                          }`}
                        >
                          {item.is_available ? 'Mevcut' : 'Tükendi'}
                        </button>
                        <button 
                          onClick={() => handleSaveMenuItem(item)} 
                          className="p-2 bg-primary/10 text-primary rounded-xl hover:bg-primary hover:text-white transition-all"
                        >
                          <Save className="w-5 h-5" />
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {activeTab === 'orders' && (
            <div className="space-y-8">
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                <div className="lg:col-span-2 space-y-6">
                  <h2 className="text-xl font-bold mb-6">Gelen Siparişler</h2>
                  <div className="overflow-x-auto -mx-6 md:mx-0">
                    <table className="min-w-full divide-y divide-gray-100">
                      <thead>
                        <tr className="bg-gray-50">
                          <th className="px-6 py-4 text-left text-xs font-bold text-gray-400 uppercase tracking-wider">Müşteri</th>
                          <th className="px-6 py-4 text-left text-xs font-bold text-gray-400 uppercase tracking-wider">Tutar</th>
                          <th className="px-6 py-4 text-left text-xs font-bold text-gray-400 uppercase tracking-wider">Durum</th>
                          <th className="px-6 py-4 text-left text-xs font-bold text-gray-400 uppercase tracking-wider">İşlemler</th>
                        </tr>
                      </thead>
                      <tbody className="bg-white divide-y divide-gray-50">
                        {orders.map((order) => (
                          <tr key={order.id} className="hover:bg-gray-50 transition-colors">
                            <td className="px-6 py-4 whitespace-nowrap text-sm font-bold text-gray-900">{order.customer_name}</td>
                            <td className="px-6 py-4 whitespace-nowrap text-sm font-bold text-primary">{order.total_amount} TL</td>
                            <td className="px-6 py-4 whitespace-nowrap">
                              <select
                                value={order.status}
                                onChange={(e) => handleUpdateOrderStatus(order.id, e.target.value)}
                                className="rounded-lg border-gray-100 bg-gray-50 py-1.5 px-3 text-sm outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
                              >
                                <option value="pending">Beklemede</option>
                                <option value="preparing">Hazırlanıyor</option>
                                <option value="ready">Hazır</option>
                                <option value="on_way">Yolda</option>
                                <option value="delivered">Teslim Edildi</option>
                                <option value="cancelled">İptal Edildi</option>
                              </select>
                            </td>
                            <td className="px-6 py-4 whitespace-nowrap">
                              <div className="flex gap-2">
                                <button 
                                  onClick={() => handleUpdateOrderStatus(order.id, 'preparing')}
                                  className="bg-primary text-white px-3 py-1.5 rounded-lg text-xs font-bold hover:bg-primary/90"
                                >
                                  Kabul Et
                                </button>
                                <button 
                                  onClick={() => handleUpdateOrderStatus(order.id, 'cancelled')}
                                  className="bg-red-100 text-red-600 px-3 py-1.5 rounded-lg text-xs font-bold hover:bg-red-200"
                                >
                                  Reddet
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                <div className="space-y-6">
                  <h2 className="text-xl font-bold mb-6">Hızlı Stok Kapatma</h2>
                  <div className="bg-white rounded-2xl border border-gray-100 p-4 space-y-4 max-h-[600px] overflow-y-auto">
                    <p className="text-xs text-gray-400 font-bold uppercase tracking-wider">Aktif Ürünler</p>
                    {menu.filter(item => item.is_available).map(item => (
                      <div key={item.id} className="flex items-center justify-between p-3 bg-gray-50 rounded-xl border border-gray-100">
                        <div className="flex items-center gap-3">
                          <img src={item.image_url} alt="" className="w-10 h-10 rounded-lg object-cover" referrerPolicy="no-referrer" />
                          <div>
                            <p className="text-sm font-bold text-gray-900 leading-tight">{item.name}</p>
                            <p className="text-[10px] text-gray-400 font-bold">{item.price} TL</p>
                          </div>
                        </div>
                        <button
                          onClick={() => {
                            const updatedItem = { ...item, is_available: false };
                            const newMenu = [...menu];
                            const idx = newMenu.findIndex(m => m.id === item.id);
                            newMenu[idx] = updatedItem;
                            setMenu(newMenu);
                            handleSaveMenuItem(updatedItem);
                            toast.info(`${item.name} tükendi olarak işaretlendi`);
                          }}
                          className="bg-red-100 text-red-600 px-3 py-1.5 rounded-lg text-[10px] font-bold hover:bg-red-200 transition-colors"
                        >
                          Tükendi
                        </button>
                      </div>
                    ))}
                    {menu.filter(item => item.is_available).length === 0 && (
                      <p className="text-center py-8 text-gray-400 text-sm italic">Tüm ürünler tükendi.</p>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'analytics' && (
            <div className="space-y-6">
              <h2 className="text-xl font-bold mb-6">Analitik Raporları</h2>
              {analytics ? (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                  <div className="bg-white p-6 rounded-2xl border border-gray-100 shadow-sm">
                    <p className="text-sm font-bold text-gray-400 uppercase">Toplam Sipariş</p>
                    <p className="text-3xl font-bold text-primary mt-2">{analytics.total_orders}</p>
                  </div>
                  <div className="bg-white p-6 rounded-2xl border border-gray-100 shadow-sm">
                    <p className="text-sm font-bold text-gray-400 uppercase">Toplam Ciro</p>
                    <p className="text-3xl font-bold text-primary mt-2">{analytics.total_revenue} TL</p>
                  </div>
                  <div className="bg-white p-6 rounded-2xl border border-gray-100 shadow-sm">
                    <p className="text-sm font-bold text-gray-400 uppercase">En Çok Satan</p>
                    <p className="text-lg font-bold text-gray-900 mt-2">{analytics.top_product}</p>
                  </div>
                </div>
              ) : <p>Yükleniyor...</p>}
            </div>
          )}

          {activeTab === 'finance' && (
            <div className="space-y-6">
              <h2 className="text-xl font-bold mb-6">Finansal Detaylar</h2>
              {finance ? (
                <div className="space-y-6">
                  <div className="bg-white p-6 rounded-2xl border border-gray-100 shadow-sm flex justify-between items-center">
                    <div>
                      <p className="text-sm font-bold text-gray-400 uppercase">Komisyon Oranı</p>
                      <p className="text-2xl font-bold text-primary mt-1">%{finance.commission_rate}</p>
                    </div>
                    <div>
                      <p className="text-sm font-bold text-gray-400 uppercase">Net Kazanç</p>
                      <p className="text-2xl font-bold text-primary mt-1">{finance.net_earnings} TL</p>
                    </div>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="min-w-full divide-y divide-gray-100">
                      <thead>
                        <tr className="bg-gray-50">
                          <th className="px-6 py-4 text-left text-xs font-bold text-gray-400 uppercase">Tarih</th>
                          <th className="px-6 py-4 text-left text-xs font-bold text-gray-400 uppercase">Tutar</th>
                          <th className="px-6 py-4 text-left text-xs font-bold text-gray-400 uppercase">Kesinti</th>
                        </tr>
                      </thead>
                      <tbody className="bg-white divide-y divide-gray-50">
                        {finance.payment_history.map((p: any, i: number) => (
                          <tr key={i}>
                            <td className="px-6 py-4 text-sm">{p.date}</td>
                            <td className="px-6 py-4 text-sm font-bold">{p.amount} TL</td>
                            <td className="px-6 py-4 text-sm text-red-500">{p.deduction} TL</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              ) : <p>Yükleniyor...</p>}
            </div>
          )}

          {activeTab === 'couriers' && (
            <div className="space-y-6">
              <h2 className="text-xl font-bold mb-6">Kurye Durumları</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                {couriers.map((courier) => (
                  <div key={courier.user_id} className="rounded-2xl border border-gray-100 p-6 flex items-center justify-between hover:shadow-md transition-shadow">
                    <div className="space-y-1">
                      <p className="font-bold text-gray-900">{courier.name}</p>
                      <p className="text-xs font-bold text-gray-400 uppercase tracking-wider">
                        Durum: {
                          courier.status === 'idle' ? 'Boşta' : 
                          courier.status === 'on_way' ? 'Yolda' : 'Pasif'
                        }
                      </p>
                    </div>
                    <div className={`w-4 h-4 rounded-full shadow-sm ${
                      courier.status === 'idle' ? 'bg-primary' : 
                      courier.status === 'on_way' ? 'bg-secondary' : 'bg-red-500'
                    }`} />
                  </div>
                ))}
              </div>
            </div>
          )}
          {activeTab === 'packages' && (
            <div className="p-6">
              <h2 className="text-xl font-bold mb-6">Üyelik Paketleri</h2>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {(packages.length > 0 ? packages : [
                  { id: 'free', name: 'Ücretsiz', price: 0, features: ['Temel menü yönetimi', 'Standart komisyon (%15)', 'Haftalık ödeme'] },
                  { id: 'gold', name: 'Gold Üyelik', price: 499, features: ['Düşük komisyon (%10)', 'Öne çıkarılan restoran', 'Günlük ödeme', 'Detaylı analizler'] },
                  { id: 'unlimited', name: 'Sınırsız İlan', price: 999, features: ['Sıfır komisyon (%0)', 'Sınırsız ürün ekleme', 'VIP destek', 'Özel kurye desteği'] },
                ]).map((pkg) => (
                  <div key={pkg.id} className={`bg-white p-6 rounded-3xl border-2 transition-all ${
                    restaurant?.package_type === pkg.id ? 'border-primary shadow-xl ring-4 ring-primary/5' : 'border-gray-100 hover:border-gray-200'
                  }`}>
                    <div className="flex justify-between items-start mb-4">
                      <h3 className="text-lg font-bold">{pkg.name}</h3>
                      {restaurant?.package_type === pkg.id && (
                        <span className="bg-primary text-white text-[10px] font-bold px-2 py-1 rounded-full uppercase">Aktif</span>
                      )}
                    </div>
                    <div className="mb-6">
                      <span className="text-3xl font-bold">₺{pkg.price}</span>
                      <span className="text-gray-400 text-sm"> / ay</span>
                    </div>
                    <ul className="space-y-3 mb-8">
                      {(Array.isArray(pkg.features) ? pkg.features : []).map((f: string, i: number) => (
                        <li key={i} className="flex items-center text-sm text-gray-600">
                          <CheckCircle2 className="w-4 h-4 text-emerald-500 mr-2 shrink-0" />
                          {f}
                        </li>
                      ))}
                    </ul>
                    <button 
                      onClick={() => handleBuyPackage(pkg.id)}
                      disabled={restaurant?.package_type === pkg.id}
                      className={`w-full py-3 rounded-xl font-bold transition-all ${
                        restaurant?.package_type === pkg.id 
                        ? 'bg-gray-100 text-gray-400 cursor-not-allowed' 
                        : 'bg-primary text-white hover:bg-primary/90 shadow-lg shadow-primary/20'
                      }`}
                    >
                      {restaurant?.package_type === pkg.id ? 'Şu Anki Paketiniz' : 'Paketi Satın Al'}
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Product Options Modal */}
      {isOptionsModalOpen && editingItem && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
          <motion.div 
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            className="bg-white rounded-3xl w-full max-w-2xl overflow-hidden shadow-2xl flex flex-col max-h-[90vh]"
          >
            <div className="p-6 border-b flex justify-between items-center shrink-0">
              <div>
                <h3 className="text-xl font-bold">{editingItem.name}</h3>
                <p className="text-xs text-gray-400 uppercase font-bold tracking-wider">Seçenekleri Düzenle</p>
              </div>
              <button onClick={() => setIsOptionsModalOpen(false)} className="p-2 hover:bg-gray-100 rounded-full">
                <X size={24} />
              </button>
            </div>
            
            <div className="p-6 overflow-y-auto space-y-6">
              <div className="flex items-center justify-between">
                <h4 className="text-sm font-bold text-gray-900 uppercase tracking-wider">Seçenek Grupları</h4>
                <button
                  onClick={() => {
                    const newGroup: MenuItemOptionGroup = {
                      id: Math.random().toString(36).substr(2, 9),
                      name: 'Yeni Seçenek Grubu',
                      min_selection: 0,
                      max_selection: 1,
                      options: []
                    };
                    setEditingItem({
                      ...editingItem,
                      option_groups: [...(editingItem.option_groups || []), newGroup]
                    });
                  }}
                  className="flex items-center gap-1 text-xs font-bold text-primary hover:underline"
                >
                  <Plus size={14} />
                  Grup Ekle
                </button>
              </div>
              
              <div className="space-y-4">
                {(editingItem.option_groups || []).map((group, gIdx) => (
                  <div key={group.id} className="p-4 bg-gray-50 rounded-2xl border border-gray-100 space-y-4">
                    <div className="flex gap-3">
                      <div className="flex-1">
                        <label className="text-[10px] font-bold text-gray-400 uppercase mb-1 block">Grup Adı</label>
                        <input
                          type="text"
                          value={group.name}
                          onChange={(e) => {
                            const newGroups = [...(editingItem.option_groups || [])];
                            newGroups[gIdx].name = e.target.value;
                            setEditingItem({ ...editingItem, option_groups: newGroups });
                          }}
                          className="w-full rounded-xl border-gray-200 text-sm py-2 px-3 outline-none focus:ring-2 focus:ring-primary/20"
                          placeholder="Örn: Ekstra Soslar"
                        />
                      </div>
                      <div className="w-24">
                        <label className="text-[10px] font-bold text-gray-400 uppercase mb-1 block">Min Seçim</label>
                        <input
                          type="number"
                          value={group.min_selection}
                          onChange={(e) => {
                            const newGroups = [...(editingItem.option_groups || [])];
                            newGroups[gIdx].min_selection = parseInt(e.target.value);
                            setEditingItem({ ...editingItem, option_groups: newGroups });
                          }}
                          className="w-full rounded-xl border-gray-200 text-sm py-2 px-3 outline-none focus:ring-2 focus:ring-primary/20"
                        />
                      </div>
                      <div className="w-24">
                        <label className="text-[10px] font-bold text-gray-400 uppercase mb-1 block">Max Seçim</label>
                        <input
                          type="number"
                          value={group.max_selection}
                          onChange={(e) => {
                            const newGroups = [...(editingItem.option_groups || [])];
                            newGroups[gIdx].max_selection = parseInt(e.target.value);
                            setEditingItem({ ...editingItem, option_groups: newGroups });
                          }}
                          className="w-full rounded-xl border-gray-200 text-sm py-2 px-3 outline-none focus:ring-2 focus:ring-primary/20"
                        />
                      </div>
                      <div className="flex items-end">
                        <button 
                          onClick={() => {
                            const newGroups = (editingItem.option_groups || []).filter((_, i) => i !== gIdx);
                            setEditingItem({ ...editingItem, option_groups: newGroups });
                          }}
                          className="p-2.5 text-red-500 hover:bg-red-50 rounded-xl"
                        >
                          <Trash2 size={18} />
                        </button>
                      </div>
                    </div>
                    
                    <div className="space-y-2 pl-4 border-l-2 border-gray-200">
                      <p className="text-[10px] font-bold text-gray-400 uppercase">Seçenekler</p>
                      {group.options.map((opt, oIdx) => (
                        <div key={opt.id} className="flex gap-2 items-center">
                          <input
                            type="text"
                            value={opt.name}
                            onChange={(e) => {
                              const newGroups = [...(editingItem.option_groups || [])];
                              newGroups[gIdx].options[oIdx].name = e.target.value;
                              setEditingItem({ ...editingItem, option_groups: newGroups });
                            }}
                            className="flex-1 rounded-lg border-gray-200 text-xs py-1.5 px-3 outline-none focus:ring-2 focus:ring-primary/20"
                            placeholder="Seçenek Adı"
                          />
                          <div className="relative w-24">
                            <input
                              type="number"
                              value={opt.price}
                              onChange={(e) => {
                                const newGroups = [...(editingItem.option_groups || [])];
                                newGroups[gIdx].options[oIdx].price = parseFloat(e.target.value);
                                setEditingItem({ ...editingItem, option_groups: newGroups });
                              }}
                              className="w-full rounded-lg border-gray-200 text-xs py-1.5 pl-6 pr-3 outline-none focus:ring-2 focus:ring-primary/20"
                              placeholder="Fiyat"
                            />
                            <span className="absolute left-2 top-1/2 -translate-y-1/2 text-[10px] font-bold text-gray-400">₺</span>
                          </div>
                          <button 
                            onClick={() => {
                              const newGroups = [...(editingItem.option_groups || [])];
                              newGroups[gIdx].options = newGroups[gIdx].options.filter((_, i) => i !== oIdx);
                              setEditingItem({ ...editingItem, option_groups: newGroups });
                            }}
                            className="p-1.5 text-red-400 hover:bg-red-50 rounded-lg"
                          >
                            <X size={14} />
                          </button>
                        </div>
                      ))}
                      <button
                        onClick={() => {
                          const newGroups = [...(editingItem.option_groups || [])];
                          newGroups[gIdx].options.push({
                            id: Math.random().toString(36).substr(2, 9),
                            name: '',
                            price: 0
                          });
                          setEditingItem({ ...editingItem, option_groups: newGroups });
                        }}
                        className="w-full py-2 border-2 border-dashed border-gray-200 rounded-xl text-[10px] font-bold text-gray-400 hover:border-primary hover:text-primary transition-all"
                      >
                        + Seçenek Ekle
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="p-6 border-t bg-gray-50 shrink-0">
              <button
                onClick={handleSaveOptions}
                className="w-full bg-primary text-white py-3 rounded-2xl font-bold shadow-lg shadow-primary/20 hover:bg-primary/90 transition-all flex items-center justify-center gap-2"
              >
                <Save size={20} />
                Tüm Seçenekleri Kaydet
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </div>
  );
}
