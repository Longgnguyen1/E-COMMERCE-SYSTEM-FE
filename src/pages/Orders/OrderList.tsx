import { useState, useEffect } from 'react';
import { ShoppingBag, Store, Filter } from 'lucide-react';
import { AnimatePresence } from 'framer-motion';
import api from '../../lib/axios';
import { useAuthStore } from '../../store/authStore';
import type { Order } from '../../types';
import OrderCard from './OrderCard';
import toast from 'react-hot-toast';

export default function OrderList() {
  const [viewType, setViewType] = useState<'purchases' | 'sales'>('purchases');
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const { user } = useAuthStore();

  useEffect(() => {
    loadOrders();
  }, [user, viewType]);

  const loadOrders = async () => {
    if (!user) return;

    setLoading(true);
    try {
      // Assuming a generic /orders gets related orders for user
      // Or we should call specific endpoints if they exist. We'll fetch all and filter for now as fallback.
      const response = await api.get('/orders');
      let data = response.data || [];
      
      if (viewType === 'purchases') {
        data = data.filter((o: any) => o.buyer_id === user.id || o.buyer?.id === user.id || o.buyerId === user.id);
      } else {
        data = data.filter((o: any) => o.seller_id === user.id || o.seller?.id === user.id || o.sellerId === user.id);
      }
      
      data.sort((a: any, b: any) => new Date(b.createdAt || b.created_at || 0).getTime() - new Date(a.createdAt || a.created_at || 0).getTime());
      setOrders(data);
    } catch (err) {
      console.error('Failed to load orders', err);
    } finally {
      setLoading(false);
    }
  };

  const handleUpdateStatus = async (orderId: string, status: Order['status']) => {
    try {
      await api.put(`/orders/${orderId}/status`, { status });
      toast.success('Order status updated');
      loadOrders();
    } catch (err) {
      toast.error('Failed to update order status');
      console.error(err);
    }
  };

  const filteredOrders = statusFilter === 'ALL'
    ? orders
    : orders.filter(order => order.status === statusFilter);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-600"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-slate-900 mb-4">Order Management</h2>

        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between space-y-4 sm:space-y-0">
          <div className="inline-flex rounded-lg border border-slate-200 p-1 bg-white">
            <button
              onClick={() => setViewType('purchases')}
              className={`flex items-center space-x-2 px-4 py-2 rounded-md text-sm font-medium transition-colors ${
                viewType === 'purchases'
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <ShoppingBag className="w-4 h-4" />
              <span>My Purchases</span>
            </button>
            <button
              onClick={() => setViewType('sales')}
              className={`flex items-center space-x-2 px-4 py-2 rounded-md text-sm font-medium transition-colors ${
                viewType === 'sales'
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Store className="w-4 h-4" />
              <span>My Sales</span>
            </button>
          </div>

          <div className="flex items-center space-x-2">
            <Filter className="w-4 h-4 text-slate-500" />
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="px-3 py-2 border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none"
            >
              <option value="ALL">All Status</option>
              <option value="PENDING">Pending</option>
              <option value="PAID">Paid</option>
              <option value="SHIPPED">Shipped</option>
              <option value="DELIVERED">Delivered</option>
              <option value="CANCELLED">Cancelled</option>
            </select>
          </div>
        </div>
      </div>

      {filteredOrders.length === 0 ? (
        <div className="text-center py-12 bg-white rounded-lg border border-slate-200">
          <div className="w-16 h-16 mx-auto mb-4 bg-slate-100 rounded-full flex items-center justify-center">
            {viewType === 'purchases' ? (
              <ShoppingBag className="w-8 h-8 text-slate-400" />
            ) : (
              <Store className="w-8 h-8 text-slate-400" />
            )}
          </div>
          <h3 className="text-lg font-medium text-slate-900 mb-2">
            No {viewType === 'purchases' ? 'purchases' : 'sales'} yet
          </h3>
          <p className="text-slate-600">
            {viewType === 'purchases'
              ? 'Start shopping to see your orders here'
              : 'Your sales will appear here once customers make purchases'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <AnimatePresence>
            {filteredOrders.map((order) => (
              <OrderCard
                key={order.id}
                order={order}
                viewType={viewType}
                onUpdateStatus={viewType === 'sales' ? handleUpdateStatus : undefined}
              />
            ))}
          </AnimatePresence>
        </div>
      )}
    </div>
  );
}
