import React from 'react';
import { Outlet, NavLink, useLocation } from 'react-router-dom';
import { Home, ShoppingCart, User, Search, UtensilsCrossed, Plus, ClipboardList } from 'lucide-react';
import { useAppContext } from '../AppContext';
import { motion } from 'motion/react';

const Layout: React.FC = () => {
  const { cart, user, settings } = useAppContext();
  const location = useLocation();

  const cartCount = cart.reduce((acc, item) => acc + item.quantity, 0);

  return (
    <div className="min-h-screen bg-gray-50 pb-24 font-sans">
      {/* Header */}
      {location.pathname !== '/auth' && (
        <header className="sticky top-0 z-50 bg-white px-4 py-3 shadow-sm">
          <div className="mx-auto flex max-w-7xl items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-white overflow-hidden">
                {settings.app_logo ? (
                  <img src={settings.app_logo} alt="Logo" className="h-full w-full object-cover" referrerPolicy="no-referrer" />
                ) : (
                  <UtensilsCrossed size={20} />
                )}
              </div>
              <h1 className="text-xl font-bold tracking-tight text-gray-900">{settings.app_name || 'Yegitsin'}</h1>
            </div>
            <div className="hidden md:flex items-center gap-6">
              <NavLink to="/" className={({ isActive }) => isActive ? 'text-primary font-bold' : 'text-gray-600 hover:text-primary'}>Ana Sayfa</NavLink>
              <NavLink to="/search" className={({ isActive }) => isActive ? 'text-primary font-bold' : 'text-gray-600 hover:text-primary'}>Ara</NavLink>
              {user?.role === 'admin' && (
                <NavLink to="/admin" className={({ isActive }) => isActive ? 'text-primary font-bold' : 'text-gray-600 hover:text-primary'}>Admin</NavLink>
              )}
              {user?.role === 'restaurant' && (
                <NavLink to="/restaurant-panel" className={({ isActive }) => isActive ? 'text-primary font-bold' : 'text-gray-600 hover:text-primary'}>Restoran Paneli</NavLink>
              )}
              {user?.role === 'courier' && (
                <NavLink to="/courier-panel" className={({ isActive }) => isActive ? 'text-primary font-bold' : 'text-gray-600 hover:text-primary'}>Kurye Paneli</NavLink>
              )}
              <NavLink to="/profile" className={({ isActive }) => isActive ? 'text-primary font-bold' : 'text-gray-600 hover:text-primary'}>Profil</NavLink>
            </div>
            <div className="flex items-center gap-2">
              <button className="rounded-full bg-gray-100 p-2 text-gray-600 hover:bg-gray-200 transition-colors">
                <Search size={20} />
              </button>
              <NavLink
                to="/cart"
                className={({ isActive }) =>
                  `relative rounded-full p-2 transition-colors ${
                    isActive ? 'bg-primary text-white' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                  }`
                }
              >
                <ShoppingCart size={20} />
                {cartCount > 0 && (
                  <span className="absolute -right-1 -top-1 flex h-5 w-5 items-center justify-center rounded-full bg-accent text-[10px] font-bold text-white ring-2 ring-white">
                    {cartCount}
                  </span>
                )}
              </NavLink>
            </div>
          </div>
        </header>
      )}

      {/* Main Content */}
      <main className="mx-auto max-w-7xl px-4 pt-4">
        <Outlet />
      </main>

      {/* Bottom Navigation (Mobile Only) */}
      <nav className="fixed bottom-0 left-0 right-0 z-50 border-t bg-white px-4 py-2 md:hidden">
        <div className="mx-auto flex max-w-lg items-center justify-between">
          <NavLink
            to="/"
            className={({ isActive }) =>
              `flex flex-col items-center gap-1 ${isActive ? 'text-primary' : 'text-gray-400'}`
            }
          >
            <Home size={22} />
            <span className="text-[10px] font-medium">Ana Sayfa</span>
          </NavLink>

          <NavLink
            to="/search"
            className={({ isActive }) =>
              `flex flex-col items-center gap-1 ${isActive ? 'text-primary' : 'text-gray-400'}`
            }
          >
            <Search size={22} />
            <span className="text-[10px] font-medium">Ara</span>
          </NavLink>

          {/* Floating Action Button */}
          <div className="relative -top-6">
            <NavLink
              to="/cart"
              className="flex h-14 w-14 items-center justify-center rounded-full bg-primary text-white shadow-lg shadow-primary/40 transition-transform active:scale-95"
            >
              <UtensilsCrossed size={28} strokeWidth={3} />
              {cartCount > 0 && (
                <span className="absolute -right-1 -top-1 flex h-6 w-6 items-center justify-center rounded-full bg-accent text-[11px] font-bold text-white ring-2 ring-white">
                  {cartCount}
                </span>
              )}
            </NavLink>
            <span className="absolute -bottom-5 left-1/2 -translate-x-1/2 text-[10px] font-medium text-gray-400 whitespace-nowrap">Sepetim</span>
          </div>

          <NavLink
            to="/order-history"
            className={({ isActive }) =>
              `flex flex-col items-center gap-1 ${isActive ? 'text-primary' : 'text-gray-400'}`
            }
          >
            <ClipboardList size={22} />
            <span className="text-[10px] font-medium">Siparişler</span>
          </NavLink>

          <NavLink
            to="/profile"
            className={({ isActive }) =>
              `flex flex-col items-center gap-1 ${isActive ? 'text-primary' : 'text-gray-400'}`
            }
          >
            <User size={22} />
            <span className="text-[10px] font-medium">Profil</span>
          </NavLink>
        </div>
      </nav>
    </div>
  );
};

export default Layout;
