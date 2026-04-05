import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { ChevronLeft, Star, Clock, Info, Heart, MapPin, AlertCircle } from 'lucide-react';
import MenuItem from '../components/MenuItem';
import { MenuItem as MenuItemType, Restaurant, ServiceZone } from '../types';
import { motion } from 'motion/react';
import { useAppContext } from '../AppContext';
import { isPointInPolygon, isPointInCircle, calculatePolygonArea } from '../lib/geoUtils';

const RestaurantDetail: React.FC = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAppContext();
  const [selectedCategory, setSelectedCategory] = useState('Öne Çıkanlar');
  const [restaurant, setRestaurant] = useState<Restaurant | null>(null);
  const [menuItems, setMenuItems] = useState<MenuItemType[]>([]);
  const [categories, setCategories] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeZone, setActiveZone] = useState<ServiceZone | null>(null);
  const [outOfServiceArea, setOutOfServiceArea] = useState(false);

  useEffect(() => {
    if (!id) return;
    fetch(`/api/restaurants/${id}`)
      .then(res => res.json())
      .then(data => {
        setRestaurant(data);
        if (data.menuItems) setMenuItems(data.menuItems);
        if (data.categories) {
          const catNames = data.categories.map((c: any) => c.name);
          setCategories(catNames.length > 0 ? catNames : ['Öne Çıkanlar']);
          if (catNames.length > 0) setSelectedCategory(catNames[0]);
        }

        // Check service zones
        if (user?.latitude && user?.longitude && data.service_zones) {
          try {
            const zones: ServiceZone[] = JSON.parse(data.service_zones);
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
              // If multiple zones, pick the one with lowest delivery fee
              // If delivery fees are equal, pick the one with smallest area
              const bestZone = matchingZones.reduce((prev, curr) => {
                if (curr.delivery_fee < prev.delivery_fee) return curr;
                if (curr.delivery_fee > prev.delivery_fee) return prev;
                
                // Fees are equal, check area
                const getArea = (z: ServiceZone) => {
                  if (z.type === 'circle') return Math.PI * Math.pow(z.radius || 0, 2);
                  if (z.type === 'polygon' && z.path) return calculatePolygonArea(z.path);
                  return Infinity;
                };
                return getArea(curr) < getArea(prev) ? curr : prev;
              });
              setActiveZone(bestZone);
              setOutOfServiceArea(false);
            } else {
              setOutOfServiceArea(true);
            }
          } catch (e) {
            console.error("Error parsing service zones", e);
          }
        }
      })
      .catch(console.error)
      .finally(() => setLoading(false));
  }, [id, user?.latitude, user?.longitude]);

  if (loading) {
    return (
      <div className="flex h-96 items-center justify-center">
        <div className="h-12 w-12 animate-spin rounded-full border-4 border-primary border-t-transparent" />
      </div>
    );
  }

  if (!restaurant) {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-center">
        <h2 className="text-xl font-bold text-gray-900">Restoran Bulunamadı</h2>
        <button onClick={() => navigate('/')} className="mt-4 text-primary font-bold">Geri Dön</button>
      </div>
    );
  }

  const filteredMenuItems = menuItems.filter(item => {
    if (!item.is_available) return false;
    
    // Check hourly availability
    if (item.available_hours) {
      try {
        const hours = JSON.parse(item.available_hours);
        const now = new Date();
        const currentHour = now.getHours();
        const currentDay = now.getDay(); // 0-6 (Sun-Sat)
        
        const dayMap: Record<number, string> = { 0: 'sun', 1: 'mon', 2: 'tue', 3: 'wed', 4: 'thu', 5: 'fri', 6: 'sat' };
        const dayKey = dayMap[currentDay];
        
        if (hours[dayKey]) {
          const { start, end } = hours[dayKey];
          const startHour = parseInt(start.split(':')[0]);
          const endHour = parseInt(end.split(':')[0]);
          if (currentHour < startHour || currentHour >= endHour) return false;
        }
      } catch (e) {
        console.error("Error parsing available hours", e);
      }
    }

    if (selectedCategory === 'Öne Çıkanlar' && categories.length === 1) return true;
    const cat = (restaurant as any).categories?.find((c: any) => c.name === selectedCategory);
    return cat ? item.category_id === cat.id : true;
  });

  return (
    <div className="-mx-4 -mt-4 space-y-6 pb-24 max-w-7xl mx-auto">
      {/* Hero Image */}
      <div className="relative h-64 md:h-96 w-full overflow-hidden md:rounded-b-3xl">
        <img
          src={restaurant.image_url}
          alt={restaurant.name}
          className="h-full w-full object-cover"
          referrerPolicy="no-referrer"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/70 to-transparent" />
        
        <button
          onClick={() => navigate(-1)}
          className="absolute left-4 top-4 flex h-10 w-10 items-center justify-center rounded-full bg-white/20 text-white backdrop-blur-md hover:bg-white/30 transition-colors"
        >
          <ChevronLeft size={24} />
        </button>
        
        <button className="absolute right-4 top-4 flex h-10 w-10 items-center justify-center rounded-full bg-white/20 text-white backdrop-blur-md hover:bg-white/30 transition-colors">
          <Heart size={20} />
        </button>

        <div className="absolute bottom-6 left-6 right-6 text-white">
          <h1 className="text-3xl font-bold md:text-5xl">{restaurant.name}</h1>
          <div className="mt-2 flex flex-wrap items-center gap-4 md:gap-6 text-sm md:text-base font-medium opacity-90">
            <div className="flex items-center gap-1">
              <Star size={18} className="fill-yellow-400 text-yellow-400" />
              {restaurant.rating}
            </div>
            <div className="flex items-center gap-1">
              <Clock size={18} />
              {activeZone 
                ? `${activeZone.delivery_time_minutes + (restaurant.is_busy ? 20 : 0)} dk` 
                : restaurant.delivery_time}
              {restaurant.is_busy && (
                <span className="ml-1 text-[10px] bg-red-500 text-white px-1.5 py-0.5 rounded-full animate-pulse">
                  YOĞUN
                </span>
              )}
            </div>
            <div className="flex items-center gap-1">
              <MapPin size={18} />
              {activeZone ? `Teslimat: ₺${activeZone.delivery_fee}` : 'Teslimat Ücreti'}
            </div>
            {activeZone && (
              <div className="flex items-center gap-1">
                <Info size={18} />
                Min: ₺{activeZone.min_order_amount}
              </div>
            )}
          </div>
        </div>
      </div>

      {outOfServiceArea && (
        <div className="mx-4 bg-red-50 border border-red-100 p-4 rounded-2xl flex items-center gap-3 text-red-600">
          <AlertCircle className="w-5 h-5 flex-shrink-0" />
          <p className="text-sm font-bold">Üzgünüz, bu restoran şu anki konumunuza hizmet vermiyor.</p>
        </div>
      )}

      {/* Menu Content */}
      <div className="px-4">
        <div className="flex gap-4 overflow-x-auto pb-4 scrollbar-hide">
          {categories.map((cat) => (
            <button
              key={cat}
              onClick={() => setSelectedCategory(cat)}
              className={`whitespace-nowrap rounded-full px-6 py-2 text-sm font-bold transition-all ${
                selectedCategory === cat
                  ? 'bg-primary text-white shadow-md'
                  : 'bg-white text-gray-500 hover:bg-gray-50'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        <div className="mt-4 space-y-4">
          <h2 className="text-xl font-bold text-gray-900">{selectedCategory}</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredMenuItems.map((item, index) => (
              <motion.div
                key={item.id}
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: index * 0.1 }}
              >
                <MenuItem item={item} />
              </motion.div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

export default RestaurantDetail;
