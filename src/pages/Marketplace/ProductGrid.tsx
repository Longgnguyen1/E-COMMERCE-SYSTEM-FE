import { useState, useEffect } from 'react';
import { Search, ShoppingCart, Package, Zap, BadgeCheck } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { productService } from '../../api';
import { useCartStore } from '../../store/cartStore';
import { useAuthStore } from '../../store/authStore';
import type { Product } from '../../types';
import StatusBadge from '../../components/StatusBadge';
import toast from 'react-hot-toast';

interface ProductGridProps {
  onProductClick: (product: Product) => void;
  categorySlug?: string | null;
  /** Buy Now: bypass cart and go straight to checkout with this item */
  onBuyNow?: (product: Product) => void;
}

export default function ProductGrid({ onProductClick, categorySlug, onBuyNow }: ProductGridProps) {
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const { addItem } = useCartStore();
  const { user } = useAuthStore();

  useEffect(() => { loadProducts(); }, []);

  const loadProducts = async () => {
    setLoading(true);
    try {
      const response = await productService.getAll();
      setProducts((response.data || []).filter((p: Product) => p.status === 'AVAILABLE'));
    } catch (error) {
      console.error('Failed to load products', error);
      setProducts([]);
    } finally {
      setLoading(false);
    }
  };

  const filteredProducts = products.filter((product) => {
    const matchesSearch =
      product.name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      product.description?.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesCategory = !categorySlug || (product as any).categorySlug === categorySlug;
    return matchesSearch && matchesCategory;
  });

  const handleAddToCart = (e: React.MouseEvent, product: Product) => {
    e.stopPropagation();
    addItem(product);
    toast.success(`${product.name} added to cart`);
  };

  const handleBuyNow = (e: React.MouseEvent, product: Product) => {
    e.stopPropagation();
    onBuyNow?.(product);
  };

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div className="h-8 w-40 bg-slate-200 rounded-lg animate-pulse" />
          <div className="h-10 w-64 bg-slate-200 rounded-xl animate-pulse" />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="card overflow-hidden animate-pulse">
              <div className="aspect-square bg-slate-100" />
              <div className="p-4 space-y-3">
                <div className="h-4 bg-slate-100 rounded w-3/4" />
                <div className="h-3 bg-slate-100 rounded w-full" />
                <div className="h-8 bg-slate-100 rounded-lg mt-4" />
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="section-title">Hệ thống Quản lý Đơn hàng - Điểm bán (POS)</h2>
          <p className="text-sm text-slate-500 mt-0.5">
            {filteredProducts.length} mặt hàng đang kinh doanh
          </p>
        </div>
        <div className="relative sm:w-72">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
          <input
            type="text" value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Tìm kiếm mặt hàng..."
            className="input-field pl-10 py-2.5"
          />
        </div>
      </div>

      {filteredProducts.length === 0 ? (
        <div className="card text-center py-16">
          <div className="w-16 h-16 bg-surface-100 rounded-2xl flex items-center justify-center mx-auto mb-4">
            <Package className="w-8 h-8 text-slate-400" />
          </div>
          <h3 className="text-base font-semibold text-slate-900 mb-1">Không tìm thấy mặt hàng</h3>
          <p className="text-sm text-slate-500">
            {searchQuery ? 'Thử từ khóa khác' : 'Hiện chưa có hàng hóa để bày bán'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
          <AnimatePresence>
            {filteredProducts.map((product, index) => {
              const isOwner = !!user && user.id === product.ownerId;
              return (
                <motion.div
                  key={product.id}
                  initial={{ opacity: 0, y: 16 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.95 }}
                  transition={{ delay: index * 0.04, duration: 0.25 }}
                  whileHover={{ y: -3 }}
                  onClick={() => onProductClick(product)}
                  className="card-hover overflow-hidden group border border-slate-100 cursor-pointer"
                >
                  {/* Image */}
                  <div className="aspect-[4/3] bg-surface-100 relative overflow-hidden">
                    {product.productImageUrl ? (
                      <img src={product.productImageUrl} alt={product.name}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" />
                    ) : (
                      <div className="flex items-center justify-center h-full">
                        <Package className="w-12 h-12 text-slate-300" />
                      </div>
                    )}
                    <div className="absolute top-2.5 right-2.5">
                      <StatusBadge status={product.status || 'AVAILABLE'} />
                    </div>
                    {/* Owner badge overlay */}
                    {isOwner && (
                      <div className="absolute inset-0 bg-indigo-900/10 flex items-end">
                        <div className="w-full bg-indigo-600/90 text-white text-[10px] font-bold uppercase tracking-wider text-center py-1 flex items-center justify-center gap-1">
                          <BadgeCheck className="w-3 h-3" /> Hàng hóa tại quầy
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="p-4">
                    <h3 className="font-semibold text-slate-900 truncate group-hover:text-brand-600 transition-colors text-sm mb-1">
                      {product.name}
                    </h3>
                    <p className="text-xs text-slate-500 mb-3 line-clamp-2 leading-relaxed">{product.description}</p>

                    <div className="flex items-end justify-between mb-3">
                      <span className="text-xl font-bold text-slate-900">
                        {Number(product.price).toLocaleString('vi-VN')}đ
                      </span>
                      <span className="text-xs text-slate-400">{product.stockQuantity} left</span>
                    </div>

                    {product.seller && (
                      <div className="text-xs text-slate-400 mb-3 truncate bg-slate-50 border border-slate-100 px-2 py-1 rounded inline-block">
                        by <span className="text-slate-600 font-medium">{product.seller.fullName}</span>
                      </div>
                    )}

                    {/* ── Action buttons ── */}
                    {isOwner ? (
                      // Owner sees info badge — no buy buttons
                      <div className="flex items-center justify-center gap-1.5 py-2 bg-indigo-50 rounded-xl border border-indigo-100">
                        <BadgeCheck className="w-3.5 h-3.5 text-indigo-500" />
                        <span className="text-xs font-semibold text-indigo-600">Hàng hóa tại quầy</span>
                      </div>
                    ) : (
                      <div className="flex gap-2" onClick={(e) => e.stopPropagation()}>
                        {/* Add to Invoice */}
                        <motion.button
                          whileHover={{ scale: 1.03 }} whileTap={{ scale: 0.97 }}
                          onClick={(e) => handleAddToCart(e, product)}
                          className="flex-1 flex items-center justify-center gap-1.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-semibold transition"
                        >
                          <ShoppingCart className="w-3.5 h-3.5" /> Thêm vào hóa đơn
                        </motion.button>
                        {/* Quick POS */}
                        <motion.button
                          whileHover={{ scale: 1.03 }} whileTap={{ scale: 0.97 }}
                          onClick={(e) => handleBuyNow(e, product)}
                          className="flex-1 flex items-center justify-center gap-1.5 py-2 btn-primary rounded-xl text-xs font-semibold shadow-sm"
                        >
                          <Zap className="w-3.5 h-3.5" /> Lên đơn nhanh
                        </motion.button>
                      </div>
                    )}
                  </div>
                </motion.div>
              );
            })}
          </AnimatePresence>
        </div>
      )}
    </div>
  );
}
