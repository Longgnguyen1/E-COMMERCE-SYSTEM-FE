import { useState, useEffect, useRef } from 'react';
import { X, Camera, ChevronDown, Tag } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { productService } from '../../api';
import categoryService, { buildCategoryTree } from '../../api/categoryService';
import { useAuthStore } from '../../store/authStore';
import type { Product, Category } from '../../types';
import toast from 'react-hot-toast';

// ============================================================
// ProductForm — Create / Edit a product
// Feature: Category tree combobox (GET /api/categories)
// Owner UUID is extracted from the JWT on the backend — never sent here.
// ============================================================

interface ProductFormProps {
  product?: Product | null;
  onClose: () => void;
  onSuccess: () => void;
}

// ─── Flatten category tree for <select> with visual indentation ───────────────
interface FlatOption {
  id: string;
  label: string;
  depth: number;
}

function flattenTree(nodes: Category[], depth = 0): FlatOption[] {
  return nodes.flatMap((node) => [
    { id: node.id, label: node.name, depth },
    ...flattenTree(node.children ?? [], depth + 1),
  ]);
}

export default function ProductForm({ product, onClose, onSuccess }: ProductFormProps) {
  const { user } = useAuthStore();
  const [loading, setLoading] = useState(false);
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string>('');

  // ── Category state ────────────────────────────────────────────
  const [categoryOptions, setCategoryOptions] = useState<FlatOption[]>([]);
  const [selectedCategoryId, setSelectedCategoryId] = useState<string>('');
  const [catLoading, setCatLoading] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const [formData, setFormData] = useState({
    name: '',
    description: '',
    price: '',
    stockQuantity: '',
    status: 'AVAILABLE' as 'AVAILABLE' | 'OUT_OF_STOCK' | 'HIDDEN',
    warehouse: '',
  });

  // ── Populate form when editing an existing product ────────────
  useEffect(() => {
    if (product) {
      setFormData({
        name: product.name,
        description: product.description,
        price: product.price.toString(),
        stockQuantity: product.stockQuantity.toString(),
        status: product.status || 'AVAILABLE',
        warehouse: product.warehouse || '',
      });
      setImagePreview(product.productImageUrl || '');
      // Pre-select the product's existing category if present
      if ((product as any).categoryId) {
        setSelectedCategoryId((product as any).categoryId);
      }
    }
  }, [product]);

  // ── Fetch category tree on mount ──────────────────────────────
  useEffect(() => {
    const fetchCategories = async () => {
      setCatLoading(true);
      try {
        const res = await categoryService.getAll();
        const tree = buildCategoryTree(res.data);
        setCategoryOptions(flattenTree(tree));
      } catch (err) {
        console.error('[ProductForm] Failed to load categories:', err);
        toast.error('Could not load categories.');
      } finally {
        setCatLoading(false);
      }
    };
    fetchCategories();
  }, []);

  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setImageFile(file);
      setImagePreview(URL.createObjectURL(file));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;

    setLoading(true);

    try {
      if (product) {
        // ── UPDATE existing product ──────────────────────────────
        await productService.update(product.id, {
          name: formData.name,
          description: formData.description,
          price: parseFloat(formData.price),
          stockQuantity: parseInt(formData.stockQuantity),
          status: parseInt(formData.stockQuantity) > 0 ? 'AVAILABLE' : 'OUT_OF_STOCK',
          warehouse: formData.warehouse,
          // categoryId update only when user re-selected one
          ...(selectedCategoryId ? { categoryId: selectedCategoryId } : {}),
        });

        if (imageFile) {
          await productService.uploadImage(product.id, imageFile);
        }
        toast.success('Product updated successfully!');
      } else {
        // ── CREATE new product (2-step: JSON → image upload) ─────
        const response = await productService.create({
          name: formData.name,
          description: formData.description,
          price: parseFloat(formData.price),
          stockQuantity: parseInt(formData.stockQuantity),
          productCode: 'PROD-' + Date.now(),
          // Pass the selected category UUID to the backend
          ...(selectedCategoryId ? { categoryId: selectedCategoryId } : {}),
        });

        const newProduct = response.data;

        if (imageFile && newProduct.id) {
          await productService.uploadImage(newProduct.id, imageFile);
        }

        toast.success('Product created successfully!');
      }
      onSuccess();
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Failed to save product');
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 bg-black/40 backdrop-blur-sm flex items-end sm:items-center justify-center z-50 p-0 sm:p-4"
      onClick={onClose}
    >
      <motion.div
        initial={{ y: 40, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        exit={{ y: 40, opacity: 0 }}
        transition={{ type: 'spring', damping: 28, stiffness: 300 }}
        onClick={(e) => e.stopPropagation()}
        className="bg-white rounded-t-3xl sm:rounded-2xl shadow-elevated max-w-2xl w-full max-h-[92vh] overflow-y-auto"
      >
        {/* ── Modal Header ─────────────────────────────────────── */}
        <div className="sticky top-0 bg-white/95 backdrop-blur border-b border-slate-100 px-6 py-4 flex items-center justify-between z-10 rounded-t-3xl sm:rounded-t-2xl">
          <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
            {product ? 'Edit Product' : 'New Product'}
          </span>
          <button
            onClick={onClose}
            className="w-8 h-8 flex items-center justify-center bg-surface-100 hover:bg-surface-200 rounded-lg transition-colors"
          >
            <X className="w-4 h-4 text-slate-600" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-5">
          {/* ── Product Image ───────────────────────────────────── */}
          <div className="space-y-1.5">
            <label className="block text-sm font-medium text-slate-700">Product Image</label>
            <div
              className="mt-2 relative w-full h-48 rounded-xl border-2 border-dashed border-slate-300 bg-slate-50 flex flex-col items-center justify-center cursor-pointer overflow-hidden hover:bg-slate-100 transition"
              onClick={() => fileInputRef.current?.click()}
            >
              {imagePreview ? (
                <>
                  <img src={imagePreview} alt="Preview" className="w-full h-full object-cover" />
                  <div className="absolute inset-0 bg-black/40 flex items-center justify-center opacity-0 hover:opacity-100 transition">
                    <span className="text-white font-medium flex items-center gap-2">
                      <Camera className="w-5 h-5" /> Change Image
                    </span>
                  </div>
                </>
              ) : (
                <div className="text-center">
                  <Camera className="w-8 h-8 text-slate-400 mx-auto mb-2" />
                  <span className="text-sm font-medium text-slate-500">Click to upload image</span>
                </div>
              )}
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={handleImageChange}
              />
            </div>
          </div>

          {/* ── Product Name ────────────────────────────────────── */}
          <div className="space-y-1.5">
            <label className="block text-sm font-medium text-slate-700">Product Name</label>
            <input
              type="text"
              required
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              className="input-field"
              placeholder="e.g., Giày Sneaker Nam"
            />
          </div>

          {/* ── Description ─────────────────────────────────────── */}
          <div className="space-y-1.5">
            <label className="block text-sm font-medium text-slate-700">Description</label>
            <textarea
              required
              value={formData.description}
              onChange={(e) => setFormData({ ...formData, description: e.target.value })}
              rows={4}
              className="input-field resize-none"
              placeholder="Describe your product..."
            />
          </div>

          {/* ── Category Tree Combobox ──────────────────────────── */}
          <div className="space-y-1.5">
            <label className="block text-sm font-medium text-slate-700 flex items-center gap-1.5">
              <Tag className="w-3.5 h-3.5 text-slate-400" />
              Category
            </label>
            <div className="relative">
              <select
                id="product-category-select"
                value={selectedCategoryId}
                onChange={(e) => setSelectedCategoryId(e.target.value)}
                disabled={catLoading}
                className="input-field appearance-none pr-9 disabled:opacity-60 disabled:cursor-wait"
              >
                <option value="">
                  {catLoading ? 'Loading categories...' : '— Select a category (optional) —'}
                </option>
                {categoryOptions.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {/* Unicode non-breaking spaces create visual depth for sub-categories */}
                    {'\u00a0'.repeat(opt.depth * 4)}{opt.depth > 0 ? '↳ ' : ''}{opt.label}
                  </option>
                ))}
              </select>
              <ChevronDown className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            </div>

            {/* Selected category confirmation badge */}
            <AnimatePresence>
              {selectedCategoryId && (
                <motion.div
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  exit={{ opacity: 0, height: 0 }}
                  className="overflow-hidden"
                >
                  <div className="flex items-center gap-1.5 mt-1">
                    <span className="text-xs text-indigo-600 font-medium bg-indigo-50 px-2 py-0.5 rounded-full">
                      ✓ {categoryOptions.find((o) => o.id === selectedCategoryId)?.label}
                    </span>
                    <button
                      type="button"
                      onClick={() => setSelectedCategoryId('')}
                      className="text-xs text-slate-400 hover:text-slate-600 transition-colors"
                    >
                      ✕ Clear
                    </button>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* ── Price & Stock ────────────────────────────────────── */}
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="block text-sm font-medium text-slate-700">Price (VND)</label>
              <input
                type="number"
                required
                min="0"
                value={formData.price}
                onChange={(e) => setFormData({ ...formData, price: e.target.value })}
                className="input-field"
                placeholder="500000"
              />
            </div>
            <div className="space-y-1.5">
              <label className="block text-sm font-medium text-slate-700">Stock Quantity</label>
              <input
                type="number"
                required
                min="0"
                value={formData.stockQuantity}
                onChange={(e) => setFormData({ ...formData, stockQuantity: e.target.value })}
                className="input-field"
                placeholder="100"
              />
            </div>
          </div>

          {/* ── Warehouse ────────────────────────────────────────── */}
          <div className="space-y-1.5">
            <label className="block text-sm font-medium text-slate-700">Warehouse (Optional)</label>
            <input
              type="text"
              value={formData.warehouse}
              onChange={(e) => setFormData({ ...formData, warehouse: e.target.value })}
              className="input-field"
              placeholder="e.g., Kho Quận 1"
            />
          </div>

          {/* ── Actions ──────────────────────────────────────────── */}
          <div className="flex gap-3 pt-4 border-t border-slate-100">
            <motion.button
              type="button"
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              onClick={onClose}
              className="btn-secondary flex-1 py-2.5"
            >
              Cancel
            </motion.button>
            <motion.button
              type="submit"
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              disabled={loading}
              className="btn-primary flex-1 py-2.5"
            >
              {loading ? (
                <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin mx-auto" />
              ) : product ? (
                'Update Product'
              ) : (
                'Create Product'
              )}
            </motion.button>
          </div>
        </form>
      </motion.div>
    </motion.div>
  );
}
