import React, { useState } from 'react';
import { Search as SearchIcon, ChevronLeft, Star, Clock } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'motion/react';

const Search: React.FC = () => {
  const [query, setQuery] = useState('');
  const navigate = useNavigate();

  const popularSearches = ['Burger', 'Pizza', 'Sushi', 'Kebap', 'Tatlı', 'Döner'];

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-4">
        <button
          onClick={() => navigate(-1)}
          className="flex h-10 w-10 items-center justify-center rounded-full bg-white text-gray-900 shadow-sm"
        >
          <ChevronLeft size={24} />
        </button>
        <div className="relative flex-1">
          <SearchIcon className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={20} />
          <input
            autoFocus
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Restoran veya yemek ara..."
            className="w-full rounded-2xl border-none bg-white py-3 pl-10 pr-4 text-sm shadow-sm outline-none ring-red-500 focus:ring-2"
          />
        </div>
      </div>

      {!query ? (
        <div className="space-y-6">
          <div>
            <h2 className="text-sm font-bold uppercase tracking-wider text-gray-400">Popüler Aramalar</h2>
            <div className="mt-4 flex flex-wrap gap-2">
              {popularSearches.map((tag) => (
                <button
                  key={tag}
                  onClick={() => setQuery(tag)}
                  className="rounded-full bg-white px-4 py-2 text-sm font-medium text-gray-600 shadow-sm hover:bg-gray-50 active:scale-95"
                >
                  {tag}
                </button>
              ))}
            </div>
          </div>

          <div className="rounded-3xl bg-red-50 p-6">
            <h3 className="text-lg font-bold text-red-900">Aç mısın?</h3>
            <p className="mt-1 text-sm text-red-700">En sevdiğin lezzetleri hemen bul ve sipariş ver.</p>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          <h2 className="text-sm font-bold uppercase tracking-wider text-gray-400">Sonuçlar</h2>
          <div className="flex flex-col items-center justify-center py-20 text-center">
            <div className="mb-4 flex h-20 w-20 items-center justify-center rounded-full bg-gray-100 text-gray-400">
              <SearchIcon size={40} />
            </div>
            <p className="text-gray-500">"{query}" için sonuç bulunamadı.</p>
          </div>
        </div>
      )}
    </div>
  );
};

export default Search;
