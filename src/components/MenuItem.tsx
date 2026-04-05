import React, { useState } from 'react';
import { Plus, Minus } from 'lucide-react';
import { MenuItem as MenuItemType } from '../types';
import { useAppContext } from '../AppContext';
import { motion } from 'motion/react';
import OptionModal from './OptionModal';

interface Props {
  item: MenuItemType;
}

const MenuItem: React.FC<Props> = ({ item }) => {
  const { cart, addToCart, updateQuantity } = useAppContext();
  const [isModalOpen, setIsModalOpen] = useState(false);
  
  const hasOptions = item.option_groups && item.option_groups.length > 0;
  const cartItem = !hasOptions ? cart.find((i) => i.id === item.id) : null;

  const handleAdd = () => {
    if (hasOptions) {
      setIsModalOpen(true);
    } else {
      addToCart({ ...item, quantity: 1 });
    }
  };

  return (
    <>
      <div className="flex items-center gap-4 rounded-2xl bg-white p-3 shadow-sm transition-all hover:shadow-md">
        <div className="h-24 w-24 flex-shrink-0 overflow-hidden rounded-xl">
          <img
            src={item.image_url}
            alt={item.name}
            className="h-full w-full object-cover"
            referrerPolicy="no-referrer"
          />
        </div>
        <div className="flex flex-1 flex-col justify-between py-1">
          <div>
            <h4 className="font-bold text-gray-900">{item.name}</h4>
            <p className="mt-1 text-xs text-gray-500 line-clamp-2">{item.description}</p>
            {item.stock_quantity !== undefined && item.stock_quantity <= 10 && (
              <p className={`text-[10px] font-bold mt-1 ${item.stock_quantity === 0 ? 'text-red-500' : 'text-orange-500'}`}>
                {item.stock_quantity === 0 ? 'Tükendi' : `Son ${item.stock_quantity} adet!`}
              </p>
            )}
          </div>
          <div className="mt-2 flex items-center justify-between">
            <span className="font-bold text-primary">{item.price} ₺</span>
            
            {item.stock_quantity === 0 ? (
              <span className="text-[10px] font-bold text-gray-400 bg-gray-100 px-2 py-1 rounded-full">TÜKENDİ</span>
            ) : cartItem ? (
              <div className="flex items-center gap-3 rounded-full bg-primary/10 px-2 py-1 text-primary">
                <button
                  onClick={() => updateQuantity(item.id, -1)}
                  className="flex h-6 w-6 items-center justify-center rounded-full bg-white shadow-sm"
                >
                  <Minus size={14} />
                </button>
                <span className="text-xs font-bold">{cartItem.quantity}</span>
                <button
                  onClick={() => updateQuantity(item.id, 1)}
                  className="flex h-6 w-6 items-center justify-center rounded-full bg-primary text-white shadow-sm"
                >
                  <Plus size={14} />
                </button>
              </div>
            ) : (
              <button
                onClick={handleAdd}
                className="flex h-8 w-8 items-center justify-center rounded-full bg-primary text-white shadow-md transition-transform active:scale-90"
              >
                <Plus size={18} />
              </button>
            )}
          </div>
        </div>
      </div>

      <OptionModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        item={item}
        onConfirm={(selectedOptions, totalPrice) => {
          addToCart({
            ...item,
            price: totalPrice,
            quantity: 1,
            selectedOptions
          });
        }}
      />
    </>
  );
};

export default MenuItem;
