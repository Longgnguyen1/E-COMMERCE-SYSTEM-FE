import { useState } from 'react';
import { AnimatePresence } from 'framer-motion';
import ProductGrid from './ProductGrid';
import ProductDetail from './ProductDetail';
import type { Product } from '../../types';

export default function MarketplacePage() {
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);

  return (
    <>
      <ProductGrid onProductClick={setSelectedProduct} />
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
