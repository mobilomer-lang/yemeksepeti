import React, { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { ChevronLeft, MapPin, Phone, MessageSquare, Clock, CheckCircle2, Send, X } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { toast } from 'sonner';

const Tracking: React.FC = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const [order, setOrder] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  
  // Messaging State
  const [isChatOpen, setIsChatOpen] = useState(false);
  const [messages, setMessages] = useState<any[]>([]);
  const [newMessage, setNewMessage] = useState('');
  const chatEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!id) return;

    const fetchOrder = async () => {
      try {
        const token = localStorage.getItem('kupa_token');
        const response = await fetch(`/api/orders/${id}`, {
          headers: { 'Authorization': `Bearer ${token}` }
        });
        
        if (!response.ok) throw new Error('Sipariş bulunamadı');
        
        const data = await response.json();
        setOrder(data);
      } catch (err: any) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    };

    fetchOrder();
    const interval = setInterval(fetchOrder, 15000);
    return () => clearInterval(interval);
  }, [id]);

  useEffect(() => {
    if (isChatOpen && id) {
      fetchMessages();
      const interval = setInterval(fetchMessages, 5000);
      return () => clearInterval(interval);
    }
  }, [isChatOpen, id]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const fetchMessages = async () => {
    try {
      const token = localStorage.getItem('kupa_token');
      const res = await fetch(`/api/orders/${id}/messages`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        setMessages(data);
      }
    } catch (e) {
      console.error('Failed to fetch messages:', e);
    }
  };

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMessage.trim() || !id) return;

    try {
      const token = localStorage.getItem('kupa_token');
      const res = await fetch(`/api/orders/${id}/messages`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ message: newMessage, receiverId: order.courier_id || order.restaurant_id })
      });
      if (res.ok) {
        setNewMessage('');
        fetchMessages();
      }
    } catch (e) {
      toast.error('Mesaj gönderilemedi');
    }
  };

  const steps = [
    { id: 'pending', label: 'Onay Bekliyor', icon: <Clock size={20} /> },
    { id: 'preparing', label: 'Hazırlanıyor', icon: <Clock size={20} /> },
    { id: 'ready', label: 'Hazır', icon: <CheckCircle2 size={20} /> },
    { id: 'on_way', label: 'Yolda', icon: <MapPin size={20} /> },
    { id: 'delivered', label: 'Teslim Edildi', icon: <CheckCircle2 size={20} /> },
  ];

  const getStatusIndex = (status: string) => {
    const index = steps.findIndex((s) => s.id === status);
    return index === -1 ? 0 : index;
  };

  if (loading) {
    return (
      <div className="flex h-96 items-center justify-center">
        <div className="h-12 w-12 animate-spin rounded-full border-4 border-primary border-t-transparent" />
      </div>
    );
  }

  if (error || !order) {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-center">
        <h2 className="text-xl font-bold text-gray-900">{error || 'Sipariş Bulunamadı'}</h2>
        <button onClick={() => navigate('/')} className="mt-4 text-primary font-bold">Geri Dön</button>
      </div>
    );
  }

  const currentStepIndex = getStatusIndex(order.status);
  const status = order.status;

  return (
    <div className="-mx-4 -mt-4 space-y-6 pb-24 max-w-7xl mx-auto">
      {/* Map View (Mock) */}
      <div className="relative h-96 w-full overflow-hidden bg-primary/5">
        <div className="absolute inset-0 flex items-center justify-center">
          <div className="relative h-full w-full bg-[url('https://images.unsplash.com/photo-1524661135-423995f22d0b?q=80&w=800&auto=format&fit=crop')] bg-cover bg-center opacity-40 grayscale" />
          
          {/* Courier Marker */}
          <motion.div
            animate={{
              x: status === 'pending' || status === 'preparing' || status === 'ready' ? -50 : status === 'on_way' ? 20 : 0,
              y: status === 'pending' || status === 'preparing' || status === 'ready' ? 50 : status === 'on_way' ? -20 : 0,
            }}
            transition={{ duration: 5, ease: "easeInOut" }}
            className="absolute z-10 flex h-12 w-12 items-center justify-center rounded-full bg-primary text-white shadow-xl ring-4 ring-white"
          >
            <MapPin size={24} />
          </motion.div>

          {/* Destination Marker */}
          <div className="absolute flex h-10 w-10 items-center justify-center rounded-full bg-accent text-white shadow-lg ring-4 ring-white">
            <CheckCircle2 size={20} />
          </div>
        </div>

        <button
          onClick={() => navigate('/')}
          className="absolute left-4 top-4 flex h-10 w-10 items-center justify-center rounded-full bg-white text-gray-900 shadow-lg hover:bg-gray-50 transition-colors"
        >
          <ChevronLeft size={24} />
        </button>
      </div>

      {/* Tracking Info */}
      <div className="px-4">
        <div className="rounded-3xl bg-white p-6 shadow-xl -mt-12 relative z-20 border border-gray-100">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-xl font-bold text-gray-900">Tahmini Teslimat</h2>
              <p className="text-sm text-gray-500">Yemeğiniz {
                status === 'pending' ? 'onay bekliyor' : 
                status === 'preparing' ? 'hazırlanıyor' : 
                status === 'ready' ? 'hazırlandı' :
                status === 'on_way' ? 'yolda' : 
                'teslim edildi'
              }</p>
            </div>
            <div className="text-right">
              <p className="text-2xl font-bold text-primary">15-20</p>
              <p className="text-xs font-bold text-gray-400 uppercase">Dakika</p>
            </div>
          </div>

          {/* Progress Bar */}
          <div className="mt-8 flex items-center justify-between relative">
            <div className="absolute left-0 right-0 top-1/2 h-1 -translate-y-1/2 bg-gray-100" />
            <motion.div
              initial={{ width: '0%' }}
              animate={{ width: `${(currentStepIndex / (steps.length - 1)) * 100}%` }}
              className="absolute left-0 top-1/2 h-1 -translate-y-1/2 bg-primary"
            />
            
            {steps.map((step, index) => (
              <div
                key={step.id}
                className={`relative z-10 flex h-10 w-10 items-center justify-center rounded-full transition-colors ${
                  index <= currentStepIndex ? 'bg-primary text-white' : 'bg-white text-gray-300 shadow-sm border border-gray-100'
                }`}
              >
                {step.icon}
              </div>
            ))}
          </div>

          {/* Courier Info */}
          <div className="mt-10 flex items-center justify-between border-t border-gray-100 pt-6">
            <div className="flex items-center gap-4">
              <img
                src="https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?q=80&w=100&auto=format&fit=crop"
                alt="Courier"
                className="h-12 w-12 rounded-full object-cover ring-2 ring-primary/10"
                referrerPolicy="no-referrer"
              />
              <div>
                <h4 className="font-bold text-gray-900">Ahmet Yılmaz</h4>
                <p className="text-xs text-gray-500">Profesyonel Kurye</p>
              </div>
            </div>
            <div className="flex gap-2">
              <button 
                onClick={() => setIsChatOpen(true)}
                className="flex h-10 w-10 items-center justify-center rounded-full bg-primary/10 text-primary hover:bg-primary/20 transition-colors"
              >
                <MessageSquare size={20} />
              </button>
              <button className="flex h-10 w-10 items-center justify-center rounded-full bg-primary/10 text-primary hover:bg-primary/20 transition-colors">
                <Phone size={20} />
              </button>
            </div>
          </div>
        </div>

        {/* Chat Drawer */}
        <AnimatePresence>
          {isChatOpen && (
            <>
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onClick={() => setIsChatOpen(false)}
                className="fixed inset-0 bg-black/50 z-[100] backdrop-blur-sm"
              />
              <motion.div
                initial={{ y: '100%' }}
                animate={{ y: 0 }}
                exit={{ y: '100%' }}
                className="fixed bottom-0 left-0 right-0 bg-white rounded-t-[32px] z-[101] max-h-[80vh] flex flex-col shadow-2xl"
              >
                <div className="p-4 border-b border-gray-100 flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center text-primary">
                      <MessageSquare size={20} />
                    </div>
                    <div>
                      <h3 className="font-bold text-gray-900">Kurye ile Mesajlaş</h3>
                      <p className="text-[10px] text-gray-400 font-bold uppercase">Sipariş #{order.id}</p>
                    </div>
                  </div>
                  <button onClick={() => setIsChatOpen(false)} className="p-2 hover:bg-gray-100 rounded-full transition-colors">
                    <X size={20} />
                  </button>
                </div>

                <div className="flex-1 overflow-y-auto p-4 space-y-4 min-h-[300px]">
                  {messages.map((msg) => (
                    <div key={msg.id} className={`flex ${msg.sender_id === order.user_id ? 'justify-end' : 'justify-start'}`}>
                      <div className={`max-w-[80%] p-3 rounded-2xl text-sm ${
                        msg.sender_id === order.user_id 
                          ? 'bg-primary text-white rounded-tr-none' 
                          : 'bg-gray-100 text-gray-800 rounded-tl-none'
                      }`}>
                        {msg.message}
                        <div className={`text-[10px] mt-1 ${msg.sender_id === order.user_id ? 'text-primary-foreground/70' : 'text-gray-400'}`}>
                          {new Date(msg.created_at).toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' })}
                        </div>
                      </div>
                    </div>
                  ))}
                  <div ref={chatEndRef} />
                </div>

                <div className="p-4 border-t border-gray-100 bg-gray-50/50">
                  <form onSubmit={handleSendMessage} className="flex gap-2">
                    <input
                      type="text"
                      value={newMessage}
                      onChange={(e) => setNewMessage(e.target.value)}
                      placeholder="Mesajınızı yazın..."
                      className="flex-1 px-4 py-2.5 rounded-xl border border-gray-200 focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none text-sm"
                    />
                    <button
                      type="submit"
                      disabled={!newMessage.trim()}
                      className="p-2.5 bg-primary text-white rounded-xl disabled:opacity-50 shadow-lg shadow-primary/20"
                    >
                      <Send size={20} />
                    </button>
                  </form>
                </div>
              </motion.div>
            </>
          )}
        </AnimatePresence>

        {/* Order Details */}
        <div className="mt-6 rounded-3xl bg-white p-6 shadow-sm border border-gray-100">
          <h3 className="text-lg font-bold text-gray-900 mb-4">Sipariş Detayları</h3>
          <div className="space-y-4">
            {order.items && order.items.map((item: any) => (
              <div key={item.id} className="flex justify-between items-center">
                <div className="flex items-center gap-3">
                  <div className="h-12 w-12 rounded-lg bg-gray-50 flex items-center justify-center text-primary font-bold">
                    {item.quantity}x
                  </div>
                  <div>
                    <p className="font-bold text-gray-900 text-sm">{item.name}</p>
                    {item.options && JSON.parse(item.options).length > 0 && (
                      <p className="text-[10px] text-gray-400 mt-0.5">
                        {JSON.parse(item.options).map((opt: any) => opt.name).join(', ')}
                      </p>
                    )}
                    <p className="text-xs text-gray-500">{item.price.toFixed(2)} ₺</p>
                  </div>
                </div>
                <p className="font-bold text-gray-900 text-sm">{(item.price * item.quantity).toFixed(2)} ₺</p>
              </div>
            ))}
            
            <div className="border-t border-gray-100 pt-4 mt-4 space-y-2">
              <div className="flex justify-between text-sm text-gray-500">
                <span>Ara Toplam</span>
                <span>{order.total_amount.toFixed(2)} ₺</span>
              </div>
              <div className="flex justify-between text-sm text-gray-500">
                <span>Teslimat Ücreti</span>
                <span className="text-green-500 font-bold">Ücretsiz</span>
              </div>
              <div className="flex justify-between text-lg font-bold text-gray-900 pt-2 border-t border-gray-50">
                <span>Toplam</span>
                <span className="text-primary">{order.total_amount.toFixed(2)} ₺</span>
              </div>
            </div>
          </div>
          
          <div className="mt-6 p-4 bg-gray-50 rounded-2xl border border-gray-100">
            <h4 className="text-xs font-bold text-gray-400 uppercase mb-2">Teslimat Adresi</h4>
            <p className="text-sm text-gray-700">{order.delivery_address}</p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Tracking;
