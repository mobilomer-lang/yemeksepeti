import React from 'react';
import { Star, Clock, MapPin } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Restaurant } from '../types';

interface Props {
  restaurant: Restaurant;
}

const RestaurantCard: React.FC<Props> = ({ restaurant }) => {
  return (
    <Link
      to={`/restaurant/${restaurant.id}`}
      className="group block overflow-hidden rounded-2xl bg-white shadow-sm transition-all hover:shadow-md"
    >
      <div className="relative aspect-[16/9] overflow-hidden">
        <img
          src={restaurant.image_url}
          alt={restaurant.name}
          className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-110"
          referrerPolicy="no-referrer"
        />
        <div className="absolute right-3 top-3 flex items-center gap-1 rounded-full bg-white/90 px-2 py-1 text-xs font-bold text-gray-900 backdrop-blur-sm">
          <Star size={14} className="fill-yellow-400 text-yellow-400" />
          {restaurant.rating}
        </div>
      </div>
      <div className="p-4">
        <h3 className="text-lg font-bold text-gray-900">{restaurant.name}</h3>
        <p className="mt-1 text-sm text-gray-500 line-clamp-1">{restaurant.description}</p>
        <div className="mt-3 flex items-center gap-4 text-xs font-medium text-gray-600">
          <div className="flex items-center gap-1">
            <Clock size={14} />
            {restaurant.delivery_time}
          </div>
          <div className="flex items-center gap-1">
            <MapPin size={14} />
            {restaurant.cuisine_type}
          </div>
          <div className="ml-auto font-bold text-primary">
            Min. {restaurant.min_order_amount} ₺
          </div>
        </div>
      </div>
    </Link>
  );
};

export default RestaurantCard;
