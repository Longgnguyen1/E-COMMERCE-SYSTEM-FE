import { useState, useEffect, useRef, useCallback } from 'react';
import {
  Store, ChevronRight, Package, ArrowLeft, Plus, Pencil, Trash2, Save, X, Search,
  Loader2, Camera, Tag, ChevronDown, Eye, EyeOff
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { productService, categoryService, api } from '../../api';
import { buildCategoryTree } from '../../api/categoryService';
import type { Product, Category } from '../../types';
import toast from 'react-hot-toast';

// ─── Status configuration ──────────────────────────────────────
const STATUS_CFG: Record<string, { label: string; cls: string; dot: string }> = {
  AVAILABLE:    { label: 'Đang bán',  cls: 'bg-emerald-50 text-emerald-700 border-emerald-200',    dot: 'bg-emerald-500' },
  OUT_OF_STOCK: { label: 'Hết hàng',  cls: 'bg-amber-50 text-amber-700 border-amber-200',    dot: 'bg-amber-500' },
  HIDDEN:       { label: 'Đang ẩn',  cls: 'bg-slate-50 text-slate-600 border-slate-200',          dot: 'bg-slate-400' },
};

interface BranchUser {
  id: string;
  username: string;
  email: string;
  parentId: string;
}

interface FlatCategoryOption {
  id: string;
  label: string;
  depth: number;
}

function flattenCategoryTree(nodes: Category[], depth = 0): FlatCategoryOption[] {
  return nodes.flatMap((node) => [
    { id: node.id, label: node.name, depth },
    ...flattenCategoryTree(node.children ?? [], depth + 1),
  ]);
}

export default function BranchProductManager() {
  const [loading, setLoading] = useState(true);
  const [branches, setBranches] = useState<BranchUser[]>([]);
  const [allProducts, setAllProducts] = useState<Product[]>([]);
  const [selectedBranch, setSelectedBranch] = useState<BranchUser | null>(null);

  // Filter & Search inside branch products
  const [productSearch, setProductSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');

  // Product Form Modal state
  const [showFormModal, setShowFormModal] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [formLoading, setFormLoading] = useState(false);
  const [categories, setCategories] = useState<FlatCategoryOption[]>([]);
  const [selectedCategoryId, setSelectedCategoryId] = useState<string>('');
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [formData, setFormData] = useState({
    name: '',
    description: '',
    price: '',
    stockQuantity: '',
    status: 'AVAILABLE' as 'AVAILABLE' | 'OUT_OF_STOCK' | 'HIDDEN',
    warehouse: '',
    supplier: '',
  });

  // ─── Fetch branches & products ────────────────────────────────
  const loadInitialData = useCallback(async () => {
    setLoading(true);
    try {
      // 1. Fetch sub-branches
      const branchRes = await api.get('/branches');
      setBranches(branchRes.data || []);

      // 2. Fetch all products (for branch product counts)
      const productRes = await productService.getAll();
      setAllProducts(productRes.data || []);

      // 3. Fetch categories for forms
      const categoryRes = await categoryService.getAll();
      const tree = buildCategoryTree(categoryRes.data);
      setCategories(flattenCategoryTree(tree));

    } catch (err) {
      console.error('[BranchProductManager] Failed to load data:', err);
      toast.error('Không thể tải danh sách chi nhánh hoặc hàng hóa');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadInitialData();
  }, [loadInitialData]);

  // ─── Product list for currently selected branch ────────────────
  const branchProducts = allProducts.filter(
    p => p.ownerId === selectedBranch?.username
  );

  const displayedProducts = branchProducts.filter(p => {
    const matchSearch = p.name.toLowerCase().includes(productSearch.toLowerCase()) ||
                        p.productCode?.toLowerCase().includes(productSearch.toLowerCase());
    const matchStatus = statusFilter === 'ALL' || p.status === statusFilter;
    return matchSearch && matchStatus;
  });

  // ─── CRUD: Delete product ──────────────────────────────────────
  const handleDeleteProduct = async (productId: string) => {
    if (!window.confirm('Bạn có chắc chắn muốn xóa sản phẩm này? Thao tác không thể khôi phục.')) return;
    try {
      await productService.delete(productId);
      toast.success('Xóa sản phẩm thành công');
      // Refresh local list
      setAllProducts(prev => prev.filter(p => p.id !== productId));
    } catch {
      toast.error('Xóa sản phẩm thất bại');
    }
  };

  // ─── CRUD: Toggle status ────────────────────────────────────────
  const handleToggleStatus = async (product: Product) => {
    const nextStatus = product.status === 'AVAILABLE' ? 'HIDDEN' : 'AVAILABLE';
    try {
      await productService.update(product.id, { status: nextStatus });
      toast.success(`Đã chuyển trạng thái sang: ${nextStatus === 'AVAILABLE' ? 'Đang bán' : 'Tạm ẩn'}`);
      setAllProducts(prev => prev.map(p => p.id === product.id ? { ...p, status: nextStatus } : p));
    } catch {
      toast.error('Cập nhật trạng thái thất bại');
    }
  };

  // ─── Modal Form actions ─────────────────────────────────────────
  const openCreateModal = () => {
    setEditingProduct(null);
    setFormData({
      name: '',
      description: '',
      price: '',
      stockQuantity: '',
      status: 'AVAILABLE',
      warehouse: '',
      supplier: '',
    });
    setSelectedCategoryId('');
    setImageFile(null);
    setImagePreview('');
    setShowFormModal(true);
  };

  const openEditModal = (p: Product) => {
    setEditingProduct(p);
    setFormData({
      name: p.name,
      description: p.description,
      price: p.price.toString(),
      stockQuantity: p.stockQuantity.toString(),
      status: p.status || 'AVAILABLE',
      warehouse: p.warehouse || '',
      supplier: (p as any).supplier || '',
    });
    setSelectedCategoryId(p.categoryId || '');
    setImageFile(null);
    setImagePreview(p.productImageUrl || '');
    setShowFormModal(true);
  };

  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setImageFile(file);
      setImagePreview(URL.createObjectURL(file));
    }
  };

  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedBranch) return;

    setFormLoading(true);
    try {
      const payload = {
        name: formData.name,
        description: formData.description,
        price: parseFloat(formData.price),
        stockQuantity: parseInt(formData.stockQuantity),
        warehouse: formData.warehouse,
        supplier: formData.supplier,
        status: parseInt(formData.stockQuantity) > 0 ? formData.status : 'OUT_OF_STOCK',
        categoryId: selectedCategoryId || undefined,
        ownerId: selectedBranch.username, // Set sub-branch owner
      };

      if (editingProduct) {
        // Update product
        await productService.update(editingProduct.id, payload);
        if (imageFile) {
          await productService.uploadImage(editingProduct.id, imageFile);
        }
        toast.success('Cập nhật hàng hóa thành công');
        // Refresh local items
        await loadInitialData();
      } else {
        // Create product
        const res = await productService.create({
          ...payload,
          productCode: 'PROD-' + Date.now(),
        });
        if (imageFile && res.data.id) {
          await productService.uploadImage(res.data.id, imageFile);
        }
        toast.success('Tạo hàng hóa thành công');
        // Refresh local items
        await loadInitialData();
      }

      setShowFormModal(false);
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Lưu hàng hóa thất bại');
      console.error(err);
    } finally {
      setFormLoading(false);
    }
  };

  // Loading skeleton
  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center h-[300px] gap-2">
        <Loader2 className="w-8 h-8 animate-spin text-indigo-600" />
        <p className="text-sm text-slate-500 font-medium">Đang tải danh sách hàng hóa phân cấp...</p>
      </div>
    );
  }

  return (
    <div className="h-full flex flex-col space-y-4">

      {/* ─── SCENARIO 1: VIEW SUB-BRANCHES LIST ─────────────────────────── */}
      {!selectedBranch ? (
        <div className="space-y-5 flex-1 overflow-auto">
          <div>
            <h2 className="text-lg font-bold text-slate-900">Danh sách Chi nhánh quản lý</h2>
            <p className="text-xs text-slate-500 mt-0.5">Chọn chi nhánh cụ thể để quản lý hàng hóa kho tồn</p>
          </div>

          {branches.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-2xl p-16 text-center shadow-sm">
              <Store className="w-12 h-12 text-slate-300 mx-auto mb-3" />
              <h3 className="text-sm font-bold text-slate-800">Chưa liên kết chi nhánh</h3>
              <p className="text-xs text-slate-400 mt-1">Sử dụng tài khoản chủ chuỗi để liên kết các chi nhánh con tại màn quản lý hệ thống</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {branches.map(branch => {
                const prodCount = allProducts.filter(p => p.ownerId === branch.username).length;
                return (
                  <motion.div
                    key={branch.id}
                    whileHover={{ y: -3, transition: { duration: 0.15 } }}
                    className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden flex flex-col group"
                  >
                    <div className="p-5 flex-1 flex flex-col gap-4">
                      {/* Avatar & Header */}
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-xl bg-indigo-50 flex items-center justify-center text-indigo-600 shadow-sm flex-shrink-0">
                          <Store className="w-5 h-5" />
                        </div>
                        <div className="min-w-0">
                          <h4 className="font-bold text-slate-800 text-sm truncate">{branch.username}</h4>
                          <p className="text-[10px] text-slate-400 truncate">{branch.email}</p>
                        </div>
                      </div>

                      {/* Stat Metrics */}
                      <div className="bg-slate-50 rounded-xl p-3 flex justify-between items-center text-xs">
                        <span className="text-slate-500 font-medium">Mặt hàng quản lý:</span>
                        <span className="font-bold text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded-md">
                          {prodCount} hàng hóa
                        </span>
                      </div>
                    </div>

                    <div className="px-5 py-3 border-t border-slate-50 bg-slate-50/50 flex justify-end">
                      <button
                        onClick={() => {
                          setSelectedBranch(branch);
                          setProductSearch('');
                          setStatusFilter('ALL');
                        }}
                        className="flex items-center gap-1 text-xs text-indigo-600 hover:text-indigo-700 font-bold transition-all"
                      >
                        Xem thông tin <ChevronRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
                      </button>
                    </div>
                  </motion.div>
                );
              })}
            </div>
          )}
        </div>
      ) : (

        /* ─── SCENARIO 2: DETAILED PRODUCT CRUD TABLE FOR SELECTED BRANCH ─── */
        <div className="flex-1 flex flex-col space-y-4 min-h-0">
          {/* Breadcrumb Header */}
          <div className="flex items-center gap-3 flex-shrink-0">
            <button
              onClick={() => setSelectedBranch(null)}
              className="p-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-600 transition"
              title="Quay lại danh sách chi nhánh"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <div>
              <div className="flex items-center gap-2">
                <Store className="w-4 h-4 text-indigo-600" />
                <h3 className="text-base font-bold text-slate-900">Chi nhánh: {selectedBranch.username}</h3>
              </div>
              <p className="text-xs text-slate-400 mt-0.5">Quản lý kho tồn và cấu hình sản phẩm của chi nhánh</p>
            </div>

            <button
              onClick={openCreateModal}
              className="ml-auto flex items-center gap-1.5 px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold rounded-xl transition shadow-sm"
            >
              <Plus className="w-4 h-4" /> Thêm hàng hóa
            </button>
          </div>

          {/* Filtering toolbar */}
          <div className="flex flex-wrap items-center gap-3 bg-white border border-slate-200 rounded-2xl p-3 flex-shrink-0 shadow-sm">
            {/* Search */}
            <div className="relative flex-1 max-w-sm">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
              <input
                type="text"
                value={productSearch}
                onChange={e => setProductSearch(e.target.value)}
                placeholder="Tìm hàng hóa theo tên, mã..."
                className="w-full pl-9 pr-4 py-1.5 text-xs border border-slate-200 rounded-xl bg-slate-50 focus:bg-white outline-none transition"
              />
            </div>

            {/* Status select */}
            <div className="relative">
              <select
                value={statusFilter}
                onChange={e => setStatusFilter(e.target.value)}
                className="appearance-none pl-3 pr-8 py-1.5 text-xs font-medium border border-slate-200 rounded-xl bg-white outline-none cursor-pointer"
              >
                <option value="ALL">Tất cả trạng thái</option>
                <option value="AVAILABLE">Đang bán</option>
                <option value="OUT_OF_STOCK">Hết hàng</option>
                <option value="HIDDEN">Đang ẩn</option>
              </select>
              <ChevronDown className="absolute right-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400 pointer-events-none" />
            </div>

            {/* Total Indicator */}
            <span className="text-xs text-slate-400 ml-auto font-medium">
              Hiển thị {displayedProducts.length} trên {branchProducts.length} mặt hàng
            </span>
          </div>

          {/* Products Table container */}
          <div className="flex-1 bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden flex flex-col min-h-0">
            <div className="overflow-auto flex-1">
              <table className="w-full text-left text-sm border-collapse">
                <thead className="bg-slate-50 border-b border-slate-200 sticky top-0 z-10">
                  <tr>
                    {['Ảnh', 'Tên sản phẩm', 'Phân loại', 'Mã hàng', 'Giá bán', 'Kho tồn', 'Trạng thái', 'Thao tác'].map(h => (
                      <th
                        key={h}
                        className="px-4 py-3 text-[11px] font-bold text-slate-500 uppercase tracking-wider whitespace-nowrap"
                      >
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>

                <tbody className="divide-y divide-slate-100">
                  {displayedProducts.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="py-20 text-center text-slate-400">
                        <Package className="w-10 h-10 text-slate-200 mx-auto mb-3" />
                        <p className="text-xs font-medium">Không tìm thấy sản phẩm nào phù hợp</p>
                      </td>
                    </tr>
                  ) : (
                    displayedProducts.map(p => {
                      const cfg = STATUS_CFG[p.status] ?? STATUS_CFG.AVAILABLE;
                      return (
                        <tr key={p.id} className="hover:bg-slate-50/50 transition-colors">
                          {/* Image */}
                          <td className="px-4 py-3">
                            <div className="w-10 h-10 rounded-lg border border-slate-100 overflow-hidden bg-slate-50 flex items-center justify-center">
                              {p.productImageUrl ? (
                                <img src={p.productImageUrl} alt={p.name} className="w-full h-full object-cover" />
                              ) : (
                                <Package className="w-5 h-5 text-slate-300" />
                              )}
                            </div>
                          </td>

                          {/* Name */}
                          <td className="px-4 py-3 font-semibold text-slate-900 max-w-[200px] truncate" title={p.name}>
                            {p.name}
                          </td>

                          {/* Category */}
                          <td className="px-4 py-3 text-xs text-slate-600">
                            {p.categoryName || <span className="text-slate-300 italic">N/A</span>}
                          </td>

                          {/* Product code */}
                          <td className="px-4 py-3 font-mono text-xs text-slate-500">
                            {p.productCode || '—'}
                          </td>

                          {/* Price */}
                          <td className="px-4 py-3 font-bold text-slate-900">
                            {Number(p.price).toLocaleString('vi-VN')}đ
                          </td>

                          {/* Stock */}
                          <td className="px-4 py-3">
                            <span className={`text-xs font-bold ${p.stockQuantity <= 5 ? 'text-rose-600 font-extrabold' : 'text-slate-700'}`}>
                              {p.stockQuantity}
                            </span>
                          </td>

                          {/* Status */}
                          <td className="px-4 py-3">
                            <span className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] font-bold border ${cfg.cls}`}>
                              <span className={`w-1 h-1 rounded-full ${cfg.dot}`} />
                              {cfg.label}
                            </span>
                          </td>

                          {/* Actions */}
                          <td className="px-4 py-3">
                            <div className="flex items-center gap-1.5">
                              {/* Toggle visibility */}
                              <button
                                onClick={() => handleToggleStatus(p)}
                                className={`p-1.5 rounded-lg border transition ${
                                  p.status === 'AVAILABLE'
                                    ? 'bg-slate-100 border-slate-200 text-slate-600 hover:bg-slate-200'
                                    : 'bg-emerald-50 border-emerald-200 text-emerald-600 hover:bg-emerald-100'
                                }`}
                                title={p.status === 'AVAILABLE' ? 'Ẩn sản phẩm' : 'Bán sản phẩm'}
                              >
                                {p.status === 'AVAILABLE' ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                              </button>

                              {/* Edit */}
                              <button
                                onClick={() => openEditModal(p)}
                                className="p-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-indigo-600 transition"
                                title="Sửa hàng hóa"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                              </button>

                              {/* Delete */}
                              <button
                                onClick={() => handleDeleteProduct(p.id)}
                                className="p-1.5 rounded-lg border border-red-200 bg-red-50 hover:bg-red-100 text-red-600 transition"
                                title="Xóa hàng hóa"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

            {/* Footer Summary */}
            {branchProducts.length > 0 && (
              <div className="px-4 py-2.5 border-t border-slate-100 bg-slate-50 flex items-center justify-between text-xs flex-shrink-0 text-slate-500">
                <span>Tổng giá trị tồn kho: <span className="font-bold text-slate-800">
                  {branchProducts.reduce((s, p) => s + (p.price * p.stockQuantity), 0).toLocaleString('vi-VN')}đ
                </span></span>
                <span>Số lượng sản phẩm bán được: <span className="font-bold text-slate-800">
                  {branchProducts.reduce((s, p) => s + (p.soldQuantity || 0), 0)}
                </span></span>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ─── MODAL FORM: CREATE / EDIT PRODUCT FOR BRANCH ─────────────────── */}
      <AnimatePresence>
        {showFormModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/40 backdrop-blur-sm flex items-end sm:items-center justify-center z-50 p-0 sm:p-4"
            onClick={() => setShowFormModal(false)}
          >
            <motion.div
              initial={{ y: 30, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 30, opacity: 0 }}
              onClick={e => e.stopPropagation()}
              className="bg-white rounded-t-3xl sm:rounded-2xl shadow-xl max-w-2xl w-full max-h-[90vh] overflow-y-auto"
            >
              {/* Header */}
              <div className="sticky top-0 bg-white/95 backdrop-blur border-b border-slate-100 px-6 py-4 flex items-center justify-between z-10 rounded-t-3xl sm:rounded-t-2xl">
                <div>
                  <span className="text-[10px] font-bold text-indigo-600 uppercase tracking-wider">
                    {selectedBranch?.username}
                  </span>
                  <h3 className="text-sm font-bold text-slate-900">
                    {editingProduct ? 'Sửa thông tin hàng hóa' : 'Thêm mới hàng hóa'}
                  </h3>
                </div>
                <button
                  onClick={() => setShowFormModal(false)}
                  className="w-8 h-8 flex items-center justify-center bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors"
                >
                  <X className="w-4 h-4 text-slate-600" />
                </button>
              </div>

              {/* Form */}
              <form onSubmit={handleFormSubmit} className="p-6 space-y-4">
                {/* Image Upload */}
                <div className="space-y-1">
                  <label className="block text-xs font-semibold text-slate-700">Hình ảnh sản phẩm</label>
                  <div
                    onClick={() => fileInputRef.current?.click()}
                    className="relative w-full h-44 border-2 border-dashed border-slate-200 rounded-xl bg-slate-50/50 flex flex-col items-center justify-center cursor-pointer hover:bg-slate-50 transition overflow-hidden group"
                  >
                    {imagePreview ? (
                      <>
                        <img src={imagePreview} alt="Preview" className="w-full h-full object-cover" />
                        <div className="absolute inset-0 bg-black/40 flex items-center justify-center opacity-0 group-hover:opacity-100 transition">
                          <span className="text-white text-xs font-bold flex items-center gap-1">
                            <Camera className="w-4 h-4" /> Thay đổi ảnh
                          </span>
                        </div>
                      </>
                    ) : (
                      <div className="text-center">
                        <Camera className="w-7 h-7 text-slate-400 mx-auto mb-1.5" />
                        <span className="text-xs text-slate-500 font-medium">Nhấp để tải lên hình ảnh</span>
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

                {/* Name */}
                <div className="space-y-1">
                  <label className="block text-xs font-semibold text-slate-700">Tên hàng hóa</label>
                  <input
                    type="text"
                    required
                    value={formData.name}
                    onChange={e => setFormData({ ...formData, name: e.target.value })}
                    className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition"
                    placeholder="e.g., iPhone 15 Pro Max"
                  />
                </div>

                {/* Description */}
                <div className="space-y-1">
                  <label className="block text-xs font-semibold text-slate-700">Mô tả sản phẩm</label>
                  <textarea
                    required
                    value={formData.description}
                    onChange={e => setFormData({ ...formData, description: e.target.value })}
                    rows={3}
                    className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition resize-none"
                    placeholder="Nhập mô tả sản phẩm..."
                  />
                </div>

                {/* Category combobox */}
                <div className="space-y-1">
                  <label className="block text-xs font-semibold text-slate-700 flex items-center gap-1.5">
                    <Tag className="w-3.5 h-3.5 text-slate-400" /> Nhóm hàng hóa
                  </label>
                  <div className="relative">
                    <select
                      value={selectedCategoryId}
                      onChange={e => setSelectedCategoryId(e.target.value)}
                      className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition appearance-none bg-white pr-9"
                    >
                      <option value="">— Chọn nhóm sản phẩm —</option>
                      {categories.map(opt => (
                        <option key={opt.id} value={opt.id}>
                          {'\u00a0'.repeat(opt.depth * 4)}{opt.depth > 0 ? '↳ ' : ''}{opt.label}
                        </option>
                      ))}
                    </select>
                    <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
                  </div>
                </div>

                {/* Price & Stock */}
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <label className="block text-xs font-semibold text-slate-700">Giá bán (VND)</label>
                    <input
                      type="number"
                      required
                      min="0"
                      value={formData.price}
                      onChange={e => setFormData({ ...formData, price: e.target.value })}
                      className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition"
                      placeholder="e.g., 29000000"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="block text-xs font-semibold text-slate-700">Số lượng tồn kho</label>
                    <input
                      type="number"
                      required
                      min="0"
                      value={formData.stockQuantity}
                      onChange={e => setFormData({ ...formData, stockQuantity: e.target.value })}
                      className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition"
                      placeholder="e.g., 50"
                    />
                  </div>
                </div>

                {/* Warehouse & Status */}
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <label className="block text-xs font-semibold text-slate-700">Kho lưu trữ</label>
                    <input
                      type="text"
                      value={formData.warehouse}
                      onChange={e => setFormData({ ...formData, warehouse: e.target.value })}
                      className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition"
                      placeholder="e.g., Kho Chi nhánh 1"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="block text-xs font-semibold text-slate-700">Trạng thái bán</label>
                    <div className="relative">
                      <select
                        value={formData.status}
                        onChange={e => setFormData({ ...formData, status: e.target.value as any })}
                        className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition appearance-none bg-white pr-9"
                      >
                        <option value="AVAILABLE">Cho phép bán (AVAILABLE)</option>
                        <option value="OUT_OF_STOCK">Tạm hết hàng (OUT_OF_STOCK)</option>
                        <option value="HIDDEN">Ẩn trên kệ hàng (HIDDEN)</option>
                      </select>
                      <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
                    </div>
                  </div>
                </div>

                {/* Supplier */}
                <div className="space-y-1">
                  <label className="block text-xs font-semibold text-slate-700">Nhà cung cấp (Tùy chọn)</label>
                  <input
                    type="text"
                    value={formData.supplier}
                    onChange={e => setFormData({ ...formData, supplier: e.target.value })}
                    className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition"
                    placeholder="e.g., Apple Inc."
                  />
                </div>

                {/* Submit button */}
                <div className="flex gap-3 pt-4 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => setShowFormModal(false)}
                    className="flex-1 py-2 text-xs font-bold text-slate-500 bg-slate-100 hover:bg-slate-200 rounded-xl transition"
                  >
                    Hủy bỏ
                  </button>
                  <button
                    type="submit"
                    disabled={formLoading}
                    className="flex-1 py-2 text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl transition flex items-center justify-center gap-1.5"
                  >
                    {formLoading ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Save className="w-4 h-4" />
                    )}
                    {editingProduct ? 'Cập nhật' : 'Thêm mới'}
                  </button>
                </div>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
