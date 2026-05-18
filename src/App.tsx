import { useEffect, useState } from 'react';
import { Routes, Route, Navigate, useNavigate } from 'react-router-dom';
import { AnimatePresence } from 'framer-motion';
import { useAuthStore } from './store/authStore';
import LoadingSpinner from './components/LoadingSpinner';
import Layout from './components/Layout';
import Login from './pages/Auth/Login';
import Register from './pages/Auth/Register';
import ForgotPassword from './pages/Auth/ForgotPassword';
import MarketplacePage from './pages/Marketplace';
import InventoryPage from './pages/Inventory';
import OrdersPage from './pages/Orders';
import ProfilePage from './pages/Profile/ProfilePage';
import ChatPage from './pages/Chat';
import CartDrawer from './components/CartDrawer';
import CheckoutFlow from './pages/Checkout/CheckoutFlow';

function App() {
  const { user, loading, initialize } = useAuthStore();
  const [showCheckout, setShowCheckout] = useState(false);

  const navigate = useNavigate();

  useEffect(() => {
    initialize();
  }, [initialize]);

  const handleCheckoutComplete = () => {
    setShowCheckout(false);
    navigate('/orders');
  };

  if (loading) {
    return <LoadingSpinner />;
  }

  if (!user) {
    return (
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route path="/forgot-password" element={<ForgotPassword />} />
        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
    );
  }

  return (
    <>
      <Layout>
        <Routes>
          <Route path="/" element={<MarketplacePage />} />
          <Route path="/inventory" element={<InventoryPage />} />
          <Route path="/orders" element={<OrdersPage />} />
          <Route path="/profile" element={<ProfilePage />} />
          <Route path="/chat" element={<ChatPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Layout>

      <CartDrawer onCheckout={() => setShowCheckout(true)} />

      <AnimatePresence>
        {showCheckout && (
          <CheckoutFlow
            onComplete={handleCheckoutComplete}
            onCancel={() => setShowCheckout(false)}
          />
        )}
      </AnimatePresence>
    </>
  );
}

export default App;
