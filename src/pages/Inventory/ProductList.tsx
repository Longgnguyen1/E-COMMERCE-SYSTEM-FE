import { useState, useEffect, useRef } from 'react';
import { Plus, CreditCard as Edit2, Trash2, Package, FileSpreadsheet, Loader2 } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { productService } from '../../api';
import api from '../../api/axiosConfig';
import { useAuthStore } from '../../store/authStore';
import type { Product } from '../../types';
import StatusBadge from '../../components/StatusBadge';
import ProductForm from './ProductForm';
import toast from 'react-hot-toast';

// ============================================================
// ProductList — Branch inventory page
// Includes: manual add, inline edit/delete, Excel bulk import
// SECURITY: No branchId passed manually — backend extracts from JWT
// ============================================================

export default function ProductList() {
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [importLoading, setImportLoading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { user } = useAuthStore();

  useEffect(() => { loadProducts(); }, [user]);

  const loadProducts = async () => {
    if (!user) return;
    setLoading(true);
    try {
      const response = await productService.getMyProducts();
      const myProducts = [...response.data].sort((a: Product, b: Product) =>
        new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime()
      );
      setProducts(myProducts);
    } catch (err) {
      toast.error('Không thể tải danh sách hàng hóa');
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  // ── Excel Import ──────────────────────────────────────────────
  // SPEC: Backend handles all Excel parsing; frontend only sends
  // the raw file as multipart/form-data. branchId is NOT sent —
  // the backend extracts it from the JWT Authentication context.
  const handleImportExcel = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFile = e.target.files?.[0];
    if (!selectedFile) return;

    // Reset input so the same file can be re-selected if needed
    e.target.value = '';

    const formData = new FormData();
    formData.append('file', selectedFile);

    setImportLoading(true);
    const importToast = toast.loading('Đang nhập dữ liệu từ Excel...');

    try {
      // POST /api/products/import — JWT auto-injected by axios interceptor
      const response = await api.post('/products/import', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });

      const count =
        response.data?.importedCount ??
        response.data?.count ??
        response.data?.total ??
        (Array.isArray(response.data) ? response.data.length : null);

      toast.success(
        count != null
          ? `✅ Nhập thành công ${count} mặt hàng từ file Excel`
          : '✅ Import Excel thành công!',
        { id: importToast }
      );

      // Refresh list to show newly imported products
      await loadProducts();
    } catch (err: any) {
      const msg =
        err.response?.data?.message ||
        err.response?.data?.error ||
        'Import thất bại. Kiểm tra định dạng file Excel.';
      toast.error(msg, { id: importToast });
      console.error('[Excel Import]', err);
    } finally {
      setImportLoading(false);
    }
  };

  const handleDelete = async (productId: string) => {
    if (!confirm('Bạn có chắc muốn xóa mặt hàng này? Thao tác không thể hoàn tác.')) return;
    try {
      await productService.delete(productId);
      setProducts(products.filter(p => p.id !== productId));
      toast.success('Đã xóa mặt hàng thành công');
    } catch (err) {
      toast.error('Xóa thất bại, vui lòng thử lại');
      console.error(err);
    }
  };

  const handleFormSuccess = () => {
    setShowForm(false);
    setEditingProduct(null);
    loadProducts();
  };

  // ── Skeleton loader ───────────────────────────────────────────
  if (loading) {
    return (
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div className="h-8 w-48 bg-slate-200 rounded-lg animate-pulse" />
          <div className="flex gap-2">
            <div className="h-10 w-36 bg-slate-200 rounded-lg animate-pulse" />
            <div className="h-10 w-32 bg-slate-200 rounded-lg animate-pulse" />
          </div>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="card overflow-hidden animate-pulse">
              <div className="aspect-square bg-slate-100" />
              <div className="p-4 space-y-3">
                <div className="h-4 bg-slate-100 rounded w-3/4" />
                <div className="h-3 bg-slate-100 rounded w-full" />
                <div className="h-8 bg-slate-100 rounded mt-4" />
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* ── Action bar ──────────────────────────────────────────── */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="section-title">Hàng hóa Chi nhánh</h2>
          <p className="text-sm text-slate-500 mt-1">Quản lý danh mục hàng hóa tại quầy</p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {/* ── Excel Import button ──────────────────────────────── */}
          {/* Hidden file input — only .xlsx and .xls accepted */}
          <input
            ref={fileInputRef}
            type="file"
            accept=".xlsx,.xls"
            className="hidden"
            onChange={handleImportExcel}
          />
          <motion.button
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
            onClick={() => fileInputRef.current?.click()}
            disabled={importLoading}
            className="flex items-center gap-2 px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white rounded-xl font-medium text-sm transition shadow-sm"
          >
            {importLoading ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <FileSpreadsheet className="w-4 h-4" />
            )}
            {importLoading ? 'Đang import...' : 'Import Excel'}
          </motion.button>

          {/* ── Manual add button ─────────────────────────────────── */}
          <motion.button
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
            onClick={() => setShowForm(true)}
            className="btn-primary"
          >
            <Plus className="w-4 h-4" />
            Thêm hàng hóa
          </motion.button>
        </div>
      </div>

      {/* ── Product grid ─────────────────────────────────────────── */}
      {products.length === 0 ? (
        <div className="card text-center py-16">
          <div className="w-16 h-16 bg-surface-100 rounded-2xl flex items-center justify-center mx-auto mb-4">
            <Package className="w-8 h-8 text-slate-400" />
          </div>
          <h3 className="text-base font-semibold text-slate-900 mb-1">Chưa có hàng hóa</h3>
          <p className="text-sm text-slate-500 mb-6">Thêm thủ công hoặc import từ file Excel để bắt đầu</p>
          <div className="flex justify-center gap-3">
            <motion.button
              whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }}
              onClick={() => fileInputRef.current?.click()}
              disabled={importLoading}
              className="flex items-center gap-2 px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-medium text-sm transition"
            >
              <FileSpreadsheet className="w-4 h-4" /> Import Excel
            </motion.button>
            <motion.button
              whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }}
              onClick={() => setShowForm(true)}
              className="btn-primary"
            >
              <Plus className="w-4 h-4" /> Thêm hàng hóa
            </motion.button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          <AnimatePresence>
            {products.map((product, index) => (
              <motion.div
                key={product.id}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.95 }}
                transition={{ delay: index * 0.03 }}
                className="card overflow-hidden group"
              >
                <div className="aspect-square bg-surface-100 relative overflow-hidden">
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
                  <h3 className="font-semibold text-slate-900 truncate text-sm mb-1">{product.name}</h3>
                  <p className="text-xs text-slate-500 mb-4 line-clamp-2">{product.description}</p>

                  <div className="flex items-end justify-between mb-4">
                    <span className="text-xl font-bold text-slate-900">
                      {Number(product.price).toLocaleString('vi-VN')}đ
                    </span>
                    <span className={`text-xs font-semibold ${product.stockQuantity > 0 ? 'text-green-600' : 'text-red-600'}`}>
                      {product.stockQuantity > 0 ? `${product.stockQuantity} tồn kho` : 'Hết hàng'}
                    </span>
                  </div>

                  <div className="flex gap-2">
                    <motion.button
                      whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.97 }}
                      onClick={() => { setEditingProduct(product); setShowForm(true); }}
                      className="flex-1 flex items-center justify-center gap-1.5 px-3 py-2 bg-surface-100 text-slate-700 rounded-lg hover:bg-surface-200 transition-all duration-150 text-xs font-medium"
                    >
                      <Edit2 className="w-3.5 h-3.5" /> Sửa
                    </motion.button>
                    <motion.button
                      whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.97 }}
                      onClick={() => handleDelete(product.id)}
                      className="flex-1 flex items-center justify-center gap-1.5 px-3 py-2 bg-red-50 text-red-600 rounded-lg hover:bg-red-100 transition-all duration-150 text-xs font-medium"
                    >
                      <Trash2 className="w-3.5 h-3.5" /> Xóa
                    </motion.button>
                  </div>
                </div>
              </motion.div>
            ))}
          </AnimatePresence>
        </div>
      )}

      {/* ── Product form modal ────────────────────────────────────── */}
      <AnimatePresence>
        {showForm && (
          <ProductForm
            product={editingProduct}
            onClose={() => { setShowForm(false); setEditingProduct(null); }}
            onSuccess={handleFormSuccess}
          />
        )}
      </AnimatePresence>
    </div>
  );
}
