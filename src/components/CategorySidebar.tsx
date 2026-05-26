import { useState, useEffect } from 'react';
import { ChevronRight, Tag, Layers } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { buildCategoryTree } from '../api/categoryService';
import categoryService from '../api/categoryService';
import type { Category } from '../types';

// ============================================================
// CategorySidebar — Hierarchical accordion-style category tree
// Fetches flat list from /api/categories, builds tree client-side
// ============================================================

interface CategorySidebarProps {
  /** Called when user selects a category. Passes slug, or null to reset */
  onSelectCategory: (slug: string | null) => void;
  /** Currently active category slug */
  activeSlug?: string | null;
}

interface CategoryNodeProps {
  category: Category;
  depth: number;
  activeSlug?: string | null;
  onSelect: (slug: string | null) => void;
}

/** Renders a single category node and its children recursively */
function CategoryNode({ category, depth, activeSlug, onSelect }: CategoryNodeProps) {
  const hasChildren = category.children && category.children.length > 0;
  const [isOpen, setIsOpen] = useState(false);
  const isActive = activeSlug === category.slug;

  const handleClick = () => {
    if (hasChildren) {
      setIsOpen((prev) => !prev);
    }
    onSelect(isActive ? null : category.slug);
  };

  return (
    <div>
      <button
        onClick={handleClick}
        className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-sm transition-all duration-150 group ${
          isActive
            ? 'bg-indigo-50 text-indigo-700 font-semibold'
            : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
        }`}
        style={{ paddingLeft: `${12 + depth * 16}px` }}
      >
        {depth === 0 ? (
          <Tag className={`w-3.5 h-3.5 flex-shrink-0 ${isActive ? 'text-indigo-500' : 'text-slate-400'}`} />
        ) : (
          <span className="w-1.5 h-1.5 rounded-full bg-slate-300 flex-shrink-0" />
        )}
        <span className="flex-1 text-left truncate">{category.name}</span>
        {hasChildren && (
          <motion.div
            animate={{ rotate: isOpen ? 90 : 0 }}
            transition={{ duration: 0.2 }}
            className="flex-shrink-0"
          >
            <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
          </motion.div>
        )}
      </button>

      {/* Animated children list */}
      <AnimatePresence initial={false}>
        {hasChildren && isOpen && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2, ease: 'easeInOut' }}
            className="overflow-hidden"
          >
            {category.children!.map((child) => (
              <CategoryNode
                key={child.id}
                category={child}
                depth={depth + 1}
                activeSlug={activeSlug}
                onSelect={onSelect}
              />
            ))}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export default function CategorySidebar({ onSelectCategory, activeSlug }: CategorySidebarProps) {
  const [tree, setTree] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchCategories = async () => {
      try {
        const response = await categoryService.getAll();
        const flat = response.data || [];
        setTree(buildCategoryTree(flat));
      } catch (err) {
        console.error('[CategorySidebar] Failed to fetch categories:', err);
        setTree([]);
      } finally {
        setLoading(false);
      }
    };
    fetchCategories();
  }, []);

  return (
    <aside className="w-full bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
      {/* Header */}
      <div className="px-4 py-3.5 border-b border-slate-100 flex items-center gap-2">
        <Layers className="w-4 h-4 text-indigo-500" />
        <span className="text-sm font-semibold text-slate-800">Nhóm ngành hàng</span>
      </div>

      <div className="p-2">
        {/* "All Products" reset button */}
        <button
          onClick={() => onSelectCategory(null)}
          className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-sm transition-all duration-150 mb-1 ${
            !activeSlug
              ? 'bg-indigo-50 text-indigo-700 font-semibold'
              : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
          }`}
        >
          <Tag className="w-3.5 h-3.5 flex-shrink-0 text-slate-400" />
          <span>Tất cả hàng hóa</span>
        </button>

        {loading ? (
          // Skeleton loader
          <div className="space-y-1 mt-1">
            {Array.from({ length: 6 }).map((_, i) => (
              <div
                key={i}
                className="h-8 bg-slate-100 rounded-xl animate-pulse"
                style={{ width: `${80 - i * 5}%` }}
              />
            ))}
          </div>
        ) : tree.length === 0 ? (
          <p className="text-xs text-slate-400 px-3 py-2">Chưa có nhóm ngành hàng</p>
        ) : (
          <div className="space-y-0.5">
            {tree.map((cat) => (
              <CategoryNode
                key={cat.id}
                category={cat}
                depth={0}
                activeSlug={activeSlug}
                onSelect={onSelectCategory}
              />
            ))}
          </div>
        )}
      </div>
    </aside>
  );
}
