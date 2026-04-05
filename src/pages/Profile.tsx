import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { User, MapPin, CreditCard, Bell, Shield, LogOut, ChevronRight, History, Heart, Package, Clock, MessageSquare } from 'lucide-react';
import { useAppContext } from '../AppContext';
import { motion } from 'motion/react';

const Profile: React.FC = () => {
  const { user, setUser } = useAppContext();
  const navigate = useNavigate();
  const [activeOrders, setActiveOrders] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (user) {
      fetchActiveOrders();
    }
  }, [user]);

  const fetchActiveOrders = async () => {
    setLoading(true);
    try {
      const token = localStorage.getItem('token');
      const response = await fetch('/api/user/orders', {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });
      if (response.ok) {
        const data = await response.json();
        if (Array.isArray(data)) {
          // Filter for active orders (pending, preparing, on_way, ready)
          const active = data.filter((order: any) => 
            ['pending', 'preparing', 'on_way', 'ready'].includes(order.status)
          );
          setActiveOrders(active);
        } else {
          console.error('Invalid active orders data:', data);
          setActiveOrders([]);
        }
      }
    } catch (error) {
      console.error('Error fetching active orders:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = () => {
    setUser(null);
    localStorage.removeItem('token');
    navigate('/auth');
  };

  if (!user) {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-center">
        <div className="mb-6 flex h-24 w-24 items-center justify-center rounded-full bg-primary/10 text-primary">
          <User size={48} />
        </div>
        <h2 className="text-xl font-bold text-gray-900">Profilinizi görmek için giriş yapın</h2>
        <p className="mt-2 text-gray-500">Siparişlerinizi, adreslerinizi ve daha fazlasını yönetin.</p>
        <button
          onClick={() => navigate('/auth')}
          className="mt-8 rounded-xl bg-primary px-8 py-3 font-bold text-white shadow-lg shadow-primary/20"
        >
          Giriş Yap / Kayıt Ol
        </button>
      </div>
    );
  }

  const menuItems = [
    { icon: <History size={20} />, label: 'Sipariş Geçmişi', color: 'text-blue-500', bg: 'bg-blue-50', path: '/order-history' },
    { icon: <Heart size={20} />, label: 'Favori Restoranlar', color: 'text-accent', bg: 'bg-accent/10', path: '/favorites' },
    { icon: <MapPin size={20} />, label: 'Kayıtlı Adresler', color: 'text-secondary', bg: 'bg-secondary/10', path: '/addresses' },
    { icon: <MessageSquare size={20} />, label: 'Destek Merkezi', color: 'text-primary', bg: 'bg-primary/5', path: '/support' },
    { icon: <CreditCard size={20} />, label: 'Ödeme Yöntemleri', color: 'text-purple-500', bg: 'bg-purple-50', path: '/payment' },
    { icon: <Bell size={20} />, label: 'Bildirimler', color: 'text-yellow-500', bg: 'bg-yellow-50', path: '/notifications' },
    { icon: <Shield size={20} />, label: 'Güvenlik ve Gizlilik', color: 'text-gray-500', bg: 'bg-gray-50', path: '/security' },
  ];

  const getStatusText = (status: string) => {
    switch (status) {
      case 'pending': return 'Onay Bekliyor';
      case 'preparing': return 'Hazırlanıyor';
      case 'ready': return 'Hazır';
      case 'on_way': return 'Yolda';
      case 'delivered': return 'Teslim Edildi';
      case 'cancelled': return 'İptal Edildi';
      default: return status;
    }
  };

  return (
    <div className="space-y-8 pb-24 max-w-2xl mx-auto px-4">
      <h1 className="text-2xl font-bold text-gray-900">Profilim</h1>

      {/* User Info */}
      <div className="flex items-center gap-4 rounded-3xl bg-white p-6 shadow-sm border border-gray-100">
        <div className="h-20 w-20 overflow-hidden rounded-2xl bg-primary/10">
          <img
            src={user.avatar_url || `https://ui-avatars.com/api/?name=${user.name}&background=00A86B&color=fff`}
            alt={user.name}
            className="h-full w-full object-cover"
            referrerPolicy="no-referrer"
          />
        </div>
        <div className="flex-1">
          <h2 className="text-xl font-bold text-gray-900">{user.name}</h2>
          <p className="text-sm text-gray-500">{user.email}</p>
          <button className="mt-2 text-xs font-bold text-primary">Profili Düzenle</button>
        </div>
      </div>

      {/* Active Orders Section */}
      {activeOrders.length > 0 && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-lg font-bold text-gray-900 flex items-center gap-2">
              <Package size={20} className="text-primary" />
              Aktif Siparişler
            </h3>
            <button 
              onClick={() => navigate('/order-history')}
              className="text-xs font-bold text-primary hover:underline"
            >
              Tümünü Gör
            </button>
          </div>
          <div className="space-y-3">
            {activeOrders.map((order) => (
              <motion.div
                key={order.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                onClick={() => navigate(`/tracking/${order.id}`)}
                className="flex items-center justify-between rounded-2xl bg-white p-4 shadow-sm border border-gray-100 cursor-pointer hover:border-primary/30 transition-all"
              >
                <div className="flex items-center gap-4">
                  <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-primary/10 text-primary">
                    <Clock size={24} />
                  </div>
                  <div>
                    <h4 className="font-bold text-gray-900">{order.restaurant_name}</h4>
                    <p className="text-xs text-gray-500">{new Date(order.created_at).toLocaleDateString('tr-TR')} • {order.total_amount.toFixed(2)} ₺</p>
                  </div>
                </div>
                <div className="flex flex-col items-end gap-1">
                  <span className="rounded-full bg-primary/10 px-3 py-1 text-[10px] font-bold text-primary uppercase tracking-wider">
                    {getStatusText(order.status)}
                  </span>
                  <ChevronRight size={16} className="text-gray-300" />
                </div>
              </motion.div>
            ))}
          </div>
        </div>
      )}

      {/* Menu List */}
      <div className="space-y-3">
        {menuItems.map((item, index) => (
          <motion.button
            key={item.label}
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: index * 0.05 }}
            onClick={() => item.path && navigate(item.path)}
            className="flex w-full items-center justify-between rounded-2xl bg-white p-4 shadow-sm border border-gray-100 transition-all hover:bg-gray-50 active:scale-[0.98]"
          >
            <div className="flex items-center gap-4">
              <div className={`flex h-10 w-10 items-center justify-center rounded-xl ${item.bg} ${item.color}`}>
                {item.icon}
              </div>
              <span className="font-bold text-gray-700">{item.label}</span>
            </div>
            <ChevronRight size={20} className="text-gray-300" />
          </motion.button>
        ))}
      </div>

      {/* Admin Button */}
      {user.role === 'admin' && (
        <button
          onClick={() => navigate('/admin')}
          className="flex w-full items-center justify-center gap-2 rounded-2xl bg-primary py-4 font-bold text-white transition-all hover:bg-primary/90 active:scale-[0.98]"
        >
          <Shield size={20} />
          Admin Paneli
        </button>
      )}

      {/* Logout */}
      <button
        onClick={handleLogout}
        className="flex w-full items-center justify-center gap-2 rounded-2xl bg-red-50 py-4 font-bold text-red-600 transition-all hover:bg-red-100 active:scale-[0.98]"
      >
        <LogOut size={20} />
        Çıkış Yap
      </button>
    </div>
  );
};

export default Profile;
