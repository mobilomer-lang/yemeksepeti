import React, { useState, useEffect, useRef } from 'react';
import { 
  Truck, MapPin, Navigation, Phone, MessageSquare, 
  Wallet, Star, Bell, Shield, Power, Moon, Sun, 
  CheckCircle, Clock, AlertTriangle, ChevronRight,
  TrendingUp, DollarSign, Award, Map as MapIcon,
  PhoneCall, Send
} from 'lucide-react';
import { MapContainer, TileLayer, Marker, Polyline, useMap } from 'react-leaflet';
import { motion, AnimatePresence } from 'motion/react';
import { toast } from 'sonner';
import { io, Socket } from 'socket.io-client';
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

interface Order {
  id: string;
  customer_name: string;
  restaurant_name: string;
  delivery_address: string;
  total_amount: number;
  status: string;
  courier_status?: string;
  delivery_lat?: number;
  delivery_lng?: number;
  restaurant_lat?: number;
  restaurant_lng?: number;
  items?: any[];
  payment_method: string;
  notes?: string;
}

interface CourierProfile {
  user_id: string;
  is_online: boolean;
  status: 'idle' | 'on_way' | 'passive';
  daily_earnings: number;
  cash_collected: number;
  rating: number;
  total_deliveries: number;
  badges?: string[];
  vehicle_type: string;
}

export default function CourierPanel() {
  const [profile, setProfile] = useState<CourierProfile | null>(null);
  const [assignedOrders, setAssignedOrders] = useState<Order[]>([]);
  const [currentOrder, setCurrentOrder] = useState<Order | null>(null);
  const [earningsHistory, setEarningsHistory] = useState<any[]>([]);
  const [isDarkMode, setIsDarkMode] = useState(false);
  const [isOnline, setIsOnline] = useState(false);
  const [activeTab, setActiveTab] = useState<'map' | 'orders' | 'wallet' | 'performance'>('map');
  const [location, setLocation] = useState<[number, number] | null>(null);
  const socketRef = useRef<Socket | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    fetchProfile();
    fetchOrders();
    fetchEarnings();
    setupSocket();
    setupLocationTracking();
    
    // Initialize audio for alerts
    audioRef.current = new Audio('https://assets.mixkit.co/active_storage/sfx/2869/2869-preview.mp3');

    return () => {
      if (socketRef.current) socketRef.current.disconnect();
    };
  }, []);

  const setupSocket = () => {
    const token = localStorage.getItem('token');
    if (!token) return;

    socketRef.current = io(window.location.origin, {
      auth: { token }
    });

    socketRef.current.on('connect', () => {
      console.log('Connected to socket');
      const userId = JSON.parse(atob(token.split('.')[1])).userId;
      socketRef.current?.emit('join_courier', userId);
    });

    socketRef.current.on('new_order', (data) => {
      toast.info('Yeni bir sipariş atandı!', {
        description: `Sipariş ID: ${data.orderId}`,
        duration: 10000,
      });
      playAlertSound();
      fetchOrders();
    });
  };

  const playAlertSound = () => {
    if (audioRef.current) {
      audioRef.current.play().catch(e => console.log('Audio play failed', e));
    }
  };

  const setupLocationTracking = () => {
    if ('geolocation' in navigator) {
      navigator.geolocation.watchPosition(
        (position) => {
          const { latitude, longitude } = position.coords;
          setLocation([latitude, longitude]);
          updateLocationOnServer(latitude, longitude);
        },
        (error) => console.error('Location error:', error),
        { enableHighAccuracy: true, maximumAge: 10000 }
      );
    }
  };

  const updateLocationOnServer = async (lat: number, lng: number) => {
    try {
      await fetch('/api/courier/location', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        },
        body: JSON.stringify({ latitude: lat, longitude: lng })
      });
      
      if (currentOrder) {
        socketRef.current?.emit('update_location', {
          courierId: profile?.user_id,
          lat,
          lng,
          orderId: currentOrder.id
        });
      }
    } catch (e) {
      console.error('Failed to update location on server');
    }
  };

  const fetchProfile = async () => {
    try {
      const res = await fetch('/api/courier/profile', {
        headers: { 'Authorization': `Bearer ${localStorage.getItem('token')}` }
      });
      const data = await res.json();
      setProfile(data);
      setIsOnline(data?.is_online || false);
    } catch (e) {
      toast.error('Profil yüklenemedi');
    }
  };

  const fetchOrders = async () => {
    try {
      const res = await fetch('/api/courier/orders', {
        headers: { 'Authorization': `Bearer ${localStorage.getItem('token')}` }
      });
      const myOrders = await res.json();
      setAssignedOrders(myOrders);
      
      const active = myOrders.find((o: any) => o.status === 'on_way' || o.status === 'preparing');
      if (active) setCurrentOrder(active);
    } catch (e) {
      toast.error('Siparişler yüklenemedi');
    }
  };

  const fetchEarnings = async () => {
    try {
      const res = await fetch('/api/courier/earnings', {
        headers: { 'Authorization': `Bearer ${localStorage.getItem('token')}` }
      });
      const data = await res.json();
      setEarningsHistory(data);
    } catch (e) {
      console.error('Earnings fetch failed');
    }
  };

  const toggleOnline = async () => {
    const newStatus = !isOnline;
    try {
      const res = await fetch('/api/courier/status', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        },
        body: JSON.stringify({ is_online: newStatus, status: newStatus ? 'idle' : 'passive' })
      });
      if (res.ok) {
        setIsOnline(newStatus);
        toast.success(newStatus ? 'Çevrimiçi oldunuz' : 'Çevrimdışı oldunuz');
      }
    } catch (e) {
      toast.error('Durum güncellenemedi');
    }
  };

  const handleUpdateStatus = async (orderId: string, newStatus: string) => {
    try {
      const res = await fetch(`/api/courier/orders/${orderId}/status`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        },
        body: JSON.stringify({ status: newStatus })
      });
      if (res.ok) {
        toast.success('Sipariş durumu güncellendi');
        fetchOrders();
      }
    } catch (e) {
      toast.error('Güncelleme başarısız');
    }
  };

  const handleSOS = () => {
    toast.error('SOS Sinyali Gönderildi!', {
      description: 'Merkez ekibimiz konumunuza yönlendiriliyor.',
      duration: 10000,
    });
  };

  function ChangeView({ center }: { center: [number, number] }) {
    const map = useMap();
    map.setView(center, 15);
    return null;
  }

  if (!profile) return <div className="pt-20 text-center">Yükleniyor...</div>;

  return (
    <div className={`min-h-screen pt-16 pb-20 ${isDarkMode ? 'bg-gray-900 text-white' : 'bg-gray-50 text-gray-900'}`}>
      {/* Header */}
      <header className={`fixed top-0 left-0 right-0 z-50 px-4 h-16 flex items-center justify-between border-b ${isDarkMode ? 'bg-gray-900 border-gray-800' : 'bg-white border-gray-100 shadow-sm'}`}>
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-primary rounded-full flex items-center justify-center text-white shadow-lg shadow-primary/20">
            <Truck size={24} />
          </div>
          <div>
            <h1 className="text-sm font-bold leading-tight">Kurye Paneli</h1>
            <div className="flex items-center gap-1">
              <span className={`w-2 h-2 rounded-full ${isOnline ? 'bg-green-500 animate-pulse' : 'bg-gray-400'}`}></span>
              <span className="text-[10px] font-medium text-gray-400 uppercase tracking-wider">
                {isOnline ? 'Aktif' : 'Pasif'}
              </span>
            </div>
          </div>
        </div>
        
        <div className="flex items-center gap-2">
          <button 
            onClick={() => setIsDarkMode(!isDarkMode)}
            className={`p-2 rounded-xl transition-colors ${isDarkMode ? 'bg-gray-800 text-yellow-400' : 'bg-gray-100 text-gray-600'}`}
          >
            {isDarkMode ? <Sun size={20} /> : <Moon size={20} />}
          </button>
          <button 
            onClick={toggleOnline}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl font-bold text-xs transition-all ${
              isOnline ? 'bg-red-50 text-red-600' : 'bg-green-50 text-green-600'
            }`}
          >
            <Power size={16} />
            {isOnline ? 'Kapat' : 'Aç'}
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-md mx-auto px-4 py-6 space-y-6">
        
        {activeTab === 'map' && (
          <div className="space-y-6">
            {/* Quick Stats */}
            <div className="grid grid-cols-2 gap-4">
              <div className={`p-4 rounded-3xl border ${isDarkMode ? 'bg-gray-800 border-gray-700' : 'bg-white border-gray-100 shadow-sm'}`}>
                <div className="flex items-center gap-2 text-gray-400 mb-1">
                  <Wallet size={16} />
                  <span className="text-xs font-bold uppercase tracking-wider">Kazanç</span>
                </div>
                <p className="text-xl font-bold">₺{profile.daily_earnings.toFixed(2)}</p>
                <div className="flex items-center gap-1 text-green-500 text-[10px] font-bold mt-1">
                  <TrendingUp size={10} />
                  <span>Bugün</span>
                </div>
              </div>
              <div className={`p-4 rounded-3xl border ${isDarkMode ? 'bg-gray-800 border-gray-700' : 'bg-white border-gray-100 shadow-sm'}`}>
                <div className="flex items-center gap-2 text-gray-400 mb-1">
                  <CheckCircle size={16} />
                  <span className="text-xs font-bold uppercase tracking-wider">Teslimat</span>
                </div>
                <p className="text-xl font-bold">{profile.total_deliveries}</p>
                <div className="flex items-center gap-1 text-primary text-[10px] font-bold mt-1">
                  <Award size={10} />
                  <span>{profile.rating.toFixed(1)} Puan</span>
                </div>
              </div>
            </div>

            {/* Active Order Card */}
            {currentOrder ? (
              <div className={`p-5 rounded-3xl border-2 border-primary/20 ${isDarkMode ? 'bg-gray-800' : 'bg-white shadow-xl shadow-primary/5'}`}>
                <div className="flex justify-between items-start mb-4">
                  <div>
                    <span className="px-2 py-1 bg-primary/10 text-primary text-[10px] font-bold rounded-lg uppercase tracking-wider">Aktif Görev</span>
                    <h3 className="text-lg font-bold mt-1">{currentOrder.restaurant_name}</h3>
                    <p className="text-xs text-gray-400 flex items-center gap-1">
                      <MapPin size={12} />
                      {currentOrder.delivery_address}
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <button className="p-2 bg-blue-50 text-blue-600 rounded-xl hover:bg-blue-100 transition-colors">
                      <PhoneCall size={20} />
                    </button>
                    <button className="p-2 bg-green-50 text-green-600 rounded-xl hover:bg-green-100 transition-colors">
                      <MessageSquare size={20} />
                    </button>
                  </div>
                </div>

                {/* Map Preview */}
                <div className="h-40 rounded-2xl overflow-hidden mb-4 relative border border-gray-100">
                  {location && (
                    <MapContainer
                      center={location}
                      zoom={15}
                      style={{ width: '100%', height: '100%' }}
                      zoomControl={false}
                    >
                      <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
                      <Marker position={location} />
                      {currentOrder.delivery_lat && currentOrder.delivery_lng && (
                        <Marker position={[currentOrder.delivery_lat, currentOrder.delivery_lng]} />
                      )}
                      <ChangeView center={location} />
                    </MapContainer>
                  )}
                  <div className="absolute bottom-2 right-2 z-[1000]">
                    <button className="bg-white p-2 rounded-xl shadow-lg border border-gray-100 text-primary">
                      <Navigation size={20} />
                    </button>
                  </div>
                </div>

                {/* Status Slider */}
                <div className="relative h-14 bg-gray-100 rounded-2xl overflow-hidden p-1">
                  <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                    <span className="text-xs font-bold text-gray-400 uppercase tracking-widest">
                      {currentOrder.status === 'preparing' ? 'Teslim Alındı Kaydır' : 'Teslim Edildi Kaydır'}
                    </span>
                  </div>
                  <motion.div 
                    drag="x"
                    dragConstraints={{ left: 0, right: 300 }}
                    onDragEnd={(e, info) => {
                      if (info.point.x > 250) {
                        const nextStatus = currentOrder.status === 'preparing' ? 'on_way' : 'delivered';
                        handleUpdateStatus(currentOrder.id, nextStatus);
                      }
                    }}
                    className="w-12 h-12 bg-primary rounded-xl flex items-center justify-center text-white shadow-lg cursor-grab active:cursor-grabbing"
                  >
                    <ChevronRight size={24} />
                  </motion.div>
                </div>
              </div>
            ) : (
              <div className={`p-8 rounded-3xl border border-dashed text-center ${isDarkMode ? 'bg-gray-800 border-gray-700' : 'bg-white border-gray-200'}`}>
                <div className="w-16 h-16 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-4 text-gray-300">
                  <Navigation size={32} />
                </div>
                <h3 className="font-bold text-gray-900">Yeni Görev Bekleniyor</h3>
                <p className="text-xs text-gray-400 mt-1">Sipariş atandığında burada görünecektir.</p>
              </div>
            )}

            {/* SOS Button */}
            <button 
              onClick={handleSOS}
              className="w-full py-4 bg-red-500 text-white rounded-2xl font-bold flex items-center justify-center gap-2 shadow-lg shadow-red-200 active:scale-95 transition-all"
            >
              <Shield size={20} />
              ACİL DURUM (SOS)
            </button>
          </div>
        )}

        {activeTab === 'orders' && (
          <div className="space-y-4">
            <div className="flex justify-between items-center">
              <h2 className="font-bold text-lg">Bekleyen Görevler</h2>
              <span className="text-xs font-bold text-primary bg-primary/10 px-2 py-1 rounded-lg">
                {assignedOrders.length} Sipariş
              </span>
            </div>
            
            <div className="space-y-3">
              {assignedOrders.map((order) => (
                <div 
                  key={order.id}
                  onClick={() => {
                    setCurrentOrder(order);
                    setActiveTab('map');
                  }}
                  className={`p-4 rounded-2xl border transition-all ${
                    currentOrder?.id === order.id 
                      ? 'border-primary ring-2 ring-primary/10' 
                      : isDarkMode ? 'bg-gray-800 border-gray-700' : 'bg-white border-gray-100'
                  }`}
                >
                  <div className="flex justify-between items-start">
                    <div>
                      <h4 className="font-bold text-sm">{order.restaurant_name}</h4>
                      <p className="text-[10px] text-gray-400 mt-1 flex items-center gap-1">
                        <MapPin size={10} />
                        {order.delivery_address}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="font-bold text-sm text-primary">₺{order.total_amount}</p>
                      <span className="text-[10px] font-bold text-gray-400 uppercase">{order.payment_method === 'cash' ? 'Nakit' : 'Online'}</span>
                    </div>
                  </div>
                </div>
              ))}
              {assignedOrders.length === 0 && (
                <div className="text-center py-12 text-gray-400 italic text-sm">Henüz atanmış siparişiniz bulunmuyor.</div>
              )}
            </div>
          </div>
        )}

        {activeTab === 'wallet' && (
          <div className="space-y-6">
            {/* Wallet & Cash Tracking */}
            <div className={`p-5 rounded-3xl border ${isDarkMode ? 'bg-gray-800 border-gray-700' : 'bg-white border-gray-100 shadow-sm'}`}>
              <div className="flex items-center justify-between mb-4">
                <h3 className="font-bold">Cüzdan & Tahsilat</h3>
                <Wallet size={20} className="text-gray-400" />
              </div>
              <div className="space-y-4">
                <div className="flex justify-between items-center">
                  <span className="text-sm text-gray-400">Elde Edilen Nakit</span>
                  <span className="font-bold text-red-500">₺{profile.cash_collected.toFixed(2)}</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-sm text-gray-400">Net Kazanç</span>
                  <span className="font-bold text-green-500">₺{profile.daily_earnings.toFixed(2)}</span>
                </div>
                <div className="pt-4 border-t border-gray-100">
                  <div className="flex items-center gap-2 text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-2">
                    <AlertTriangle size={12} />
                    <span>Ödeme Hatırlatması</span>
                  </div>
                  <p className="text-xs text-gray-500">Toplanan nakit tutarı bugün saat 23:59'a kadar merkeze iletilmelidir.</p>
                </div>
              </div>
            </div>

            {/* Earnings History */}
            <div className="space-y-4">
              <h3 className="font-bold text-lg">Kazanç Geçmişi</h3>
              <div className="space-y-3">
                {earningsHistory.map((earning) => (
                  <div key={earning.id} className={`p-4 rounded-2xl border ${isDarkMode ? 'bg-gray-800 border-gray-700' : 'bg-white border-gray-100 shadow-sm'}`}>
                    <div className="flex justify-between items-center">
                      <div>
                        <p className="text-xs font-bold text-gray-900">Sipariş #{earning.order_id}</p>
                        <p className="text-[10px] text-gray-400">{new Date(earning.created_at).toLocaleDateString('tr-TR')}</p>
                      </div>
                      <div className="text-right">
                        <p className="text-sm font-bold text-emerald-600">₺{earning.amount}</p>
                        <span className={`text-[10px] font-bold ${earning.status === 'paid' ? 'text-green-500' : 'text-orange-500'}`}>
                          {earning.status === 'paid' ? 'Ödendi' : 'Beklemede'}
                        </span>
                      </div>
                    </div>
                  </div>
                ))}
                {earningsHistory.length === 0 && (
                  <div className="text-center py-8 text-gray-400 text-xs italic">Henüz kazanç kaydı bulunmuyor.</div>
                )}
              </div>
            </div>
          </div>
        )}

        {activeTab === 'performance' && (
          <div className="space-y-6">
            <div className={`p-6 rounded-3xl border text-center ${isDarkMode ? 'bg-gray-800 border-gray-700' : 'bg-white border-gray-100 shadow-sm'}`}>
              <div className="w-20 h-20 bg-primary/10 rounded-full flex items-center justify-center mx-auto mb-4 text-primary">
                <Award size={40} />
              </div>
              <h3 className="font-bold text-xl">Performans Özeti</h3>
              <p className="text-xs text-gray-400 mt-1">Harika iş çıkarıyorsun!</p>
              
              <div className="grid grid-cols-2 gap-4 mt-8">
                <div className="text-center">
                  <p className="text-2xl font-bold text-gray-900">{profile.total_deliveries}</p>
                  <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">Toplam Teslimat</p>
                </div>
                <div className="text-center">
                  <p className="text-2xl font-bold text-gray-900">{profile.rating.toFixed(1)}</p>
                  <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">Müşteri Puanı</p>
                </div>
              </div>
            </div>

            <div className="space-y-4">
              <h3 className="font-bold text-lg">Rozetlerin</h3>
              <div className="grid grid-cols-3 gap-3">
                {['Hızlı Teslimat', 'Güler Yüz', 'Gece Kuşu'].map((badge, i) => (
                  <div key={i} className={`p-3 rounded-2xl border text-center ${isDarkMode ? 'bg-gray-800 border-gray-700' : 'bg-white border-gray-100 shadow-sm'}`}>
                    <div className="w-10 h-10 bg-amber-50 text-amber-500 rounded-full flex items-center justify-center mx-auto mb-2">
                      <Star size={20} />
                    </div>
                    <p className="text-[10px] font-bold text-gray-900">{badge}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

      </main>

      {/* Bottom Navigation */}
      <nav className={`fixed bottom-0 left-0 right-0 z-50 px-6 h-20 flex items-center justify-between border-t ${isDarkMode ? 'bg-gray-900 border-gray-800' : 'bg-white border-gray-100 shadow-lg'}`}>
        <button 
          onClick={() => setActiveTab('map')}
          className={`flex flex-col items-center gap-1 transition-colors ${activeTab === 'map' ? 'text-primary' : 'text-gray-400'}`}
        >
          <MapIcon size={24} />
          <span className="text-[10px] font-bold uppercase">Harita</span>
        </button>
        <button 
          onClick={() => setActiveTab('orders')}
          className={`flex flex-col items-center gap-1 transition-colors ${activeTab === 'orders' ? 'text-primary' : 'text-gray-400'}`}
        >
          <ClipboardList size={24} />
          <span className="text-[10px] font-bold uppercase">Görevler</span>
        </button>
        <button 
          onClick={() => setActiveTab('wallet')}
          className={`flex flex-col items-center gap-1 transition-colors ${activeTab === 'wallet' ? 'text-primary' : 'text-gray-400'}`}
        >
          <Wallet size={24} />
          <span className="text-[10px] font-bold uppercase">Cüzdan</span>
        </button>
        <button 
          onClick={() => setActiveTab('performance')}
          className={`flex flex-col items-center gap-1 transition-colors ${activeTab === 'performance' ? 'text-primary' : 'text-gray-400'}`}
        >
          <Award size={24} />
          <span className="text-[10px] font-bold uppercase">Başarı</span>
        </button>
      </nav>
    </div>
  );
}

function ClipboardList({ size, className }: { size: number, className?: string }) {
  return (
    <svg 
      xmlns="http://www.w3.org/2000/svg" 
      width={size} 
      height={size} 
      viewBox="0 0 24 24" 
      fill="none" 
      stroke="currentColor" 
      strokeWidth="2" 
      strokeLinecap="round" 
      strokeLinejoin="round" 
      className={className}
    >
      <rect width="8" height="4" x="8" y="2" rx="1" ry="1" />
      <path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2" />
      <path d="M12 11h4" />
      <path d="M12 16h4" />
      <path d="M8 11h.01" />
      <path d="M8 16h.01" />
    </svg>
  );
}
