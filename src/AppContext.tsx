import React, { createContext, useContext, useState, useEffect } from 'react';
import { User, CartItem } from './types';

interface AppContextType {
  user: User | null;
  setUser: (user: User | null) => void;
  cart: CartItem[];
  addToCart: (item: CartItem) => void;
  removeFromCart: (itemId: string, selectedOptions?: any[]) => void;
  clearCart: () => void;
  updateQuantity: (itemId: string, delta: number, selectedOptions?: any[]) => void;
  settings: Record<string, string>;
  refreshSettings: () => Promise<void>;
}

const AppContext = createContext<AppContextType | undefined>(undefined);

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [settings, setSettings] = useState<Record<string, string>>({
    app_name: 'Yegitsin',
    app_logo: '',
  });

  const refreshSettings = async () => {
    try {
      const res = await fetch('/api/settings');
      if (res.ok) {
        const data = await res.json();
        setSettings(data);
      }
    } catch (e) {
      console.error('Failed to fetch settings:', e);
    }
  };

  // Load from localStorage
  useEffect(() => {
    const savedUser = localStorage.getItem('kupa_user');
    const savedCart = localStorage.getItem('kupa_cart');
    if (savedUser) setUser(JSON.parse(savedUser));
    if (savedCart) setCart(JSON.parse(savedCart));
    refreshSettings();
  }, []);

  // Sync to localStorage
  useEffect(() => {
    if (user) localStorage.setItem('kupa_user', JSON.stringify(user));
    else localStorage.removeItem('kupa_user');
  }, [user]);

  useEffect(() => {
    localStorage.setItem('kupa_cart', JSON.stringify(cart));
  }, [cart]);

  const addToCart = (item: CartItem) => {
    setCart((prev) => {
      const existingIndex = prev.findIndex((i) => 
        i.id === item.id && 
        JSON.stringify(i.selectedOptions || []) === JSON.stringify(item.selectedOptions || [])
      );
      
      if (existingIndex > -1) {
        const newCart = [...prev];
        newCart[existingIndex] = {
          ...newCart[existingIndex],
          quantity: newCart[existingIndex].quantity + item.quantity
        };
        return newCart;
      }
      return [...prev, item];
    });
  };

  const removeFromCart = (itemId: string, selectedOptions?: any[]) => {
    setCart((prev) => prev.filter((i) => 
      !(i.id === itemId && JSON.stringify(i.selectedOptions || []) === JSON.stringify(selectedOptions || []))
    ));
  };

  const updateQuantity = (itemId: string, delta: number, selectedOptions?: any[]) => {
    setCart((prev) =>
      prev.map((i) =>
        (i.id === itemId && JSON.stringify(i.selectedOptions || []) === JSON.stringify(selectedOptions || []))
          ? { ...i, quantity: Math.max(1, i.quantity + delta) } 
          : i
      )
    );
  };

  const clearCart = () => setCart([]);

  return (
    <AppContext.Provider
      value={{
        user,
        setUser,
        cart,
        addToCart,
        removeFromCart,
        clearCart,
        updateQuantity,
        settings,
        refreshSettings,
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export const useAppContext = () => {
  const context = useContext(AppContext);
  if (!context) throw new Error('useAppContext must be used within AppProvider');
  return context;
};
