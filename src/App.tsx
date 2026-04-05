import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { AppProvider, useAppContext } from './AppContext';
import { useEffect } from 'react';
import Layout from './components/Layout';
import Home from './pages/Home';
import RestaurantDetail from './pages/RestaurantDetail';
import Cart from './pages/Cart';
import Profile from './pages/Profile';
import OrderHistory from './pages/OrderHistory';
import Auth from './pages/Auth';
import Tracking from './pages/Tracking';
import Search from './pages/Search';
import Admin from './pages/Admin';
import RestaurantPanel from './pages/RestaurantPanel';
import CourierPanel from './pages/CourierPanel';
import Support from './pages/Support';
import { Toaster, toast } from 'sonner';

function AppContent() {
  const { settings, cart, user } = useAppContext();

  useEffect(() => {
    if (settings?.app_name) {
      document.title = settings.app_name;
    }
  }, [settings?.app_name]);

  useEffect(() => {
    if (cart.length > 0 && user) {
      const timer = setTimeout(() => {
        toast('Sepetinizde ürünler var!', {
          description: 'Siparişinizi tamamlamak ister misiniz?',
          action: {
            label: 'Sepete Git',
            onClick: () => window.location.href = '/cart'
          },
          duration: 10000,
        });
      }, 300000); // 5 minutes
      return () => clearTimeout(timer);
    }
  }, [cart.length, user]);

  return (
    <Router>
      <Routes>
        <Route element={<Layout />}>
          <Route path="/" element={<Home />} />
          <Route path="/auth" element={<Auth />} />
          <Route path="/restaurant/:id" element={<RestaurantDetail />} />
          <Route path="/cart" element={<Cart />} />
          <Route path="/profile" element={<Profile />} />
          <Route path="/order-history" element={<OrderHistory />} />
          <Route path="/tracking/:id" element={<Tracking />} />
          <Route path="/search" element={<Search />} />
          <Route path="/admin" element={<Admin />} />
          <Route path="/restaurant-panel" element={<RestaurantPanel />} />
          <Route path="/courier-panel" element={<CourierPanel />} />
          <Route path="/support" element={<Support />} />
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Router>
  );
}

export default function App() {
  return (
    <AppProvider>
      <AppContent />
      <Toaster position="top-center" richColors />
    </AppProvider>
  );
}
