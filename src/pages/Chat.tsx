import { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { ChevronLeft, Send, User, Truck } from 'lucide-react';
import { useAppContext } from '../AppContext';
import { Button } from '../components/ui/button';
import { motion, AnimatePresence } from 'motion/react';
import { toast } from 'sonner';

const PRESET_MESSAGES = [
  "Kapıdayım",
  "5 dk geç kalıyorum",
  "Zili bulamadım",
  "Siparişi bıraktım",
  "Afiyet olsun!"
];

export default function Chat() {
  const { orderId } = useParams();
  const navigate = useNavigate();
  const { user, token } = useAppContext();
  const [messages, setMessages] = useState<any[]>([]);
  const [newMessage, setNewMessage] = useState('');
  const [order, setOrder] = useState<any>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const fetchOrder = async () => {
      try {
        const res = await fetch(`/api/orders/${orderId}`, {
          headers: { 'Authorization': `Bearer ${token}` }
        });
        if (res.ok) setOrder(await res.json());
      } catch (e) {}
    };

    const fetchMessages = async () => {
      try {
        const res = await fetch(`/api/orders/${orderId}/messages`, {
          headers: { 'Authorization': `Bearer ${token}` }
        });
        if (res.ok) setMessages(await res.json());
      } catch (e) {}
    };

    fetchOrder();
    fetchMessages();
    
    const interval = setInterval(fetchMessages, 3000);
    return () => clearInterval(interval);
  }, [orderId, token]);

  useEffect(() => {
    scrollRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const handleSendMessage = async (text: string) => {
    if (!text.trim() || !order) return;
    
    const receiverId = user?.role === 'courier' ? order.user_id : order.courier_id;
    if (!receiverId) {
      toast.error('Henüz kurye atanmamış');
      return;
    }

    try {
      const res = await fetch(`/api/orders/${orderId}/messages`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ message: text, receiver_id: receiverId })
      });
      if (res.ok) {
        setNewMessage('');
        // Refresh messages
        const msgRes = await fetch(`/api/orders/${orderId}/messages`, {
          headers: { 'Authorization': `Bearer ${token}` }
        });
        if (msgRes.ok) setMessages(await msgRes.json());
      }
    } catch (e) {
      toast.error('Mesaj gönderilemedi');
    }
  };

  return (
    <div className="flex flex-col h-[calc(100vh-80px)] bg-gray-50 max-w-2xl mx-auto rounded-3xl overflow-hidden shadow-xl border border-gray-100">
      {/* Header */}
      <div className="bg-white p-4 border-b flex items-center gap-4">
        <button onClick={() => navigate(-1)} className="p-2 hover:bg-gray-100 rounded-full transition-colors">
          <ChevronLeft size={24} />
        </button>
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-primary/10 rounded-full flex items-center justify-center text-primary">
            {user?.role === 'courier' ? <User size={20} /> : <Truck size={20} />}
          </div>
          <div>
            <h3 className="font-bold text-sm">
              {user?.role === 'courier' ? 'Müşteri ile Mesajlaş' : 'Kurye ile Mesajlaş'}
            </h3>
            <p className="text-[10px] text-green-500 font-bold">Çevrimiçi</p>
          </div>
        </div>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {messages.map((msg) => (
          <div 
            key={msg.id}
            className={`flex ${msg.sender_id === user?.id ? 'justify-end' : 'justify-start'}`}
          >
            <div className={`max-w-[80%] p-3 rounded-2xl text-sm ${
              msg.sender_id === user?.id 
                ? 'bg-primary text-white rounded-tr-none' 
                : 'bg-white text-gray-800 shadow-sm border border-gray-100 rounded-tl-none'
            }`}>
              {msg.message}
              <p className={`text-[8px] mt-1 ${msg.sender_id === user?.id ? 'text-white/70' : 'text-gray-400'}`}>
                {new Date(msg.created_at).toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' })}
              </p>
            </div>
          </div>
        ))}
        <div ref={scrollRef} />
      </div>

      {/* Input Area */}
      <div className="bg-white p-4 border-t space-y-4">
        {/* Presets */}
        <div className="flex gap-2 overflow-x-auto pb-2 no-scrollbar">
          {PRESET_MESSAGES.map((msg) => (
            <button
              key={msg}
              onClick={() => handleSendMessage(msg)}
              className="whitespace-nowrap px-3 py-1.5 bg-gray-50 hover:bg-primary/10 hover:text-primary rounded-full text-[10px] font-bold border border-gray-100 transition-all"
            >
              {msg}
            </button>
          ))}
        </div>

        <div className="flex gap-2">
          <input
            type="text"
            value={newMessage}
            onChange={(e) => setNewMessage(e.target.value)}
            onKeyPress={(e) => e.key === 'Enter' && handleSendMessage(newMessage)}
            placeholder="Mesajınızı yazın..."
            className="flex-1 bg-gray-50 border-none rounded-xl px-4 py-3 text-sm focus:ring-2 focus:ring-primary/20"
          />
          <Button 
            onClick={() => handleSendMessage(newMessage)}
            className="rounded-xl w-12 h-12 p-0"
          >
            <Send size={20} />
          </Button>
        </div>
      </div>
    </div>
  );
}
