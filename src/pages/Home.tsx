import React, { useState, useEffect } from 'react';
import RestaurantCard from '../components/RestaurantCard';
import { Restaurant, User } from '../types';
import { motion } from 'motion/react';
import { Tag, Store, Zap, MapPin, Search as SearchIcon, X } from 'lucide-react';
import { useAppContext } from '../AppContext';
import { MapContainer, TileLayer, Marker, useMapEvents } from 'react-leaflet';
import { toast } from 'sonner';

function MapEventsHandler({ setPosition }: { setPosition: (pos: [number, number]) => void }) {
  useMapEvents({
    click(e) {
      setPosition([e.latlng.lat, e.latlng.lng]);
    },
  });
  return null;
}

function LocationPicker({ onSelect, initialPos }: { onSelect: (lat: number, lng: number, address: string) => void, initialPos: [number, number] }) {
  const [position, setPosition] = useState<[number, number]>(initialPos);

  const handleConfirm = async () => {
    try {
      const res = await fetch(`https://nominatim.openstreetmap.org/reverse?format=json&lat=${position[0]}&lon=${position[1]}`);
      const data = await res.json();
      onSelect(position[0], position[1], data.display_name || "Seçilen Konum");
    } catch (e) {
      onSelect(position[0], position[1], "Seçilen Konum");
    }
  };

  return (
    <div className="space-y-4">
      <div className="h-[300px] rounded-xl overflow-hidden border">
        <MapContainer center={position} zoom={13} style={{ height: '100%', width: '100%' }}>
          <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
          <Marker position={position} />
          <MapEventsHandler setPosition={setPosition} />
        </MapContainer>
      </div>
      <button
        onClick={handleConfirm}
        className="w-full bg-primary text-white py-3 rounded-xl font-bold shadow-lg shadow-primary/20"
      >
        Konumu Onayla
      </button>
    </div>
  );
}

const CATEGORIES = [
  { id: 'all', name: 'Tümü', icon: '🍽️' },
  { id: 'burger', name: 'Burger', icon: '🍔' },
  { id: 'pizza', name: 'Pizza', icon: '🍕' },
  { id: 'kebab', name: 'Kebap', icon: '🥙' },
  { id: 'sushi', name: 'Sushi', icon: '🍣' },
  { id: 'dessert', name: 'Tatlı', icon: '🍰' },
  { id: 'drinks', name: 'İçecek', icon: '🥤' },
];

const Home: React.FC = () => {
  const { user, setUser } = useAppContext();
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [restaurants, setRestaurants] = useState<Restaurant[]>([]);
  const [loading, setLoading] = useState(true);
  const [showMapModal, setShowMapModal] = useState(false);
  const [activeFilter, setActiveFilter] = useState<'all' | 'firsat' | 'market' | 'hizli'>('all');

  useEffect(() => {
    const url = user?.latitude && user?.longitude 
      ? `/api/restaurants?lat=${user.latitude}&lng=${user.longitude}`
      : '/api/restaurants';
      
    fetch(url)
      .then(res => res.json())
      .then(data => {
        if (Array.isArray(data)) {
          setRestaurants(data);
        }
      })
      .catch(console.error)
      .finally(() => setLoading(false));
  }, [user?.latitude, user?.longitude]);

  const handleAddressSelect = async (lat: number, lng: number, address: string) => {
    try {
      const res = await fetch('/api/user/update-address', {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        },
        body: JSON.stringify({ latitude: lat, longitude: lng, address })
      });
      if (res.ok) {
        const updatedUser = await res.json();
        setUser(updatedUser);
        setShowMapModal(false);
        toast.success("Adresiniz güncellendi");
      }
    } catch (e) {
      toast.error("Adres güncellenirken hata oluştu");
    }
  };

  const isPointInPolygon = (point: [number, number], polygon: [number, number][]) => {
    let x = point[0], y = point[1];
    let inside = false;
    for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
      let xi = polygon[i][0], yi = polygon[i][1];
      let xj = polygon[j][0], yj = polygon[j][1];
      let intersect = ((yi > y) !== (yj > y)) && (x < (xj - xi) * (y - yi) / (yj - yi) + xi);
      if (intersect) inside = !inside;
    }
    return inside;
  };

  const filteredRestaurants = restaurants.filter((res) => {
    // Location Filter: Only show restaurants that deliver to user's location
    if (user?.latitude && user?.longitude && res.service_zones) {
      try {
        const zones = JSON.parse(res.service_zones);
        const isDeliverable = zones.some((zone: any) => {
          if (zone.type === 'circle') {
            const dist = Math.sqrt(Math.pow(user.latitude - zone.center[0], 2) + Math.pow(user.longitude - zone.center[1], 2));
            // Rough conversion: 1 degree latitude is ~111km. 
            // Leaflet circle radius is in meters.
            const distInMeters = dist * 111320; 
            return distInMeters <= zone.radius;
          } else if (zone.type === 'polygon') {
            return isPointInPolygon([user.latitude, user.longitude], zone.latlngs);
          }
          return false;
        });
        if (!isDeliverable) return false;
      } catch (e) {
        console.error("Error parsing service zones for filtering", e);
      }
    }

    if (activeFilter === 'market' && res.business_type !== 'market') return false;
    if (activeFilter === 'firsat' && res.rating < 4.5) return false; // Mock logic for deals
    if (activeFilter === 'hizli' && parseInt(res.delivery_time) > 30) return false; // Mock logic for fast delivery
    if (activeFilter === 'all' && res.business_type === 'market') return false; // Default home shows restaurants

    if (selectedCategory === 'all') return true;
    
    const categoryMap: { [key: string]: string } = {
      burger: 'Burger',
      pizza: 'İtalyan',
      sushi: 'Uzak Doğu',
      tatli: 'Tatlı',
      icecek: 'İçecek',
      kebap: 'Kebap',
      'ev-yemekleri': 'Ev Yemekleri',
    };

    return res.cuisine_type === categoryMap[selectedCategory];
  });

  if (loading) {
    return (
      <div className="flex h-96 items-center justify-center">
        <div className="h-12 w-12 animate-spin rounded-full border-4 border-primary border-t-transparent" />
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* Location Banner */}
      <div 
        onClick={() => setShowMapModal(true)}
        className="rounded-2xl bg-primary/90 p-4 text-white shadow-lg cursor-pointer hover:bg-primary transition-colors"
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="bg-white/20 p-2 rounded-xl">
              <MapPin size={20} />
            </div>
            <div>
              <p className="text-xs opacity-80">Teslimat Adresi</p>
              <p className="font-bold truncate max-w-[200px] sm:max-w-md">
                {user?.address || 'Adresinizi ekleyin'}
              </p>
            </div>
          </div>
          <div className="rounded-lg bg-white/20 px-2 py-1 text-xs font-bold">
            Değiştir
          </div>
        </div>
      </div>

      {/* Main Action Buttons */}
      <div className="bg-white rounded-[2rem] p-8 shadow-xl shadow-gray-100/50 border border-gray-50 flex justify-around items-center gap-4">
        <button 
          onClick={() => setActiveFilter(activeFilter === 'firsat' ? 'all' : 'firsat')}
          className="flex flex-col items-center gap-3 group relative"
        >
          <div className={`w-20 h-20 rounded-3xl flex items-center justify-center transition-all duration-500 shadow-lg ${
            activeFilter === 'firsat' 
              ? 'bg-gradient-to-br from-orange-400 to-red-500 scale-110 rotate-3 shadow-red-200' 
              : 'bg-orange-50 hover:bg-orange-100'
          }`}>
            <span className="text-4xl filter drop-shadow-md group-hover:scale-110 transition-transform duration-300">🎁</span>
          </div>
          <span className={`text-xs font-black transition-colors ${activeFilter === 'firsat' ? 'text-red-500' : 'text-gray-600'}`}>Fırsatlar</span>
          {activeFilter === 'firsat' && (
            <motion.div layoutId="activeFilterDot" className="absolute -bottom-3 w-1.5 h-1.5 rounded-full bg-red-500" />
          )}
        </button>

        <button 
          onClick={() => setActiveFilter(activeFilter === 'market' ? 'all' : 'market')}
          className="flex flex-col items-center gap-3 group relative"
        >
          <div className={`w-20 h-20 rounded-3xl flex items-center justify-center transition-all duration-500 shadow-lg ${
            activeFilter === 'market' 
              ? 'bg-gradient-to-br from-blue-400 to-indigo-600 scale-110 -rotate-3 shadow-blue-200' 
              : 'bg-blue-50 hover:bg-blue-100'
          }`}>
            <span className="text-4xl filter drop-shadow-md group-hover:scale-110 transition-transform duration-300">🛒</span>
          </div>
          <span className={`text-xs font-black transition-colors ${activeFilter === 'market' ? 'text-blue-600' : 'text-gray-600'}`}>Market</span>
          {activeFilter === 'market' && (
            <motion.div layoutId="activeFilterDot" className="absolute -bottom-3 w-1.5 h-1.5 rounded-full bg-blue-600" />
          )}
        </button>

        <button 
          onClick={() => setActiveFilter(activeFilter === 'hizli' ? 'all' : 'hizli')}
          className="flex flex-col items-center gap-3 group relative"
        >
          <div className={`w-20 h-20 rounded-3xl flex items-center justify-center transition-all duration-500 shadow-lg ${
            activeFilter === 'hizli' 
              ? 'bg-gradient-to-br from-yellow-400 to-orange-500 scale-110 rotate-6 shadow-yellow-200' 
              : 'bg-yellow-50 hover:bg-yellow-100'
          }`}>
            <span className="text-4xl filter drop-shadow-md group-hover:scale-110 transition-transform duration-300">🚀</span>
          </div>
          <span className={`text-xs font-black transition-colors ${activeFilter === 'hizli' ? 'text-orange-600' : 'text-gray-600'}`}>Hızlı Gelsin</span>
          {activeFilter === 'hizli' && (
            <motion.div layoutId="activeFilterDot" className="absolute -bottom-3 w-1.5 h-1.5 rounded-full bg-orange-500" />
          )}
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Promo Banner */}
        <div className="relative overflow-hidden rounded-2xl bg-secondary/10 p-6">
          <div className="relative z-10 max-w-[60%]">
            <h2 className="text-xl font-bold text-gray-900">Yegitsin Burger</h2>
            <p className="mt-1 text-sm text-primary font-medium">%25 İndirim Fırsatı</p>
            <button className="mt-4 rounded-full bg-primary px-4 py-2 text-xs font-bold text-white shadow-md hover:bg-primary/90 transition-colors">
              Hemen Sipariş Ver
            </button>
          </div>
          <img
            src="https://loremflickr.com/400/400/burger"
            alt="Promo"
            className="absolute -right-4 -top-4 h-40 w-40 rotate-12 rounded-full object-cover shadow-xl"
            referrerPolicy="no-referrer"
          />
        </div>

        {/* Second Promo Banner (for desktop) */}
        <div className="hidden md:block relative overflow-hidden rounded-2xl bg-accent/10 p-6">
          <div className="relative z-10 max-w-[60%]">
            <h2 className="text-xl font-bold text-gray-900">Pizza Venedik</h2>
            <p className="mt-1 text-sm text-accent font-medium">İkinci Pizzada %50 İndirim</p>
            <button className="mt-4 rounded-full bg-accent px-4 py-2 text-xs font-bold text-white shadow-md hover:bg-accent/90 transition-colors">
              Fırsatı Yakala
            </button>
          </div>
          <img
            src="https://loremflickr.com/400/400/pizza"
            alt="Promo"
            className="absolute -right-4 -top-4 h-40 w-40 -rotate-12 rounded-full object-cover shadow-xl"
            referrerPolicy="no-referrer"
          />
        </div>
      </div>

      {/* Categories */}
      <div className="flex gap-4 overflow-x-auto pb-2 scrollbar-hide">
        {CATEGORIES.map((cat) => (
          <button
            key={cat.id}
            onClick={() => setSelectedCategory(cat.id)}
            className={`flex flex-col items-center gap-2 rounded-2xl px-4 py-3 transition-all min-w-[80px] ${
              selectedCategory === cat.id
                ? 'bg-primary text-white shadow-md'
                : 'bg-white text-gray-600 hover:bg-gray-50'
            }`}
          >
            <span className="text-2xl">{cat.icon}</span>
            <span className="text-xs font-bold">{cat.name}</span>
          </button>
        ))}
      </div>

      {/* Restaurant List */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold text-gray-900">
            {activeFilter === 'market' ? 'Marketler' : selectedCategory === 'all' ? 'Haftanın Favorileri' : `${CATEGORIES.find(c => c.id === selectedCategory)?.name} Restoranları`}
          </h2>
          <button className="text-sm font-bold text-primary">Hepsini Gör</button>
        </div>
        
        {filteredRestaurants.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredRestaurants.map((res, index) => (
              <motion.div
                key={res.id}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: index * 0.1 }}
              >
                <RestaurantCard restaurant={res} />
              </motion.div>
            ))}
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center py-20 text-center bg-white rounded-3xl shadow-sm border border-gray-100">
            <div className="text-4xl mb-4">🔍</div>
            <h3 className="text-lg font-bold text-gray-900">Sonuç Bulunamadı</h3>
            <p className="text-gray-500 mt-2">Bu kriterlere uygun henüz işletme bulunmuyor.</p>
            <button 
              onClick={() => { setSelectedCategory('all'); setActiveFilter('all'); }}
              className="mt-6 text-primary font-bold hover:underline"
            >
              Tümünü Gör
            </button>
          </div>
        )}
      </div>

      {/* Map Modal */}
      {showMapModal && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
          <motion.div 
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            className="bg-white rounded-3xl w-full max-w-lg overflow-hidden shadow-2xl"
          >
            <div className="p-6 border-b flex justify-between items-center">
              <h3 className="text-xl font-bold">Adresinizi İşaretleyin</h3>
              <button onClick={() => setShowMapModal(false)} className="p-2 hover:bg-gray-100 rounded-full">
                <X size={24} />
              </button>
            </div>
            <div className="p-6">
              <LocationPicker 
                initialPos={[user?.latitude || 36.75, user?.longitude || 34.53]} 
                onSelect={handleAddressSelect} 
              />
            </div>
          </motion.div>
        </div>
      )}
    </div>
  );
};

export default Home;
