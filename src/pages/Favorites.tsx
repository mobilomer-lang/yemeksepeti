import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { ChevronLeft, Heart, Star, Clock, ShoppingBag } from 'lucide-react';
import { useAppContext } from '../AppContext';
import { motion, AnimatePresence } from 'motion/react';
import { toast } from 'sonner';

export default function Favorites() {
  const navigate = useNavigate();
  const { token, addToCart } = useAppContext();
  const [favorites, setFavorites] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchFavorites();
  }, [token]);

  const fetchFavorites = async () => {
    try {
      const res = await fetch('/api/favorites', {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (res.ok) setFavorites(await res.json());
    } catch (e) {
      toast.error('Favoriler yüklenemedi');
    } finally {
      setLoading(false);
    }
  };

  const removeFavorite = async (restaurantId: number) => {
    try {
      const res = await fetch('/api/favorites', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ restaurantId })
      });
      if (res.ok) {
        setFavorites(favorites.filter(f => f.id !== restaurantId));
        toast.success('Favorilerden çıkarıldı');
      }
    } catch (e) {
      toast.error('İşlem başarısız');
    }
  };

  if (loading) {
    return (
      <div className="flex h-96 items-center justify-center">
        <div className="h-12 w-12 animate-spin rounded-full border-4 border-primary border-t-transparent" />
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto p-4 space-y-6 pb-24">
      <div className="flex items-center gap-4">
        <button onClick={() => navigate(-1)} className="p-2 hover:bg-gray-100 rounded-full transition-colors">
          <ChevronLeft size={24} />
        </button>
        <h1 className="text-2xl font-bold">Favorilerim</h1>
      </div>

      {favorites.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 text-center text-gray-400">
          <Heart size={64} className="mb-4 opacity-20" />
          <p className="font-medium">Henüz favori restoranınız bulunmuyor.</p>
          <button 
            onClick={() => navigate('/')}
            className="mt-4 text-primary font-bold hover:underline"
          >
            Restoranları Keşfet
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <AnimatePresence>
            {favorites.map((restaurant) => (
              <motion.div
                key={restaurant.id}
                layout
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.9 }}
                className="bg-white rounded-3xl overflow-hidden shadow-sm border border-gray-100 group"
              >
                <div className="relative h-40">
                  <img
                    src={restaurant.image_url}
                    alt={restaurant.name}
                    className="w-full h-full object-cover transition-transform group-hover:scale-105"
                    referrerPolicy="no-referrer"
                  />
                  <button 
                    onClick={() => removeFavorite(restaurant.id)}
                    className="absolute top-3 right-3 p-2 bg-white/90 backdrop-blur-sm rounded-full text-accent shadow-sm"
                  >
                    <Heart size={20} fill="currentColor" />
                  </button>
                </div>
                <div className="p-4 space-y-3">
                  <div className="flex justify-between items-start">
                    <div>
                      <h3 className="font-bold text-lg text-gray-900">{restaurant.name}</h3>
                      <p className="text-xs text-gray-500">{restaurant.cuisine_type}</p>
                    </div>
                    <div className="flex items-center gap-1 bg-primary/10 text-primary px-2 py-1 rounded-lg text-xs font-bold">
                      <Star size={14} fill="currentColor" />
                      {restaurant.rating?.toFixed(1) || 'Yeni'}
                    </div>
                  </div>
                  <div className="flex items-center gap-4 text-[10px] font-bold text-gray-400 uppercase tracking-wider">
                    <div className="flex items-center gap-1">
                      <Clock size={14} />
                      {restaurant.delivery_time_minutes} DK
                    </div>
                    <div className="flex items-center gap-1">
                      <ShoppingBag size={14} />
                      {restaurant.min_order_amount} TL MIN
                    </div>
                  </div>
                  <button 
                    onClick={() => navigate(`/restaurant/${restaurant.id}`)}
                    className="w-full py-3 bg-primary text-white font-bold rounded-xl hover:bg-primary/90 transition-colors"
                  >
                    Sipariş Ver
                  </button>
                </div>
              </motion.div>
            ))}
          </AnimatePresence>
        </div>
      )}
    </div>
  );
}
