import { motion, AnimatePresence } from 'motion/react';
import { X, Plus, ShoppingCart } from 'lucide-react';
import { MenuItem } from '../types';
import { Button } from './ui/button';

interface CrossSellModalProps {
  isOpen: boolean;
  onClose: () => void;
  items: MenuItem[];
  onAddToCart: (item: MenuItem) => void;
}

export default function CrossSellModal({ isOpen, onClose, items, onAddToCart }: CrossSellModalProps) {
  if (!isOpen) return null;

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
        <motion.div
          initial={{ opacity: 0, scale: 0.9, y: 20 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.9, y: 20 }}
          className="bg-white rounded-3xl shadow-2xl max-w-lg w-full overflow-hidden"
        >
          <div className="p-6 border-b flex items-center justify-between">
            <h3 className="text-xl font-bold">Şunu da eklemek ister misin?</h3>
            <button onClick={onClose} className="p-2 hover:bg-gray-100 rounded-full transition-colors">
              <X size={24} />
            </button>
          </div>
          
          <div className="p-6 space-y-4 max-h-[60vh] overflow-y-auto">
            {items.map((item) => (
              <div key={item.id} className="flex items-center gap-4 p-3 rounded-2xl border border-gray-100 hover:border-primary/30 transition-all group">
                <img 
                  src={item.image_url || 'https://picsum.photos/seed/food/100/100'} 
                  alt={item.name}
                  className="w-20 h-20 object-cover rounded-xl shadow-sm"
                  referrerPolicy="no-referrer"
                />
                <div className="flex-1">
                  <h4 className="font-bold text-gray-900 group-hover:text-primary transition-colors">{item.name}</h4>
                  <p className="text-sm text-gray-500 line-clamp-1">{item.description}</p>
                  <p className="text-primary font-bold mt-1">₺{item.price}</p>
                </div>
                <Button 
                  size="sm" 
                  onClick={() => onAddToCart(item)}
                  className="rounded-xl h-10 w-10 p-0"
                >
                  <Plus size={20} />
                </Button>
              </div>
            ))}
          </div>

          <div className="p-6 bg-gray-50 flex gap-3">
            <Button variant="outline" onClick={onClose} className="flex-1 h-12 rounded-xl font-bold">
              Hayır, Teşekkürler
            </Button>
            <Button onClick={onClose} className="flex-1 h-12 rounded-xl font-bold gap-2">
              <ShoppingCart size={20} />
              Sepete Git
            </Button>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
}
