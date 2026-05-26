import { motion } from 'framer-motion';
import { X, ShoppingCart, Package, User, MapPin, Phone, Zap, BadgeCheck } from 'lucide-react';
import { useCartStore } from '../../store/cartStore';
import { useAuthStore } from '../../store/authStore';
import type { Product } from '../../types';
import StatusBadge from '../../components/StatusBadge';
import WishlistButton from '../../components/WishlistButton';
import ReviewSection from '../../components/ReviewSection';
import toast from 'react-hot-toast';

interface ProductDetailProps {
  product: Product;
  onClose: () => void;
  /** Buy Now: bypass cart and open checkout immediately */
  onBuyNow?: (product: Product) => void;
}

export default function ProductDetail({ product, onClose, onBuyNow }: ProductDetailProps) {
  const { addItem } = useCartStore();
  const { user } = useAuthStore();

  const isOwner = !!user && user.id === product.ownerId;
  const outOfStock = product.status === 'OUT_OF_STOCK';

  const handleAddToCart = () => {
    addItem(product);
    toast.success(`${product.name} added to cart ✓`);
    onClose();
  };

  const handleBuyNow = () => {
    onBuyNow?.(product);
    onClose();
  };

  return (
    <motion.div
      initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
      className="fixed inset-0 bg-black/40 backdrop-blur-sm flex items-end sm:items-center justify-center z-50 p-0 sm:p-4"
      onClick={onClose}
    >
      <motion.div
        initial={{ y: 40, opacity: 0 }} animate={{ y: 0, opacity: 1 }}
        exit={{ y: 40, opacity: 0 }}
        transition={{ type: 'spring', damping: 28, stiffness: 300 }}
        onClick={(e) => e.stopPropagation()}
        className="bg-white rounded-t-3xl sm:rounded-2xl shadow-elevated max-w-3xl w-full max-h-[92vh] overflow-y-auto"
      >
        <div className="sticky top-0 bg-white/95 backdrop-blur border-b border-slate-100 px-6 py-4 flex items-center justify-between z-10 rounded-t-3xl sm:rounded-t-2xl">
          <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Chi tiết mặt hàng</span>
          <button onClick={onClose} className="w-8 h-8 flex items-center justify-center bg-surface-100 hover:bg-surface-200 rounded-lg transition-colors">
            <X className="w-4 h-4 text-slate-600" />
          </button>
        </div>

        <div className="grid sm:grid-cols-2 gap-0 sm:gap-6 p-6">
          {/* Image */}
          <div>
            <div className="aspect-square bg-surface-100 rounded-2xl overflow-hidden relative">
              {product.productImageUrl ? (
                <img src={product.productImageUrl} alt={product.name} className="w-full h-full object-cover" />
              ) : (
                <div className="flex items-center justify-center h-full">
                  <Package className="w-20 h-20 text-slate-300" />
                </div>
              )}
              {isOwner && (
                <div className="absolute top-3 left-3 flex items-center gap-1 bg-indigo-600 text-white text-[10px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-full">
                  <BadgeCheck className="w-3 h-3" /> Hàng hóa tại quầy
                </div>
              )}
            </div>
          </div>

          {/* Info */}
          <div className="pt-4 sm:pt-0 space-y-5">
            <div>
              <div className="flex items-start justify-between gap-2 mb-2">
                <h1 className="text-2xl font-bold text-slate-900 leading-tight">{product.name}</h1>
                <div className="flex items-center gap-2 flex-shrink-0">
                  {!isOwner && <WishlistButton productId={product.id} />}
                  <StatusBadge status={product.status || 'AVAILABLE'} />
                </div>
              </div>
              <p className="text-sm text-slate-500 leading-relaxed">{product.description}</p>
            </div>

            <div className="flex items-end gap-3 py-4 border-y border-slate-100">
              <span className="text-3xl font-bold text-slate-900">
                {Number(product.price).toLocaleString('vi-VN')}đ
              </span>
              <span className="text-sm text-green-600 font-medium pb-0.5">{product.stockQuantity} in stock</span>
            </div>

            {product.seller && (
              <div className="bg-surface-50 rounded-xl p-4 space-y-2.5">
                <h3 className="text-xs font-semibold text-slate-500 uppercase tracking-wider flex items-center gap-1.5">
                  <User className="w-3.5 h-3.5" /> Chi nhánh quản lý
                </h3>
                <div className="space-y-1.5 text-sm">
                  <div className="font-semibold text-slate-900">{product.seller.fullName}</div>
                  {product.seller.phone && (
                    <div className="flex items-center gap-2 text-slate-500">
                      <Phone className="w-3.5 h-3.5 flex-shrink-0" />
                      <span>{product.seller.phone}</span>
                    </div>
                  )}
                  {product.seller.address && (
                    <div className="flex items-start gap-2 text-slate-500">
                      <MapPin className="w-3.5 h-3.5 flex-shrink-0 mt-0.5" />
                      <span>{product.seller.address}</span>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* ── Action area ── */}
            {isOwner ? (
              // Owner sees info badge
              <div className="flex items-center justify-center gap-2 py-3.5 bg-indigo-50 rounded-xl border border-indigo-100">
                <BadgeCheck className="w-4 h-4 text-indigo-500" />
                <span className="text-sm font-semibold text-indigo-700">
                  Đây là hàng hóa của quầy bạn — không thể tự mua
                </span>
              </div>
            ) : (
              <div className="flex gap-3 pt-2">
                <motion.button
                  whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }}
                  onClick={handleAddToCart}
                  disabled={outOfStock}
                  className="flex-1 flex items-center justify-center gap-2 py-3 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-xl font-semibold text-sm disabled:opacity-50 transition"
                >
                  <ShoppingCart className="w-4 h-4" /> Thêm vào hóa đơn
                </motion.button>
                <motion.button
                  whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }}
                  onClick={handleBuyNow}
                  disabled={outOfStock}
                  className="flex-1 flex items-center justify-center gap-2 py-3 btn-primary rounded-xl font-semibold text-sm disabled:opacity-50"
                >
                  <Zap className="w-4 h-4" /> Lên đơn nhanh (Quick POS)
                </motion.button>
              </div>
            )}

            <ReviewSection productId={product.id} />
          </div>
        </div>
      </motion.div>
    </motion.div>
  );
}
