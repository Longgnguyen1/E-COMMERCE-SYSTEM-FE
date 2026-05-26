import { useState } from 'react';
import { AnimatePresence } from 'framer-motion';
import ProductGrid from './ProductGrid';
import ProductDetail from './ProductDetail';
import CategorySidebar from '../../components/CategorySidebar';
import type { Product } from '../../types';

interface MarketplacePageProps {
  onBuyNow?: (product: Product) => void;
}

export default function MarketplacePage({ onBuyNow }: MarketplacePageProps) {
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [activeCategory, setActiveCategory] = useState<string | null>(null);

  const handleBuyNow = (product: Product) => {
    setSelectedProduct(null); // close detail modal if open
    onBuyNow?.(product);
  };

  return (
    <>
      <div className="flex gap-6 items-start">
        <div className="hidden md:block w-56 flex-shrink-0 sticky top-24">
          <CategorySidebar onSelectCategory={setActiveCategory} activeSlug={activeCategory} />
        </div>
        <div className="flex-1 min-w-0">
          <ProductGrid
            onProductClick={setSelectedProduct}
            categorySlug={activeCategory}
            onBuyNow={handleBuyNow}
          />
        </div>
      </div>

      <AnimatePresence>
        {selectedProduct && (
          <ProductDetail
            product={selectedProduct}
            onClose={() => setSelectedProduct(null)}
            onBuyNow={handleBuyNow}
          />
        )}
      </AnimatePresence>
    </>
  );
}
