import React, { useState, useEffect } from 'react';
import { X, Check } from 'lucide-react';
import { MenuItem, MenuItemOption, MenuItemOptionGroup } from '../types';
import { motion, AnimatePresence } from 'motion/react';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  item: MenuItem;
  onConfirm: (selectedOptions: MenuItemOption[], totalPrice: number) => void;
}

const OptionModal: React.FC<Props> = ({ isOpen, onClose, item, onConfirm }) => {
  const [selectedOptions, setSelectedOptions] = useState<MenuItemOption[]>([]);
  const [totalPrice, setTotalPrice] = useState(item.price);

  useEffect(() => {
    if (isOpen) {
      // Initialize with required options if any (simple version)
      setSelectedOptions([]);
      setTotalPrice(item.price);
    }
  }, [isOpen, item]);

  const toggleOption = (group: MenuItemOptionGroup, option: MenuItemOption) => {
    setSelectedOptions((prev) => {
      const isSelected = prev.find((o) => o.id === option.id);
      let nextOptions = [...prev];

      if (isSelected) {
        nextOptions = nextOptions.filter((o) => o.id !== option.id);
      } else {
        // Check max selection for group
        const groupSelectedCount = prev.filter(o => group.options.some(go => go.id === o.id)).length;
        if (group.max_selection && groupSelectedCount >= group.max_selection) {
          // If max is 1, replace existing
          if (group.max_selection === 1) {
            nextOptions = nextOptions.filter(o => !group.options.some(go => go.id === o.id));
            nextOptions.push(option);
          } else {
            return prev; // Cannot add more
          }
        } else {
          nextOptions.push(option);
        }
      }

      // Recalculate total price
      const optionsPrice = nextOptions.reduce((acc, o) => acc + o.price, 0);
      setTotalPrice(item.price + optionsPrice);
      
      return nextOptions;
    });
  };

  const handleConfirm = () => {
    // Validate required groups
    for (const group of item.option_groups || []) {
      if (group.is_required) {
        const groupSelectedCount = selectedOptions.filter(o => group.options.some(go => go.id === o.id)).length;
        if (groupSelectedCount < (group.min_selection || 1)) {
          alert(`Lütfen ${group.name} seçiminizi yapın`);
          return;
        }
      }
    }
    onConfirm(selectedOptions, totalPrice);
    onClose();
  };

  if (!isOpen) return null;

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/60 backdrop-blur-sm">
        <motion.div
          initial={{ y: "100%" }}
          animate={{ y: 0 }}
          exit={{ y: "100%" }}
          className="bg-white w-full max-w-lg rounded-t-[2.5rem] sm:rounded-[2.5rem] overflow-hidden flex flex-col max-h-[90vh]"
        >
          <div className="relative h-48 sm:h-56">
            <img src={item.image_url} alt={item.name} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
            <button onClick={onClose} className="absolute top-4 right-4 h-10 w-10 bg-white/20 backdrop-blur-md rounded-full flex items-center justify-center text-white hover:bg-white/40 transition-colors">
              <X size={24} />
            </button>
            <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent" />
            <div className="absolute bottom-6 left-6 right-6">
              <h2 className="text-2xl font-bold text-white">{item.name}</h2>
              <p className="text-white/80 text-sm line-clamp-1">{item.description}</p>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-6 space-y-8">
            {item.option_groups?.map((group) => (
              <div key={group.id} className="space-y-4">
                <div className="flex justify-between items-end">
                  <div>
                    <h3 className="font-bold text-gray-900">{group.name}</h3>
                    <p className="text-xs text-gray-400 font-medium uppercase tracking-wider">
                      {group.is_required ? 'Zorunlu' : 'İsteğe Bağlı'} 
                      {group.max_selection ? ` • En fazla ${group.max_selection} seçim` : ''}
                    </p>
                  </div>
                </div>
                <div className="space-y-2">
                  {group.options.map((option) => {
                    const isSelected = selectedOptions.some(o => o.id === option.id);
                    return (
                      <button
                        key={option.id}
                        onClick={() => toggleOption(group, option)}
                        className={`w-full flex items-center justify-between p-4 rounded-2xl border-2 transition-all ${
                          isSelected ? 'border-primary bg-primary/5' : 'border-gray-100 hover:border-gray-200'
                        }`}
                      >
                        <div className="flex items-center gap-3">
                          <div className={`h-5 w-5 rounded-full border-2 flex items-center justify-center transition-all ${
                            isSelected ? 'bg-primary border-primary' : 'border-gray-300'
                          }`}>
                            {isSelected && <Check size={12} className="text-white" />}
                          </div>
                          <span className={`text-sm font-bold ${isSelected ? 'text-primary' : 'text-gray-700'}`}>{option.name}</span>
                        </div>
                        {option.price > 0 && (
                          <span className="text-xs font-bold text-gray-400">+ {option.price} ₺</span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>

          <div className="p-6 bg-gray-50 border-t border-gray-100">
            <div className="flex items-center justify-between mb-4">
              <div className="text-xs font-bold text-gray-400 uppercase tracking-wider">Toplam Tutar</div>
              <div className="text-2xl font-bold text-primary">{totalPrice.toFixed(2)} ₺</div>
            </div>
            <button
              onClick={handleConfirm}
              className="w-full bg-primary text-white py-4 rounded-2xl font-bold shadow-lg shadow-primary/20 hover:bg-primary/90 transition-all active:scale-[0.98]"
            >
              Sepete Ekle
            </button>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};

export default OptionModal;
