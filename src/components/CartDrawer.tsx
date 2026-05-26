import { motion, AnimatePresence } from 'framer-motion';
import { X, Minus, Plus, Trash2, ReceiptText, ShoppingBag } from 'lucide-react';
import { useCartStore } from '../store/cartStore';

interface CartDrawerProps {
  onCheckout: () => void;
}

export default function CartDrawer({ onCheckout }: CartDrawerProps) {
  const { items, isOpen, toggleCart, removeItem, updateQuantity, getTotalAmount } = useCartStore();
  const totalAmount = getTotalAmount();

  const handleCheckout = () => {
    if (items.length > 0) {
      toggleCart();
      onCheckout();
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={toggleCart}
            className="fixed inset-0 bg-black/50 z-40"
          />

          <motion.div
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', damping: 25, stiffness: 200 }}
            className="fixed right-0 top-0 h-full w-full max-w-md bg-white shadow-2xl z-50 flex flex-col"
          >
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200">
              <h2 className="text-xl font-bold text-slate-900 flex items-center gap-2"><ReceiptText className="w-5 h-5 text-indigo-600" /> Hóa đơn tạm tại quầy</h2>
              <button
                onClick={toggleCart}
                className="p-2 hover:bg-slate-100 rounded-lg transition-colors"
              >
                <X className="w-5 h-5 text-slate-600" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-6 py-4">
              {items.length === 0 ? (
                <div className="flex flex-col items-center justify-center h-full text-center">
                  <ShoppingBag className="w-16 h-16 text-slate-300 mb-4" />
                  <h3 className="text-lg font-medium text-slate-900 mb-2">Hóa đơn đang trống</h3>
                  <p className="text-slate-600">Thêm mặt hàng vào hóa đơn để bắt đầu</p>
                </div>
              ) : (
                <div className="space-y-4">
                  {items.map((item) => (
                    <motion.div
                      key={item.product.id}
                      layout
                      initial={{ opacity: 0, x: 20 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0, x: -20 }}
                      className="bg-white border border-slate-200 rounded-lg p-4"
                    >
                      <div className="flex space-x-4">
                        <div className="w-20 h-20 bg-slate-100 rounded-lg overflow-hidden flex-shrink-0">
                          {item.product.productImageUrl ? (
                            <img
                              src={item.product.productImageUrl}
                              alt={item.product.name}
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <div className="flex items-center justify-center h-full">
                              <ShoppingBag className="w-8 h-8 text-slate-300" />
                            </div>
                          )}
                        </div>

                        <div className="flex-1 min-w-0">
                          <h3 className="font-semibold text-slate-900 truncate mb-1">
                            {item.product.name}
                          </h3>
                          <p className="text-sm text-slate-600 mb-2">
                            {Number(item.product.price).toLocaleString('vi-VN')}đ / sản phẩm
                          </p>

                          <div className="flex items-center space-x-3">
                            <div className="flex items-center border border-slate-300 rounded-lg">
                              <button
                                onClick={() => {
                                  if (item.quantity > 1) {
                                    updateQuantity(item.product.id, item.quantity - 1);
                                  }
                                }}
                                className="p-1.5 hover:bg-slate-100 transition-colors"
                              >
                                <Minus className="w-4 h-4 text-slate-600" />
                              </button>
                              <span className="px-3 py-1 text-sm font-medium text-slate-900">
                                {item.quantity}
                              </span>
                              <button
                                onClick={() => {
                                  if (item.quantity < item.product.stockQuantity) {
                                    updateQuantity(item.product.id, item.quantity + 1);
                                  }
                                }}
                                disabled={item.quantity >= item.product.stockQuantity}
                                className="p-1.5 hover:bg-slate-100 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                              >
                                <Plus className="w-4 h-4 text-slate-600" />
                              </button>
                            </div>

                            <button
                              onClick={() => removeItem(item.product.id)}
                              className="p-1.5 text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>

                        <div className="text-right">
                           <div className="font-bold text-slate-900">
                             {(item.product.price * item.quantity).toLocaleString('vi-VN')}đ
                          </div>
                        </div>
                      </div>
                    </motion.div>
                  ))}
                </div>
              )}
            </div>

            {items.length > 0 && (
              <div className="border-t border-slate-200 px-6 py-4 space-y-4">
                <div className="flex items-center justify-between">
                   <span className="text-lg font-semibold text-slate-900">Tổng hóa đơn</span>
                  <span className="text-2xl font-bold text-indigo-700">
                    {totalAmount.toLocaleString('vi-VN')}đ
                  </span>
                </div>

                <motion.button
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.98 }}
                  onClick={handleCheckout}
                  className="w-full py-3.5 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition-colors font-medium shadow-sm"
                >
                  🧾 Xuất hóa đơn & Sinh mã VietQR
                </motion.button>
              </div>
            )}
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}
