import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { ChevronLeft, Trash2, Plus, Minus, MapPin, CreditCard, Wallet, Truck, Ticket, Calendar } from 'lucide-react';
import { useAppContext } from '../AppContext';
import { motion, AnimatePresence } from 'motion/react';
import { toast } from 'sonner';
import { isPointInPolygon, isPointInCircle } from '../lib/geoUtils';
import { ServiceZone, Coupon } from '../types';

const Cart: React.FC = () => {
  const { cart, updateQuantity, removeFromCart, clearCart, user } = useAppContext();
  const navigate = useNavigate();
  const [paymentMethod, setPaymentMethod] = useState<'cash' | 'card'>('cash');
  const [orderNotes, setOrderNotes] = useState('');
  const [deliveryFee, setDeliveryFee] = useState(0);
  const [minOrderAmount, setMinOrderAmount] = useState(0);
  const [deliveryTime, setDeliveryTime] = useState(0);
  const [restaurant, setRestaurant] = useState<any>(null);
  const [outOfServiceArea, setOutOfServiceArea] = useState(false);
  
  // New Features State
  const [couponCode, setCouponCode] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState<Coupon | null>(null);
  const [isValidatingCoupon, setIsValidatingCoupon] = useState(false);
  const [isScheduled, setIsScheduled] = useState(false);
  const [scheduledDate, setScheduledDate] = useState('');
  const [scheduledTime, setScheduledTime] = useState('');

  const subtotal = cart.reduce((acc, item) => acc + item.price * item.quantity, 0);
  
  const discount = appliedCoupon ? (
    appliedCoupon.discount_type === 'percent' 
      ? (subtotal * appliedCoupon.discount_value / 100)
      : appliedCoupon.discount_value
  ) : 0;

  const total = Math.max(0, subtotal - discount) + deliveryFee;

  useEffect(() => {
    if (cart.length > 0) {
      fetch(`/api/restaurants/${cart[0].restaurant_id}`)
        .then(res => res.json())
        .then(data => setRestaurant(data));
    }
  }, [cart]);

  useEffect(() => {
    if (restaurant && user?.latitude && user?.longitude) {
      calculateDeliveryFee();
    }
  }, [restaurant, user]);

  const calculateDeliveryFee = () => {
    if (!restaurant || !user?.latitude || !user?.longitude) return;

    let zones: ServiceZone[] = [];
    try {
      zones = JSON.parse(restaurant.service_zones || '[]');
    } catch (e) {
      console.error("Error parsing service zones", e);
    }

    if (zones.length === 0) {
      setDeliveryFee(0);
      setMinOrderAmount(restaurant.min_order_amount || 0);
      setOutOfServiceArea(false);
      return;
    }

    const userPoint = { lat: user.latitude, lng: user.longitude };
    
    const matchingZones = zones.filter(zone => {
      if (zone.type === 'polygon' && zone.path) {
        return isPointInPolygon(userPoint, zone.path);
      } else if (zone.type === 'circle' && zone.center && zone.radius) {
        return isPointInCircle(userPoint, zone.center, zone.radius);
      }
      return false;
    });

    if (matchingZones.length > 0) {
      const bestZone = matchingZones.reduce((prev, curr) => {
        if (curr.delivery_fee < prev.delivery_fee) return curr;
        if (curr.delivery_fee > prev.delivery_fee) return prev;
        
        const getArea = (z: ServiceZone) => {
          if (z.type === 'circle') return Math.PI * Math.pow(z.radius || 0, 2);
          if (z.type === 'polygon' && z.path) {
            let area = 0;
            for (let i = 0; i < z.path.length; i++) {
              let j = (i + 1) % z.path.length;
              area += z.path[i].lat * z.path[j].lng;
              area -= z.path[j].lat * z.path[i].lng;
            }
            return Math.abs(area) / 2;
          }
          return Infinity;
        };
        return getArea(curr) < getArea(prev) ? curr : prev;
      });
      setDeliveryFee(bestZone.delivery_fee);
      setMinOrderAmount(bestZone.min_order_amount);
      setDeliveryTime(bestZone.delivery_time_minutes + (restaurant.is_busy ? 20 : 0));
      setOutOfServiceArea(false);
    } else {
      setDeliveryFee(0);
      setMinOrderAmount(0);
      setDeliveryTime(0);
      setOutOfServiceArea(true);
    }
  };

  const handleValidateCoupon = async () => {
    if (!couponCode) return;
    setIsValidatingCoupon(true);
    try {
      const res = await fetch('/api/coupons/validate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: couponCode, restaurantId: cart[0].restaurant_id, totalAmount: subtotal })
      });
      const data = await res.json();
      if (res.ok) {
        setAppliedCoupon(data);
        toast.success('Kupon uygulandı!');
      } else {
        toast.error(data.message || 'Geçersiz kupon');
      }
    } catch (e) {
      toast.error('Kupon doğrulanamadı');
    } finally {
      setIsValidatingCoupon(false);
    }
  };

  const handlePlaceOrder = async () => {
    if (!user) {
      toast.error('Sipariş vermek için lütfen giriş yapın');
      navigate('/auth');
      return;
    }

    if (outOfServiceArea) {
      toast.error('Seçtiğiniz adres bu işletmenin hizmet bölgesi dışındadır.');
      return;
    }

    if (subtotal < minOrderAmount) {
      toast.error(`Minimum sepet tutarı ₺${minOrderAmount} olmalıdır.`);
      return;
    }

    const token = localStorage.getItem('kupa_token');
    if (!token) {
      toast.error('Oturumunuz sona ermiş olabilir, lütfen tekrar giriş yapın');
      navigate('/auth');
      return;
    }

    const restaurantId = cart[0].restaurant_id;
    const scheduledAt = isScheduled && scheduledDate && scheduledTime ? `${scheduledDate}T${scheduledTime}:00` : null;

    toast.promise(
      (async () => {
        const response = await fetch('/api/orders', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${token}`
          },
          body: JSON.stringify({
            restaurantId,
            items: cart,
            totalAmount: total,
            deliveryFee,
            address: user?.address || 'Adres belirtilmedi',
            latitude: user?.latitude,
            longitude: user?.longitude,
            paymentMethod,
            notes: orderNotes,
            scheduledAt,
            couponCode: appliedCoupon?.code
          })
        });

        if (!response.ok) {
          const err = await response.json();
          throw new Error(err.message || 'Sipariş oluşturulamadı');
        }

        const data = await response.json();
        clearCart();
        navigate(`/tracking/${data.orderId}`);
        return 'Siparişiniz başarıyla oluşturuldu!';
      })(),
      {
        loading: paymentMethod === 'card' ? 'Ödeme doğrulanıyor...' : 'Siparişiniz oluşturuluyor...',
        success: (msg) => msg,
        error: (err) => err.message || 'Sipariş oluşturulamadı',
      }
    );
  };

  if (cart.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-center max-w-7xl mx-auto">
        <div className="mb-6 flex h-24 w-24 items-center justify-center rounded-full bg-primary/10 text-primary">
          <CreditCard size={48} />
        </div>
        <h2 className="text-xl font-bold text-gray-900">Sepetiniz boş</h2>
        <p className="mt-2 text-gray-500">Görünüşe göre henüz bir şey eklemediniz.</p>
        <button
          onClick={() => navigate('/')}
          className="mt-8 rounded-xl bg-primary px-8 py-3 font-bold text-white shadow-lg hover:bg-primary/90 transition-colors"
        >
          Restoranlara Göz At
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6 pb-48 max-w-7xl mx-auto px-4">
      <div className="flex items-center gap-4">
        <button
          onClick={() => navigate(-1)}
          className="flex h-10 w-10 items-center justify-center rounded-full bg-white text-gray-900 shadow-sm hover:bg-gray-50 transition-colors"
        >
          <ChevronLeft size={24} />
        </button>
        <h1 className="text-2xl font-bold text-gray-900">Sepetim</h1>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2 space-y-6">
          {/* Delivery Address */}
          <div className="rounded-2xl bg-white p-4 shadow-sm">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-full bg-primary/10 text-primary">
                  <MapPin size={20} />
                </div>
                <div>
                  <p className="text-xs font-bold text-gray-400 uppercase tracking-wider">Teslimat Adresi</p>
                  <p className="text-sm font-bold text-gray-900">{user?.address || 'Lütfen adres ekleyin'}</p>
                </div>
              </div>
              <button onClick={() => navigate('/profile')} className="text-xs font-bold text-primary hover:underline">Değiştir</button>
            </div>
          </div>

          {/* Scheduled Order */}
          <div className="rounded-2xl bg-white p-4 shadow-sm space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-full bg-blue-50 text-blue-600">
                  <Calendar size={20} />
                </div>
                <div>
                  <p className="text-xs font-bold text-gray-400 uppercase tracking-wider">Teslimat Zamanı</p>
                  <p className="text-sm font-bold text-gray-900">{isScheduled ? 'İleri Tarihli Sipariş' : 'Hemen Gelsin'}</p>
                </div>
              </div>
              <button 
                onClick={() => setIsScheduled(!isScheduled)} 
                className={`px-4 py-1.5 rounded-full text-xs font-bold transition-colors ${isScheduled ? 'bg-blue-600 text-white' : 'bg-gray-100 text-gray-600'}`}
              >
                {isScheduled ? 'Vazgeç' : 'Planla'}
              </button>
            </div>
            
            <AnimatePresence>
              {isScheduled && (
                <motion.div 
                  initial={{ opacity: 0, height: 0 }} 
                  animate={{ opacity: 1, height: 'auto' }} 
                  exit={{ opacity: 0, height: 0 }}
                  className="grid grid-cols-2 gap-4 pt-2"
                >
                  <div className="space-y-1">
                    <label className="text-[10px] font-bold text-gray-400 uppercase">Tarih</label>
                    <input 
                      type="date" 
                      value={scheduledDate} 
                      onChange={(e) => setScheduledDate(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-gray-100 bg-gray-50 text-sm outline-none focus:ring-2 focus:ring-blue-500/20"
                      min={new Date().toISOString().split('T')[0]}
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[10px] font-bold text-gray-400 uppercase">Saat</label>
                    <input 
                      type="time" 
                      value={scheduledTime} 
                      onChange={(e) => setScheduledTime(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-gray-100 bg-gray-50 text-sm outline-none focus:ring-2 focus:ring-blue-500/20"
                    />
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* Coupon Code */}
          <div className="rounded-2xl bg-white p-4 shadow-sm space-y-3">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-green-50 text-green-600">
                <Ticket size={20} />
              </div>
              <h2 className="text-sm font-bold text-gray-400 uppercase tracking-wider">Kupon Kodu</h2>
            </div>
            <div className="flex gap-2">
              <input
                type="text"
                value={couponCode}
                onChange={(e) => setCouponCode(e.target.value.toUpperCase())}
                placeholder="Kupon kodunuzu girin"
                className="flex-1 rounded-xl border-gray-100 bg-gray-50 py-2.5 px-4 text-sm outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
                disabled={!!appliedCoupon}
              />
              {appliedCoupon ? (
                <button 
                  onClick={() => { setAppliedCoupon(null); setCouponCode(''); }}
                  className="px-6 py-2.5 bg-gray-100 text-gray-600 rounded-xl text-sm font-bold"
                >
                  Kaldır
                </button>
              ) : (
                <button
                  onClick={handleValidateCoupon}
                  disabled={!couponCode || isValidatingCoupon}
                  className="px-6 py-2.5 bg-primary text-white rounded-xl text-sm font-bold disabled:opacity-50"
                >
                  {isValidatingCoupon ? '...' : 'Uygula'}
                </button>
              )}
            </div>
            {appliedCoupon && (
              <p className="text-xs font-bold text-green-600">
                ✓ {appliedCoupon.code} uygulandı! {appliedCoupon.discount_type === 'percent' ? `%${appliedCoupon.discount_value}` : `${appliedCoupon.discount_value} ₺`} indirim kazandınız.
              </p>
            )}
          </div>

          {/* Order Notes */}
          <div className="rounded-2xl bg-white p-4 shadow-sm space-y-3">
            <h2 className="text-sm font-bold text-gray-400 uppercase tracking-wider">Sipariş Notu</h2>
            <textarea
              value={orderNotes}
              onChange={(e) => setOrderNotes(e.target.value)}
              placeholder="Zile basmayın, kapıya bırakın vb."
              className="w-full rounded-xl border-gray-100 bg-gray-50 py-3 px-4 text-sm outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary min-h-[80px] resize-none"
            />
          </div>

          {/* Cart Items */}
          <div className="space-y-4">
            <h2 className="text-sm font-bold text-gray-400 uppercase tracking-wider">Siparişiniz ({cart.length})</h2>
            <AnimatePresence mode="popLayout">
              {cart.map((item) => (
                <motion.div
                  key={item.id}
                  layout
                  initial={{ opacity: 0, scale: 0.95 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.95 }}
                  className="flex items-center gap-4 rounded-2xl bg-white p-4 shadow-sm"
                >
                  <img
                    src={item.image_url}
                    alt={item.name}
                    className="h-20 w-20 rounded-xl object-cover"
                    referrerPolicy="no-referrer"
                  />
                  <div className="flex flex-1 flex-col justify-between py-1">
                    <div className="flex items-start justify-between">
                      <div>
                        <h4 className="text-base font-bold text-gray-900">{item.name}</h4>
                        {item.selectedOptions && item.selectedOptions.length > 0 && (
                          <p className="text-[10px] text-gray-400 font-medium mt-0.5">
                            {item.selectedOptions.map((opt: any) => opt.name).join(', ')}
                          </p>
                        )}
                      </div>
                      <button
                        onClick={() => removeFromCart(item.id, item.selectedOptions)}
                        className="text-gray-400 hover:text-primary transition-colors"
                      >
                        <Trash2 size={18} />
                      </button>
                    </div>
                    <div className="mt-2 flex items-center justify-between">
                      <span className="font-bold text-primary text-lg">{(item.price * item.quantity).toFixed(2)} ₺</span>
                      <div className="flex items-center gap-4 rounded-full bg-gray-50 px-3 py-1.5">
                        <button
                          onClick={() => updateQuantity(item.id, -1, item.selectedOptions)}
                          className="flex h-7 w-7 items-center justify-center rounded-full bg-white shadow-sm hover:bg-gray-50"
                        >
                          <Minus size={16} />
                        </button>
                        <span className="text-sm font-bold min-w-[1.5rem] text-center">{item.quantity}</span>
                        <button
                          onClick={() => updateQuantity(item.id, 1, item.selectedOptions)}
                          className="flex h-7 w-7 items-center justify-center rounded-full bg-primary text-white shadow-sm hover:bg-primary/90"
                        >
                          <Plus size={16} />
                        </button>
                      </div>
                    </div>
                  </div>
                </motion.div>
              ))}
            </AnimatePresence>
          </div>
        </div>

        <div className="space-y-6">
          {/* Payment Method */}
          <div className="space-y-4">
            <h2 className="text-sm font-bold text-gray-400 uppercase tracking-wider">Ödeme Yöntemi</h2>
            <div className="grid grid-cols-2 gap-4">
              <button
                onClick={() => setPaymentMethod('cash')}
                className={`flex flex-col items-center gap-2 rounded-2xl p-4 transition-all border-2 ${
                  paymentMethod === 'cash' ? 'bg-primary/5 border-primary text-primary shadow-md' : 'bg-white border-transparent text-gray-500 shadow-sm'
                }`}
              >
                <Wallet size={24} />
                <span className="text-xs font-bold">Kapıda Ödeme</span>
              </button>
              <button
                onClick={() => setPaymentMethod('card')}
                className={`flex flex-col items-center gap-2 rounded-2xl p-4 transition-all relative border-2 ${
                  paymentMethod === 'card' ? 'bg-primary/5 border-primary text-primary shadow-md' : 'bg-white border-transparent text-gray-500 shadow-sm'
                }`}
              >
                <CreditCard size={24} />
                <span className="text-xs font-bold">Kredi Kartı</span>
              </button>
            </div>
          </div>

          {/* Summary */}
          <div className="rounded-2xl bg-white p-6 shadow-sm space-y-4">
            <div className="flex justify-between text-sm">
              <span className="text-gray-500">Ara Toplam</span>
              <span className="font-bold text-gray-900">{subtotal.toFixed(2)} ₺</span>
            </div>
            {discount > 0 && (
              <div className="flex justify-between text-sm text-green-600">
                <span>İndirim</span>
                <span className="font-bold">-{discount.toFixed(2)} ₺</span>
              </div>
            )}
            <div className="flex justify-between text-sm">
              <span className="text-gray-500">Teslimat Ücreti</span>
              <span className="font-bold text-gray-900">{deliveryFee > 0 ? `${deliveryFee.toFixed(2)} ₺` : 'Ücretsiz'}</span>
            </div>
            {outOfServiceArea && (
              <div className="bg-red-50 p-3 rounded-xl border border-red-100 flex items-center gap-2 text-red-600 text-xs font-bold">
                <Truck size={16} />
                <span>Seçtiğiniz adres bu işletmenin hizmet bölgesi dışındadır.</span>
              </div>
            )}
            <div className="flex justify-between text-sm">
              <span className="text-gray-500">Tahmini Teslimat</span>
              <span className="font-bold text-gray-900">{deliveryTime > 0 ? `${deliveryTime} dk` : '-'}</span>
            </div>
            <div className="border-t pt-4 flex justify-between">
              <span className="font-bold text-gray-900">Toplam</span>
              <span className="text-2xl font-bold text-accent">{total.toFixed(2)} ₺</span>
            </div>
            
            <button
              onClick={handlePlaceOrder}
              disabled={outOfServiceArea || subtotal < minOrderAmount}
              className="w-full rounded-2xl bg-accent py-4 text-lg font-bold text-white shadow-xl shadow-accent/20 transition-all hover:bg-accent/90 active:scale-[0.98] disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {subtotal < minOrderAmount ? `Min. ₺${minOrderAmount} olmalı` : 'Siparişi Tamamla'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Cart;
