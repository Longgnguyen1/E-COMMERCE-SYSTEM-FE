import { useState } from 'react';
import { motion } from 'framer-motion';
import { Package, User, MapPin, CreditCard, Zap, Loader2 } from 'lucide-react';
import type { Order } from '../../types';
import StatusBadge from '../../components/StatusBadge';
import orderService from '../../api/orderService';
import toast from 'react-hot-toast';

interface OrderCardProps {
  order: Order;
  viewType: 'purchases' | 'sales';
  onUpdateStatus?: (orderId: string, status: Order['status']) => void;
}

export default function OrderCard({ order, viewType, onUpdateStatus }: OrderCardProps) {
  const [mockPaying, setMockPaying] = useState(false);
  const otherUser = viewType === 'purchases' ? order.seller : order.buyer;

  // Handle missing properties to avoid TS crash
  const createdAt = order.createdAt || new Date().toISOString();
  const totalAmount = order.totalAmount || 0;
  const paymentMethod = order.paymentMethod || 'N/A';
  const shippingAddress = order.shippingAddress || 'N/A';
  const paymentStatus = order.paymentStatus || 'PENDING';

  // ── [DEV] Simulate payment for a PENDING order ────────────────
  const handleMockPayment = async () => {
    setMockPaying(true);
    try {
      await orderService.triggerMockPayment(order.id);
      toast.success('Payment simulated! Order is now PAID. ✅');
      // Notify parent to refresh the list so the new status is reflected
      onUpdateStatus?.(order.id, 'PAID');
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Mock payment failed.');
      console.error('[OrderCard] Mock payment error:', err);
    } finally {
      setMockPaying(false);
    }
  };

  // Show the mock-payment button to buyers when order is awaiting payment
  const showMockPaymentBtn =
    viewType === 'purchases' &&
    order.status === 'PENDING' &&
    paymentStatus === 'PENDING';

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="bg-white rounded-lg border border-slate-200 p-6 hover:shadow-md transition-shadow"
    >
      <div className="flex items-start justify-between mb-4">
        <div className="flex-1">
          <div className="flex items-center space-x-3 mb-2">
            <Package className="w-5 h-5 text-indigo-600" />
            <span className="font-mono text-sm text-slate-600">Order #{order.id.slice(0, 8)}</span>
          </div>
          <div className="text-xs text-slate-500">
            {new Date(createdAt).toLocaleDateString('en-US', {
              year: 'numeric',
              month: 'long',
              day: 'numeric',
              hour: '2-digit',
              minute: '2-digit',
            })}
          </div>
        </div>
        <div className="flex flex-col items-end space-y-2">
          <StatusBadge status={order.status} />
          <StatusBadge status={paymentStatus} />
        </div>
      </div>

      <div className="space-y-3 mb-4">
        <div className="flex items-start space-x-3">
          <User className="w-4 h-4 text-slate-400 mt-0.5" />
          <div className="flex-1">
            <div className="text-xs text-slate-500 mb-0.5">
              {viewType === 'purchases' ? 'Seller' : 'Buyer'}
            </div>
            <div className="font-medium text-slate-900">{otherUser?.fullName || 'Unknown'}</div>
            {otherUser?.phone && (
              <div className="text-sm text-slate-600">{otherUser.phone}</div>
            )}
          </div>
        </div>

        <div className="flex items-start space-x-3">
          <MapPin className="w-4 h-4 text-slate-400 mt-0.5" />
          <div className="flex-1">
            <div className="text-xs text-slate-500 mb-0.5">Shipping Address</div>
            <div className="text-sm text-slate-700">{shippingAddress}</div>
          </div>
        </div>

        <div className="flex items-start space-x-3">
          <CreditCard className="w-4 h-4 text-slate-400 mt-0.5" />
          <div className="flex-1">
            <div className="text-xs text-slate-500 mb-0.5">Payment Method</div>
            <div className="text-sm text-slate-700">{paymentMethod}</div>
          </div>
        </div>
      </div>

      {order.items && order.items.length > 0 && (
        <div className="border-t border-slate-200 pt-4 mb-4">
          <div className="text-xs font-medium text-slate-700 mb-2">Order Items</div>
          <div className="space-y-2">
            {order.items.map((item) => (
              <div key={item.id} className="flex items-center justify-between text-sm">
                <div className="flex-1">
                  <div className="text-slate-900">{item.product?.name || 'Unknown Product'}</div>
                  <div className="text-xs text-slate-500">Qty: {item.quantity}</div>
                </div>
                <div className="font-medium text-slate-900">
                  ${((item.priceAtPurchase || 0) * item.quantity).toFixed(2)}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="flex items-center justify-between pt-4 border-t border-slate-200">
        <div className="text-sm text-slate-600">Total Amount</div>
        <div className="text-2xl font-bold text-slate-900">${totalAmount.toFixed(2)}</div>
      </div>

      {/* ── [DEV] Mock Payment Button — buyer, PENDING orders only ── */}
      {showMockPaymentBtn && (
        <div className="mt-4 pt-4 border-t border-amber-100">
          <p className="text-[10px] font-semibold text-amber-600 uppercase tracking-wider mb-2">
            🧪 Dev Mode — No real gateway connected
          </p>
          <motion.button
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.97 }}
            disabled={mockPaying}
            onClick={handleMockPayment}
            className="w-full flex items-center justify-center gap-2 px-4 py-2.5 bg-amber-500 hover:bg-amber-600 disabled:opacity-60 text-white text-sm font-semibold rounded-lg transition-colors"
          >
            {mockPaying ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Zap className="w-4 h-4" />
            )}
            {mockPaying ? 'Processing...' : 'Simulate Payment Success'}
          </motion.button>
        </div>
      )}

      {/* ── Seller: Update Order Status ─────────────────────────── */}
      {viewType === 'sales' && onUpdateStatus && order.status !== 'DELIVERED' && order.status !== 'CANCELLED' && (
        <div className="mt-4 pt-4 border-t border-slate-200">
          <div className="text-xs font-medium text-slate-700 mb-2">Update Order Status</div>
          <div className="flex space-x-2">
            {order.status === 'PENDING' && paymentStatus === 'SUCCESS' && (
              <motion.button
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
                onClick={() => onUpdateStatus(order.id, 'SHIPPED')}
                className="flex-1 px-3 py-2 bg-indigo-600 text-white text-sm rounded-lg hover:bg-indigo-700 transition-colors font-medium"
              >
                Mark as Shipped
              </motion.button>
            )}
            {order.status === 'SHIPPED' && (
              <motion.button
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
                onClick={() => onUpdateStatus(order.id, 'DELIVERED')}
                className="flex-1 px-3 py-2 bg-green-600 text-white text-sm rounded-lg hover:bg-green-700 transition-colors font-medium"
              >
                Mark as Delivered
              </motion.button>
            )}
          </div>
        </div>
      )}
    </motion.div>
  );
}
