import { useState, useEffect } from 'react';
import { Search, ShoppingCart, Package } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { productService } from '../../api';
import { useCartStore } from '../../store/cartStore';
import type { Product } from '../../types';
import StatusBadge from '../../components/StatusBadge';

interface ProductGridProps {
  onProductClick: (product: Product) => void;
  /** Filter by category slug — null means show all */
  categorySlug?: string | null;
}

export default function ProductGrid({ onProductClick, categorySlug }: ProductGridProps) {
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const { addItem } = useCartStore();

  useEffect(() => {
    loadProducts();
  }, []);

  const loadProducts = async () => {
    setLoading(true);
    try {
      const response = await productService.getAll();
      setProducts((response.data || []).filter((p: Product) => p.status === 'AVAILABLE'));
    } catch (error) {
      console.error('Failed to load products in marketplace', error);
      setProducts([]);
    } finally {
      setLoading(false);
    }
  };

  const filteredProducts = products.filter((product) => {
    const matchesSearch =
      product.name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      product.description?.toLowerCase().includes(searchQuery.toLowerCase());
    // Category filter — client-side slug match (extend to backend ?category=slug if needed)
    const matchesCategory = !categorySlug || (product as Product & { categorySlug?: string }).categorySlug === categorySlug;
    return matchesSearch && matchesCategory;
  });

  const handleAddToCart = (e: React.MouseEvent, product: Product) => {
    e.stopPropagation();
    addItem(product);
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
                <div className="h-3 bg-slate-100 rounded w-2/3" />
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
          <h2 className="section-title">Marketplace</h2>
          <p className="text-sm text-slate-500 mt-0.5">
            {filteredProducts.length} product{filteredProducts.length !== 1 ? 's' : ''} available
          </p>
        </div>
        <div className="relative sm:w-72">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search products..."
            className="input-field pl-10 py-2.5"
          />
        </div>
      </div>

      {filteredProducts.length === 0 ? (
        <div className="card text-center py-16">
          <div className="w-16 h-16 bg-surface-100 rounded-2xl flex items-center justify-center mx-auto mb-4">
            <Package className="w-8 h-8 text-slate-400" />
          </div>
          <h3 className="text-base font-semibold text-slate-900 mb-1">No products found</h3>
          <p className="text-sm text-slate-500">
            {searchQuery ? 'Try a different search term' : 'Check back later for new listings'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
          <AnimatePresence>
            {filteredProducts.map((product, index) => (
              <motion.div
                key={product.id}
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.95 }}
                transition={{ delay: index * 0.04, duration: 0.25 }}
                whileHover={{ y: -3 }}
                onClick={() => onProductClick(product)}
                className="card-hover overflow-hidden group border border-slate-100"
              >
                <div className="aspect-[4/3] bg-surface-100 relative overflow-hidden">
                  {product.productImageUrl ? (
                    <img
                      src={product.productImageUrl}
                      alt={product.name}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                    />
                  ) : (
                    <div className="flex items-center justify-center h-full">
                      <Package className="w-12 h-12 text-slate-300" />
                    </div>
                  )}
                  <div className="absolute top-2.5 right-2.5">
                    <StatusBadge status={product.status || 'AVAILABLE'} />
                  </div>
                </div>

                <div className="p-4">
                  <h3 className="font-semibold text-slate-900 truncate group-hover:text-brand-600 transition-colors text-sm mb-1">
                    {product.name}
                  </h3>
                  <p className="text-xs text-slate-500 mb-3 line-clamp-2 leading-relaxed">{product.description}</p>

                  <div className="flex items-end justify-between mb-3">
                    <span className="text-xl font-bold text-slate-900">${Number(product.price).toFixed(2)}</span>
                    <span className="text-xs text-slate-400">{product.stockQuantity} left</span>
                  </div>

                  {product.seller && (
                    <div className="text-xs text-slate-400 mb-3 truncate bg-slate-50 border border-slate-100 px-2 py-1 rounded inline-block">
                      by <span className="text-slate-600 font-medium">{product.seller.fullName}</span>
                    </div>
                  )}

                  <motion.button
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.97 }}
                    onClick={(e) => handleAddToCart(e, product)}
                    className="btn-primary w-full py-2 text-xs shadow-sm mt-1"
                  >
                    <ShoppingCart className="w-3.5 h-3.5" />
                    Add to Cart
                  </motion.button>
                </div>
              </motion.div>
            ))}
          </AnimatePresence>
        </div>
      )}
    </div>
  );
}
