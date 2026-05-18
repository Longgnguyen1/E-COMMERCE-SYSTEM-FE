import { useState, useEffect } from 'react';
import { Heart } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import toast from 'react-hot-toast';
import wishlistService from '../api/wishlistService';

// ============================================================
// WishlistButton — Heart toggle with "pop" animation
// Uses Toggle mechanism: calls /api/wishlist/toggle
// userId is extracted from JWT on the backend — never sent here
// ============================================================

interface WishlistButtonProps {
  productId: string;
  /** Initial state from a pre-fetched wishlist list */
  initialWishlisted?: boolean;
  /** Optional className for positioning */
  className?: string;
}

export default function WishlistButton({
  productId,
  initialWishlisted = false,
  className = '',
}: WishlistButtonProps) {
  const [wishlisted, setWishlisted] = useState(initialWishlisted);
  const [loading, setLoading] = useState(false);
  const [animating, setAnimating] = useState(false);

  // Sync with external state when prop changes
  useEffect(() => {
    setWishlisted(initialWishlisted);
  }, [initialWishlisted]);

  const handleToggle = async (e: React.MouseEvent) => {
    e.stopPropagation(); // Don't propagate to parent card click
    if (loading) return;

    // Optimistic update
    const nextState = !wishlisted;
    setWishlisted(nextState);
    setAnimating(true);

    try {
      setLoading(true);
      const response = await wishlistService.toggle(productId);
      const { status } = response.data;
      // Confirm state from backend
      setWishlisted(status === 'ADDED');
      toast.success(status === 'ADDED' ? 'Added to wishlist ❤️' : 'Removed from wishlist', {
        duration: 2000,
        position: 'bottom-center',
      });
    } catch (err) {
      // Revert optimistic update on error
      setWishlisted(!nextState);
      toast.error('Failed to update wishlist');
      console.error('[WishlistButton] Toggle failed:', err);
    } finally {
      setLoading(false);
    }
  };

  return (
    <motion.button
      type="button"
      onClick={handleToggle}
      disabled={loading}
      whileTap={{ scale: 0.85 }}
      className={`relative flex items-center justify-center w-9 h-9 rounded-xl border transition-all duration-150 focus:outline-none ${
        wishlisted
          ? 'bg-red-50 border-red-200 hover:bg-red-100'
          : 'bg-white border-slate-200 hover:bg-slate-50'
      } ${className}`}
      aria-label={wishlisted ? 'Remove from wishlist' : 'Add to wishlist'}
      title={wishlisted ? 'Remove from wishlist' : 'Add to wishlist'}
    >
      {/* Pop burst particles */}
      <AnimatePresence>
        {animating && wishlisted && (
          <>
            {[...Array(6)].map((_, i) => (
              <motion.span
                key={i}
                initial={{ opacity: 1, scale: 0, x: 0, y: 0 }}
                animate={{
                  opacity: 0,
                  scale: 1,
                  x: Math.cos((i * 60 * Math.PI) / 180) * 18,
                  y: Math.sin((i * 60 * Math.PI) / 180) * 18,
                }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.5, ease: 'easeOut' }}
                onAnimationComplete={() => setAnimating(false)}
                className="absolute w-1.5 h-1.5 rounded-full bg-red-400 pointer-events-none"
              />
            ))}
          </>
        )}
      </AnimatePresence>

      {/* Heart icon with scale spring */}
      <motion.div
        animate={
          animating
            ? { scale: [1, 1.5, 0.9, 1.2, 1] }
            : { scale: 1 }
        }
        transition={{ duration: 0.4, ease: 'easeOut' }}
      >
        <Heart
          className={`w-4.5 h-4.5 transition-colors duration-200 ${
            wishlisted ? 'fill-red-500 text-red-500' : 'fill-transparent text-slate-400'
          }`}
          style={{ width: 18, height: 18 }}
        />
      </motion.div>
    </motion.button>
  );
}
