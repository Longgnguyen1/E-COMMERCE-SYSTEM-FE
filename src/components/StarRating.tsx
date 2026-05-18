import { useState } from 'react';
import { Star } from 'lucide-react';
import { motion } from 'framer-motion';

// ============================================================
// StarRating — Interactive 1-5 star input with display mode
// ============================================================

interface StarRatingProps {
  /** Current rating value (1-5) */
  value: number;
  /** If true, renders as display-only (no interaction) */
  readOnly?: boolean;
  /** Star size in pixels (default: 20) */
  size?: number;
  /** Callback when user selects a rating */
  onChange?: (rating: number) => void;
}

export default function StarRating({ value, readOnly = false, size = 20, onChange }: StarRatingProps) {
  const [hovered, setHovered] = useState<number>(0);

  const displayValue = hovered || value;

  return (
    <div
      className="flex items-center gap-0.5"
      onMouseLeave={() => !readOnly && setHovered(0)}
      role={readOnly ? 'img' : 'group'}
      aria-label={`${value} out of 5 stars`}
    >
      {[1, 2, 3, 4, 5].map((star) => {
        const isFilled = star <= displayValue;

        return (
          <motion.button
            key={star}
            type="button"
            disabled={readOnly}
            onMouseEnter={() => !readOnly && setHovered(star)}
            onClick={() => !readOnly && onChange?.(star)}
            whileTap={!readOnly ? { scale: 1.3 } : {}}
            whileHover={!readOnly ? { scale: 1.15 } : {}}
            transition={{ type: 'spring', stiffness: 400, damping: 15 }}
            className={`focus:outline-none ${readOnly ? 'cursor-default' : 'cursor-pointer'}`}
            aria-label={`${star} star${star !== 1 ? 's' : ''}`}
          >
            <Star
              style={{ width: size, height: size }}
              className={`transition-colors duration-100 ${
                isFilled
                  ? 'fill-amber-400 text-amber-400'
                  : 'fill-transparent text-slate-300'
              }`}
            />
          </motion.button>
        );
      })}
    </div>
  );
}
