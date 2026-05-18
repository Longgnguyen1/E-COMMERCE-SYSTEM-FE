import { useState } from 'react';
import { AnimatePresence } from 'framer-motion';
import ProductGrid from './ProductGrid';
import ProductDetail from './ProductDetail';
import CategorySidebar from '../../components/CategorySidebar';
import type { Product } from '../../types';

export default function MarketplacePage() {
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [activeCategory, setActiveCategory] = useState<string | null>(null);

  return (
    <>
      {/* Responsive layout: sidebar (desktop) + product grid */}
      <div className="flex gap-6 items-start">
        {/* Category sidebar — hidden on mobile, visible md+ */}
        <div className="hidden md:block w-56 flex-shrink-0 sticky top-24">
          <CategorySidebar
            onSelectCategory={setActiveCategory}
            activeSlug={activeCategory}
          />
        </div>

        {/* Main product area */}
        <div className="flex-1 min-w-0">
          <ProductGrid
            onProductClick={setSelectedProduct}
            categorySlug={activeCategory}
          />
        </div>
      </div>

      <AnimatePresence>
        {selectedProduct && (
          <ProductDetail
            product={selectedProduct}
            onClose={() => setSelectedProduct(null)}
          />
        )}
      </AnimatePresence>
    </>
  );
}

