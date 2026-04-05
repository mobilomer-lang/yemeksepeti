import React, { useState, useEffect, useRef } from 'react';
import { useAppContext } from '../AppContext';
import { SupportTicket, SupportMessage } from '../types';
import { motion, AnimatePresence } from 'motion/react';
import { Send, MessageSquare, Plus, ChevronRight, Bot, User as UserIcon } from 'lucide-react';
import { toast } from 'sonner';

export default function Support() {
  const { user } = useAppContext();
  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  const [selectedTicket, setSelectedTicket] = useState<SupportTicket | null>(null);
  const [messages, setMessages] = useState<SupportMessage[]>([]);
  const [newMessage, setNewMessage] = useState('');
  const [subject, setSubject] = useState('');
  const [isCreating, setIsCreating] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (user) {
      fetchTickets();
    }
  }, [user]);

  useEffect(() => {
    if (selectedTicket) {
      fetchMessages(selectedTicket.id);
    }
  }, [selectedTicket]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const fetchTickets = async () => {
    try {
      const res = await fetch('/api/support/tickets', {
        headers: { 'Authorization': `Bearer ${localStorage.getItem('kupa_token')}` }
      });
      if (res.ok) {
        const data = await res.json();
        setTickets(data);
      }
    } catch (e) {
      console.error('Failed to fetch tickets:', e);
    }
  };

  const fetchMessages = async (ticketId: string) => {
    try {
      const res = await fetch(`/api/support/tickets/${ticketId}/messages`, {
        headers: { 'Authorization': `Bearer ${localStorage.getItem('kupa_token')}` }
      });
      if (res.ok) {
        const data = await res.json();
        setMessages(data);
      }
    } catch (e) {
      console.error('Failed to fetch messages:', e);
    }
  };

  const handleCreateTicket = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!subject || !newMessage) return;
    setIsLoading(true);
    try {
      const res = await fetch('/api/support/tickets', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('kupa_token')}`
        },
        body: JSON.stringify({ subject, message: newMessage })
      });
      if (res.ok) {
        const data = await res.json();
        toast.success('Destek talebi oluşturuldu');
        setSubject('');
        setNewMessage('');
        setIsCreating(false);
        fetchTickets();
      }
    } catch (e) {
      toast.error('Talep oluşturulamadı');
    } finally {
      setIsLoading(false);
    }
  };

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMessage || !selectedTicket) return;
    
    const tempMsg: SupportMessage = {
      id: Math.random().toString(),
      ticket_id: selectedTicket.id,
      sender_id: user?.id || '',
      message: newMessage,
      is_bot: false,
      created_at: new Date().toISOString()
    };
    setMessages([...messages, tempMsg]);
    setNewMessage('');

    try {
      const res = await fetch(`/api/support/tickets/${selectedTicket.id}/messages`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('kupa_token')}`
        },
        body: JSON.stringify({ message: newMessage })
      });
      if (res.ok) {
        fetchMessages(selectedTicket.id);
      }
    } catch (e) {
      toast.error('Mesaj gönderilemedi');
    }
  };

  if (!user) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] p-4 text-center">
        <MessageSquare className="w-16 h-16 text-gray-300 mb-4" />
        <h2 className="text-xl font-semibold mb-2">Giriş Yapmalısınız</h2>
        <p className="text-gray-500 mb-6">Destek talebi oluşturmak için lütfen giriş yapın.</p>
        <button onClick={() => window.location.href = '/auth'} className="px-6 py-2 bg-rose-600 text-white rounded-full font-medium">Giriş Yap</button>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto p-4">
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold">Canlı Destek</h1>
        {!isCreating && (
          <button 
            onClick={() => { setIsCreating(true); setSelectedTicket(null); }}
            className="flex items-center gap-2 px-4 py-2 bg-rose-600 text-white rounded-full text-sm font-medium"
          >
            <Plus className="w-4 h-4" /> Yeni Talep
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* Ticket List */}
        <div className={`md:block ${selectedTicket || isCreating ? 'hidden' : 'block'}`}>
          <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
            <div className="p-4 border-b border-gray-100 font-medium text-gray-500 text-sm">Taleplerim</div>
            <div className="divide-y divide-gray-50">
              {tickets.length === 0 ? (
                <div className="p-8 text-center text-gray-400 text-sm">Henüz bir talebiniz yok.</div>
              ) : (
                tickets.map((ticket) => (
                  <button
                    key={ticket.id}
                    onClick={() => { setSelectedTicket(ticket); setIsCreating(false); }}
                    className={`w-full p-4 text-left hover:bg-gray-50 transition-colors flex items-center justify-between ${selectedTicket?.id === ticket.id ? 'bg-rose-50' : ''}`}
                  >
                    <div>
                      <div className="font-medium text-gray-900 truncate max-w-[150px]">{ticket.subject}</div>
                      <div className="text-xs text-gray-500 mt-1">{new Date(ticket.created_at).toLocaleDateString('tr-TR')}</div>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${ticket.status === 'open' ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-500'}`}>
                        {ticket.status === 'open' ? 'Açık' : 'Kapalı'}
                      </span>
                      <ChevronRight className="w-4 h-4 text-gray-300" />
                    </div>
                  </button>
                ))
              )}
            </div>
          </div>
        </div>

        {/* Chat Area */}
        <div className="md:col-span-2">
          {isCreating ? (
            <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6">
              <h2 className="text-lg font-bold mb-4">Yeni Destek Talebi</h2>
              <form onSubmit={handleCreateTicket} className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Konu</label>
                  <input
                    type="text"
                    value={subject}
                    onChange={(e) => setSubject(e.target.value)}
                    placeholder="Örn: Siparişim gelmedi"
                    className="w-full px-4 py-2 rounded-xl border border-gray-200 focus:ring-2 focus:ring-rose-500 focus:border-transparent outline-none"
                    required
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Mesajınız</label>
                  <textarea
                    value={newMessage}
                    onChange={(e) => setNewMessage(e.target.value)}
                    placeholder="Lütfen sorununuzu detaylıca açıklayın..."
                    className="w-full px-4 py-2 rounded-xl border border-gray-200 focus:ring-2 focus:ring-rose-500 focus:border-transparent outline-none min-h-[120px]"
                    required
                  />
                </div>
                <div className="flex gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setIsCreating(false)}
                    className="flex-1 px-4 py-2 border border-gray-200 text-gray-600 rounded-xl font-medium"
                  >
                    Vazgeç
                  </button>
                  <button
                    type="submit"
                    disabled={isLoading}
                    className="flex-1 px-4 py-2 bg-rose-600 text-white rounded-xl font-medium disabled:opacity-50"
                  >
                    {isLoading ? 'Gönderiliyor...' : 'Talebi Oluştur'}
                  </button>
                </div>
              </form>
            </motion.div>
          ) : selectedTicket ? (
            <div className="bg-white rounded-2xl shadow-sm border border-gray-100 flex flex-col h-[600px]">
              <div className="p-4 border-b border-gray-100 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <button onClick={() => setSelectedTicket(null)} className="md:hidden p-1 -ml-1"><ChevronRight className="w-5 h-5 rotate-180" /></button>
                  <div>
                    <div className="font-bold text-gray-900">{selectedTicket.subject}</div>
                    <div className="text-xs text-gray-500">Talep ID: {selectedTicket.id}</div>
                  </div>
                </div>
                <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${selectedTicket.status === 'open' ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-500'}`}>
                  {selectedTicket.status === 'open' ? 'Açık' : 'Kapalı'}
                </span>
              </div>

              <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-gray-50/50">
                {messages.map((msg) => (
                  <div key={msg.id} className={`flex ${msg.sender_id === user.id ? 'justify-end' : 'justify-start'}`}>
                    <div className={`flex gap-2 max-w-[80%] ${msg.sender_id === user.id ? 'flex-row-reverse' : 'flex-row'}`}>
                      <div className={`w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 ${msg.is_bot ? 'bg-rose-100 text-rose-600' : 'bg-gray-200 text-gray-600'}`}>
                        {msg.is_bot ? <Bot className="w-4 h-4" /> : <UserIcon className="w-4 h-4" />}
                      </div>
                      <div className={`p-3 rounded-2xl text-sm ${msg.sender_id === user.id ? 'bg-rose-600 text-white rounded-tr-none' : 'bg-white text-gray-800 border border-gray-100 rounded-tl-none shadow-sm'}`}>
                        {msg.message}
                        <div className={`text-[10px] mt-1 ${msg.sender_id === user.id ? 'text-rose-100' : 'text-gray-400'}`}>
                          {new Date(msg.created_at).toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' })}
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
                <div ref={messagesEndRef} />
              </div>

              <div className="p-4 border-t border-gray-100">
                <form onSubmit={handleSendMessage} className="flex gap-2">
                  <input
                    type="text"
                    value={newMessage}
                    onChange={(e) => setNewMessage(e.target.value)}
                    placeholder="Mesajınızı yazın..."
                    className="flex-1 px-4 py-2 rounded-xl border border-gray-200 focus:ring-2 focus:ring-rose-500 focus:border-transparent outline-none"
                    disabled={selectedTicket.status === 'closed'}
                  />
                  <button
                    type="submit"
                    disabled={!newMessage || selectedTicket.status === 'closed'}
                    className="p-2 bg-rose-600 text-white rounded-xl disabled:opacity-50"
                  >
                    <Send className="w-5 h-5" />
                  </button>
                </form>
              </div>
            </div>
          ) : (
            <div className="bg-white rounded-2xl shadow-sm border border-gray-100 h-[600px] flex flex-col items-center justify-center text-center p-8">
              <div className="w-20 h-20 bg-gray-50 rounded-full flex items-center justify-center mb-4">
                <MessageSquare className="w-10 h-10 text-gray-300" />
              </div>
              <h3 className="text-lg font-bold text-gray-900">Destek Merkezi</h3>
              <p className="text-gray-500 text-sm mt-2 max-w-xs">
                Bir sorun mu yaşıyorsunuz? Mevcut bir talebinizi seçin veya yeni bir talep oluşturun.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
