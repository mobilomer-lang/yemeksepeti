import React, { useState, useEffect } from 'react';
import { History, Star, MessageSquare, ChevronRight, Package, X } from 'lucide-react';
import { toast } from 'sonner';
import { useNavigate } from 'react-router-dom';

interface Order {
  id: string;
  restaurant_name: string;
  total_amount: number;
  status: string;
  created_at: string;
}

const OrderHistory: React.FC = () => {
  const [orders, setOrders] = useState<Order[]>([]);
  const navigate = useNavigate();

  useEffect(() => {
    fetch('/api/user/orders', {
      headers: { 'Authorization': `Bearer ${localStorage.getItem('kupa_token')}` }
    })
      .then(res => res.json())
      .then(data => {
        if (Array.isArray(data)) {
          setOrders(data);
        } else {
          console.error('Invalid orders data:', data);
          setOrders([]);
        }
      })
      .catch(e => {
        console.error('Error fetching orders:', e);
        setOrders([]);
      });
  }, []);

  const activeOrders = orders.filter(o => !['delivered', 'cancelled'].includes(o.status));
  const completedOrders = orders.filter(o => ['delivered', 'cancelled'].includes(o.status));

  const [isRatingModalOpen, setIsRatingModalOpen] = useState(false);
  const [selectedOrder, setSelectedOrder] = useState<string | null>(null);
  const [speedRating, setSpeedRating] = useState(5);
  const [tasteRating, setTasteRating] = useState(5);
  const [serviceRating, setServiceRating] = useState(5);
  const [comment, setComment] = useState('');

  const handleRateOrder = async () => {
    try {
      const res = await fetch(`/api/reviews`, {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('kupa_token')}`
        },
        body: JSON.stringify({ 
          orderId: selectedOrder, 
          speed: speedRating, 
          taste: tasteRating, 
          service: serviceRating, 
          comment 
        })
      });
      if (res.ok) {
        toast.success('Puanlama ve yorum kaydedildi');
        setIsRatingModalOpen(false);
        setSelectedOrder(null);
        setSpeedRating(5);
        setTasteRating(5);
        setServiceRating(5);
        setComment('');
      } else {
        const data = await res.json();
        toast.error(data.message || 'Puanlama kaydedilemedi');
      }
    } catch (e) {
      toast.error('Puanlama kaydedilemedi');
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'pending': return 'text-orange-500';
      case 'preparing': return 'text-blue-500';
      case 'on_way': return 'text-purple-500';
      case 'delivered': return 'text-green-500';
      case 'cancelled': return 'text-red-500';
      default: return 'text-gray-500';
    }
  };

  const getStatusText = (status: string) => {
    switch (status) {
      case 'pending': return 'Onay Bekliyor';
      case 'preparing': return 'Hazırlanıyor';
      case 'on_way': return 'Yolda';
      case 'delivered': return 'Teslim Edildi';
      case 'cancelled': return 'İptal Edildi';
      default: return status;
    }
  };

  const RatingStars = ({ value, onChange, label }: { value: number, onChange: (v: number) => void, label: string }) => (
    <div className="space-y-1">
      <label className="text-xs font-bold text-gray-400 uppercase tracking-wider">{label}</label>
      <div className="flex gap-2">
        {[1, 2, 3, 4, 5].map((star) => (
          <button
            key={star}
            onClick={() => onChange(star)}
            className={`transition-all ${star <= value ? 'text-yellow-400 scale-110' : 'text-gray-200'}`}
          >
            <Star size={24} fill={star <= value ? 'currentColor' : 'none'} />
          </button>
        ))}
      </div>
    </div>
  );

  return (
    <div className="space-y-8 pb-24 max-w-2xl mx-auto p-4">
      <div className="flex items-center gap-3">
        <div className="p-2 bg-primary/10 rounded-xl text-primary">
          <History size={24} />
        </div>
        <h1 className="text-2xl font-bold text-gray-900">Siparişlerim</h1>
      </div>
      
      <section>
        <h2 className="text-lg font-bold mb-4 flex items-center gap-2">
          <Package size={20} className="text-primary" />
          Aktif Siparişler
        </h2>
        <div className="space-y-4">
          {activeOrders.length > 0 ? activeOrders.map(order => (
            <div 
              key={order.id} 
              onClick={() => navigate(`/tracking/${order.id}`)}
              className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100 flex justify-between items-center cursor-pointer hover:border-primary/30 transition-all"
            >
              <div>
                <p className="font-bold text-gray-900">{order.restaurant_name}</p>
                <p className="text-sm text-gray-500">{new Date(order.created_at).toLocaleString('tr-TR')}</p>
                <p className="text-xs font-bold text-primary mt-1">Detayları Gör</p>
              </div>
              <div className="text-right">
                <p className="font-bold text-primary">{order.total_amount.toFixed(2)} TL</p>
                <p className={`text-xs font-bold uppercase ${getStatusColor(order.status)}`}>{getStatusText(order.status)}</p>
              </div>
            </div>
          )) : (
            <p className="text-sm text-gray-500 py-4 text-center bg-gray-50 rounded-2xl border border-dashed border-gray-200">Aktif siparişiniz bulunmuyor.</p>
          )}
        </div>
      </section>

      <section>
        <h2 className="text-lg font-bold mb-4 flex items-center gap-2">
          <History size={20} className="text-gray-400" />
          Geçmiş Siparişler
        </h2>
        <div className="space-y-4">
          {completedOrders.length > 0 ? completedOrders.map(order => (
            <div key={order.id} className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100">
              <div 
                className="flex justify-between items-center mb-4 cursor-pointer"
                onClick={() => navigate(`/tracking/${order.id}`)}
              >
                <div>
                  <p className="font-bold text-gray-900">{order.restaurant_name}</p>
                  <p className="text-sm text-gray-500">{new Date(order.created_at).toLocaleString('tr-TR')}</p>
                </div>
                <div className="text-right">
                  <p className="font-bold text-primary">{order.total_amount.toFixed(2)} TL</p>
                  <p className={`text-xs font-bold uppercase ${getStatusColor(order.status)}`}>{getStatusText(order.status)}</p>
                </div>
              </div>
              <div className="flex gap-2">
                <button 
                  onClick={() => { setSelectedOrder(order.id); setIsRatingModalOpen(true); }} 
                  className="flex-1 flex items-center justify-center gap-1 text-sm font-bold text-gray-600 bg-gray-100 px-3 py-2 rounded-lg hover:bg-gray-200 transition-colors"
                >
                  <Star size={16} /> Puanla
                </button>
                <button 
                  onClick={() => navigate(`/tracking/${order.id}`)}
                  className="flex-1 flex items-center justify-center gap-1 text-sm font-bold text-primary bg-primary/10 px-3 py-2 rounded-lg hover:bg-primary/20 transition-colors"
                >
                  Detaylar
                </button>
              </div>
            </div>
          )) : (
            <p className="text-sm text-gray-500 py-4 text-center bg-gray-50 rounded-2xl border border-dashed border-gray-200">Henüz tamamlanmış siparişiniz bulunmuyor.</p>
          )}
        </div>
      </section>
      
      {isRatingModalOpen && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4 backdrop-blur-sm">
          <div className="bg-white p-6 rounded-[32px] shadow-2xl w-full max-w-md space-y-6">
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-bold text-gray-900">Siparişi Değerlendir</h2>
              <button onClick={() => setIsRatingModalOpen(false)} className="p-2 hover:bg-gray-100 rounded-full">
                <X size={20} />
              </button>
            </div>
            
            <div className="space-y-6">
              <RatingStars label="Hız" value={speedRating} onChange={setSpeedRating} />
              <RatingStars label="Lezzet" value={tasteRating} onChange={setTasteRating} />
              <RatingStars label="Servis" value={serviceRating} onChange={setServiceRating} />
              
              <div className="space-y-1">
                <label className="text-xs font-bold text-gray-400 uppercase tracking-wider">Yorumunuz</label>
                <textarea
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  placeholder="Deneyiminizi paylaşın..."
                  className="w-full rounded-2xl border border-gray-100 bg-gray-50 p-4 text-sm outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary min-h-[100px] resize-none"
                />
              </div>
              
              <div className="flex gap-3 pt-2">
                <button
                  onClick={() => setIsRatingModalOpen(false)}
                  className="flex-1 rounded-2xl bg-gray-100 py-4 font-bold text-gray-600 hover:bg-gray-200 transition-colors"
                >
                  Vazgeç
                </button>
                <button
                  onClick={handleRateOrder}
                  className="flex-1 rounded-2xl bg-primary py-4 font-bold text-white shadow-lg shadow-primary/20 hover:bg-primary/90 transition-all active:scale-[0.98]"
                >
                  Gönder
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default OrderHistory;
