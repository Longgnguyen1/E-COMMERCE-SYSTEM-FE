import { useState, useEffect, useRef, useCallback } from 'react';
import {
  Store, ChevronRight, Package, ArrowLeft, Plus, Pencil, Trash2, X, Search,
  Loader2, Camera, Tag, ChevronDown, Eye, EyeOff, UserPlus, Lock, Mail, User
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { productService, categoryService } from '../../api';
import api from '../../api/axiosConfig';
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

export default function BranchManager() {
  const [loading, setLoading] = useState(true);
  const [branches, setBranches] = useState<BranchUser[]>([]);
  const [allProducts, setAllProducts] = useState<Product[]>([]);
  const [selectedBranch, setSelectedBranch] = useState<BranchUser | null>(null);

  // Sourced products for currently selected branch
  const [branchProducts, setBranchProducts] = useState<Product[]>([]);
  const [branchProdLoading, setBranchProdLoading] = useState(false);

  // Filter & Search inside branch products
  const [productSearch, setProductSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');

  // Product Form Modal state
  const [showProductModal, setShowProductModal] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [productFormLoading, setProductFormLoading] = useState(false);
  const [categories, setCategories] = useState<FlatCategoryOption[]>([]);
  const [selectedCategoryId, setSelectedCategoryId] = useState<string>('');
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [productFormData, setProductFormData] = useState({
    name: '',
    description: '',
    price: '',
    stockQuantity: '',
    status: 'AVAILABLE' as 'AVAILABLE' | 'OUT_OF_STOCK' | 'HIDDEN',
    warehouse: '',
    supplier: '',
  });

  // Branch Creation Modal State
  const [showBranchModal, setShowBranchModal] = useState(false);
  const [branchFormLoading, setBranchFormLoading] = useState(false);
  const [branchFormData, setBranchFormData] = useState({
    name: '',
    username: '',
    email: '',
    password: '',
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
      console.error('[BranchManager] Failed to load data:', err);
      toast.error('Không thể tải danh sách chi nhánh hoặc hàng hóa');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadInitialData();
  }, [loadInitialData]);

  // ─── Fetch products dynamically for selected branch con ───────────
  const loadBranchProducts = useCallback(async (branchId: string) => {
    setBranchProdLoading(true);
    try {
      const res = await api.get<Product[]>('/products', {
        params: { branchId, includeHidden: true }
      });
      setBranchProducts(res.data || []);
    } catch (err) {
      console.error('[BranchManager] Failed to load branch products:', err);
      toast.error('Không thể tải danh sách sản phẩm riêng của chi nhánh con');
    } finally {
      setBranchProdLoading(false);
    }
  }, []);

  useEffect(() => {
    if (selectedBranch) {
      loadBranchProducts(selectedBranch.id);
    }
  }, [selectedBranch, loadBranchProducts]);

  // ─── Filter products ──────────────────────────────────────────
  const displayedProducts = branchProducts.filter(p => {
    const matchSearch = p.name.toLowerCase().includes(productSearch.toLowerCase()) ||
                        p.productCode?.toLowerCase().includes(productSearch.toLowerCase());
    const matchStatus = statusFilter === 'ALL' || p.status === statusFilter;
    return matchSearch && matchStatus;
  });

  const handleDeleteProduct = async (productId: string) => {
    if (!window.confirm('Bạn có chắc chắn muốn xóa sản phẩm này? Thao tác không thể khôi phục.')) return;
    try {
      const config = {
        params: selectedBranch ? { branchId: selectedBranch.id, owner_id: selectedBranch.id } : undefined
      };
      await productService.delete(productId, config);
      toast.success('Xóa sản phẩm thành công');
      if (selectedBranch) {
        loadBranchProducts(selectedBranch.id);
      }
      loadInitialData(); // update count on branch grid
    } catch {
      toast.error('Xóa sản phẩm thất bại');
    }
  };

  // ─── CRUD: Toggle status ────────────────────────────────────────
  const handleToggleStatus = async (product: Product) => {
    const nextStatus = product.status === 'AVAILABLE' ? 'HIDDEN' : 'AVAILABLE';
    try {
      const config = {
        params: selectedBranch ? { branchId: selectedBranch.id } : undefined
      };
      await productService.update(product.id, { status: nextStatus }, config);
      toast.success(`Đã chuyển trạng thái sang: ${nextStatus === 'AVAILABLE' ? 'Đang bán' : 'Tạm ẩn'}`);
      if (selectedBranch) {
        loadBranchProducts(selectedBranch.id);
      }
    } catch {
      toast.error('Cập nhật trạng thái thất bại');
    }
  };

  // ─── Product Modal Form actions ─────────────────────────────────────────
  const openCreateProductModal = () => {
    setEditingProduct(null);
    setProductFormData({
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
    setShowProductModal(true);
  };

  const openEditProductModal = (p: Product) => {
    setEditingProduct(p);
    setProductFormData({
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
    setShowProductModal(true);
  };

  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setImageFile(file);
      setImagePreview(URL.createObjectURL(file));
    }
  };

  const handleProductFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedBranch) return;

    setProductFormLoading(true);
    try {
      const payload = {
        name: productFormData.name,
        description: productFormData.description,
        price: parseFloat(productFormData.price),
        stockQuantity: parseInt(productFormData.stockQuantity),
        warehouse: productFormData.warehouse,
        supplier: productFormData.supplier,
        status: parseInt(productFormData.stockQuantity) > 0 ? productFormData.status : 'OUT_OF_STOCK',
        categoryId: selectedCategoryId || undefined,
        ownerId: selectedBranch.id, // ID chi nhánh nhỏ
      };

      const config = {
        params: { branchId: selectedBranch.id }
      };

      if (editingProduct) {
        // Update product
        await productService.update(editingProduct.id, payload, config);
        if (imageFile) {
          await productService.uploadImage(editingProduct.id, imageFile);
        }
        toast.success('Cập nhật hàng hóa thành công');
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
      }

      setShowProductModal(false);
      loadBranchProducts(selectedBranch.id);
      loadInitialData(); // update count on branch grid
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Lưu hàng hóa thất bại');
      console.error(err);
    } finally {
      setProductFormLoading(false);
    }
  };

  // ─── CRUD: Create sub-branch ───────────────────────────────────
  const handleBranchFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!branchFormData.name.trim() || !branchFormData.username.trim() || !branchFormData.email.trim() || !branchFormData.password.trim()) {
      toast.error('Vui lòng nhập đầy đủ thông tin chi nhánh!');
      return;
    }

    setBranchFormLoading(true);
    try {
      await api.post('/branches', {
        fullName: branchFormData.name,
        name: branchFormData.name,
        username: branchFormData.username,
        email: branchFormData.email,
        password: branchFormData.password,
      });

      toast.success('Đã khởi tạo và liên kết chi nhánh mới thành công!');
      setShowBranchModal(false);
      setBranchFormData({ name: '', username: '', email: '', password: '' });
      await loadInitialData();
    } catch (err: any) {
      console.error(err);
      toast.error(err.response?.data?.message || 'Không thể tạo chi nhánh mới');
    } finally {
      setBranchFormLoading(false);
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

      {/* ─── SCENARIO 1: VIEW SUB-BRANCHES GRID LIST ─────────────────────── */}
      {!selectedBranch ? (
        <div className="space-y-5 flex-1 overflow-auto">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-lg font-bold text-slate-900">Danh sách Chi nhánh quản lý</h2>
              <p className="text-xs text-slate-500 mt-0.5">Chọn chi nhánh cụ thể để quản lý hàng hóa kho tồn</p>
            </div>
            
            <button
              onClick={() => setShowBranchModal(true)}
              className="flex items-center gap-1.5 px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold rounded-xl transition shadow-sm"
            >
              <UserPlus className="w-4 h-4" /> TẠO CHI NHÁNH MỚI
            </button>
          </div>

          {branches.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-2xl p-16 text-center shadow-sm">
              <Store className="w-12 h-12 text-slate-350 mx-auto mb-3" />
              <h3 className="text-sm font-bold text-slate-800">Chưa liên kết chi nhánh nào</h3>
              <p className="text-xs text-slate-400 mt-1">Bấm nút "TẠO CHI NHÁNH MỚI" ở trên để khởi tạo tài khoản con thuộc quyền quản lý của bạn</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {branches.map(branch => {
                const prodCount = allProducts.filter(p => p.ownerId === branch.id).length;
                return (
                  <motion.div
                    key={branch.id}
                    whileHover={{ y: -3, transition: { duration: 0.15 } }}
                    className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden flex flex-col group"
                  >
                    <div className="p-5 flex-1 flex flex-col gap-4">
                      {/* Avatar & Header */}
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-xl bg-indigo-50 flex items-center justify-center text-indigo-650 shadow-sm flex-shrink-0">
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
                        <span className="font-bold text-indigo-750 bg-indigo-50 px-2.5 py-0.5 rounded-md">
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
                        className="flex items-center gap-1 text-xs text-indigo-605 hover:text-indigo-700 font-bold transition-all"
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
              className="p-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-655 transition"
              title="Quay lại danh sách chi nhánh"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <div>
              <div className="flex items-center gap-2">
                <Store className="w-4 h-4 text-indigo-600" />
                <h3 className="text-base font-bold text-slate-900">Chi nhánh: {selectedBranch.username}</h3>
              </div>
              <p className="text-xs text-slate-400 mt-0.5">Quản lý kho hàng hóa mẫu và tồn kho riêng của chi nhánh con</p>
            </div>

            <button
              onClick={openCreateProductModal}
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
                placeholder="Tìm hàng hóa theo tên, mã sản phẩm..."
                className="w-full pl-9 pr-4 py-1.5 text-xs border border-slate-200 rounded-xl bg-slate-50 focus:bg-white outline-none transition"
              />
            </div>

            {/* Status select */}
            <div className="relative">
              <select
                value={statusFilter}
                onChange={e => setStatusFilter(e.target.value)}
                className="appearance-none pl-3 pr-8 py-1.5 text-xs font-semibold border border-slate-200 rounded-xl bg-white outline-none cursor-pointer"
              >
                <option value="ALL">Tất cả trạng thái</option>
                <option value="AVAILABLE">Đang bán</option>
                <option value="OUT_OF_STOCK">Hết hàng</option>
                <option value="HIDDEN">Đang ẩn</option>
              </select>
              <ChevronDown className="absolute right-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400 pointer-events-none" />
            </div>

            {/* Total Indicator */}
            <span className="text-xs text-slate-450 ml-auto font-medium">
              Hiển thị {displayedProducts.length} trên {branchProducts.length} mặt hàng
            </span>
          </div>

          {/* Products Table container */}
          <div className="flex-1 bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden flex flex-col min-h-0">
            {branchProdLoading ? (
              <div className="flex-1 flex flex-col items-center justify-center gap-2">
                <Loader2 className="w-8 h-8 animate-spin text-indigo-650" />
                <p className="text-xs text-slate-450">Đang đồng bộ hàng hóa chi nhánh...</p>
              </div>
            ) : (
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
                            <td className="px-4 py-3">
                              <p className="font-bold text-slate-800 text-xs line-clamp-1">{p.name}</p>
                              <p className="text-[10px] text-slate-400 line-clamp-1 mt-0.5">{p.description || 'Chưa có mô tả ngắn'}</p>
                            </td>

                            {/* Category */}
                            <td className="px-4 py-3 whitespace-nowrap">
                              <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-slate-655 bg-slate-100 px-2 py-0.5 rounded-md">
                                <Tag className="w-2.5 h-2.5" />
                                {p.categoryName || 'Không phân nhóm'}
                              </span>
                            </td>

                            {/* Product code */}
                            <td className="px-4 py-3 font-mono text-[10px] font-bold text-slate-500 whitespace-nowrap">
                              {p.productCode || 'Chưa cập nhật'}
                            </td>

                            {/* Price */}
                            <td className="px-4 py-3 whitespace-nowrap font-bold text-slate-800">
                              {Number(p.price).toLocaleString('vi-VN')}đ
                            </td>

                            {/* Stock */}
                            <td className="px-4 py-3 whitespace-nowrap font-semibold">
                              <span className={p.stockQuantity <= 5 ? 'text-rose-500 font-extrabold' : 'text-slate-600'}>
                                {p.stockQuantity}
                              </span>
                            </td>

                            {/* Status */}
                            <td className="px-4 py-3 whitespace-nowrap">
                              <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${cfg.cls}`}>
                                <span className={`w-1.5 h-1.5 rounded-full ${cfg.dot}`} />
                                {cfg.label}
                              </span>
                            </td>

                            {/* Actions */}
                            <td className="px-4 py-3 whitespace-nowrap">
                              <div className="flex items-center gap-2">
                                <button
                                  onClick={() => handleToggleStatus(p)}
                                  className="p-1 hover:bg-slate-100 rounded text-slate-500 hover:text-slate-800 transition"
                                  title={p.status === 'AVAILABLE' ? 'Tạm ẩn bán lẻ' : 'Bán trở lại'}
                                >
                                  {p.status === 'AVAILABLE' ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                                </button>
                                <button
                                  onClick={() => openEditProductModal(p)}
                                  className="p-1 hover:bg-indigo-50 rounded text-indigo-600 hover:text-indigo-800 transition"
                                  title="Sửa hàng hóa"
                                >
                                  <Pencil className="w-4 h-4" />
                                </button>
                                <button
                                  onClick={() => handleDeleteProduct(p.id)}
                                  className="p-1 hover:bg-red-50 rounded text-red-655 hover:text-red-700 transition"
                                  title="Xóa mặt hàng"
                                >
                                  <Trash2 className="w-4 h-4" />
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
            )}

            {/* Footer Summary */}
            <div className="px-4 py-3 border-t border-slate-100 bg-slate-50 text-xs text-slate-400 flex items-center justify-between">
              <span>Đang thao tác tại shop con</span>
              <span className="font-semibold text-slate-655">Nguyễn Vũ Long (73DCTT22358)</span>
            </div>
          </div>
        </div>
      )}

      {/* ─── MODAL 1: TẠO CHI NHÁNH MỚI ──────────────────────────── */}
      <AnimatePresence>
        {showBranchModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-white rounded-2xl shadow-xl border border-slate-150 max-w-md w-full overflow-hidden flex flex-col"
            >
              {/* Header */}
              <div className="px-5 py-4 bg-indigo-50 border-b border-indigo-100 flex items-center justify-between">
                <div className="flex items-center gap-2 text-indigo-800">
                  <UserPlus className="w-5 h-5" />
                  <h3 className="text-sm font-bold">Khởi tạo và Liên kết chi nhánh mới</h3>
                </div>
                <button
                  onClick={() => setShowBranchModal(false)}
                  className="p-1.5 hover:bg-indigo-100 rounded-lg text-slate-400 hover:text-slate-600 transition"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Form */}
              <form onSubmit={handleBranchFormSubmit} className="p-5 space-y-4">
                {/* Tên chi nhánh */}
                <div className="space-y-1">
                  <label className="block text-xs font-bold text-slate-700">Tên chi nhánh (Tên đại diện)</label>
                  <div className="relative">
                    <Store className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-405 pointer-events-none" />
                    <input
                      type="text"
                      required
                      value={branchFormData.name}
                      onChange={e => setBranchFormData({ ...branchFormData, name: e.target.value })}
                      placeholder="Ví dụ: Chi nhánh Quận 1, Long Shop..."
                      className="w-full pl-9 pr-3 py-2 text-xs border border-slate-200 rounded-xl outline-none focus:ring-2 focus:ring-indigo-200"
                    />
                  </div>
                </div>

                {/* Username */}
                <div className="space-y-1">
                  <label className="block text-xs font-bold text-slate-700">Tên tài khoản (Username)</label>
                  <div className="relative">
                    <User className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-405 pointer-events-none" />
                    <input
                      type="text"
                      required
                      value={branchFormData.username}
                      onChange={e => setBranchFormData({ ...branchFormData, username: e.target.value })}
                      placeholder="Nhập tên đăng nhập chi nhánh..."
                      className="w-full pl-9 pr-3 py-2 text-xs border border-slate-200 rounded-xl outline-none focus:ring-2 focus:ring-indigo-200"
                    />
                  </div>
                </div>

                {/* Email */}
                <div className="space-y-1">
                  <label className="block text-xs font-bold text-slate-700">Địa chỉ Email</label>
                  <div className="relative">
                    <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-405 pointer-events-none" />
                    <input
                      type="email"
                      required
                      value={branchFormData.email}
                      onChange={e => setBranchFormData({ ...branchFormData, email: e.target.value })}
                      placeholder="email@chinhanh.com"
                      className="w-full pl-9 pr-3 py-2 text-xs border border-slate-200 rounded-xl outline-none focus:ring-2 focus:ring-indigo-200"
                    />
                  </div>
                </div>

                {/* Password */}
                <div className="space-y-1">
                  <label className="block text-xs font-bold text-slate-700">Mật khẩu khởi tạo</label>
                  <div className="relative">
                    <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-405 pointer-events-none" />
                    <input
                      type="password"
                      required
                      value={branchFormData.password}
                      onChange={e => setBranchFormData({ ...branchFormData, password: e.target.value })}
                      placeholder="••••••••"
                      className="w-full pl-9 pr-3 py-2 text-xs border border-slate-200 rounded-xl outline-none focus:ring-2 focus:ring-indigo-200"
                    />
                  </div>
                </div>

                {/* Info Text */}
                <p className="text-[10px] text-slate-400 bg-slate-50 p-2.5 rounded-lg border border-slate-100 leading-relaxed">
                  Tài khoản được tạo lập sẽ được hệ thống Backend Spring Boot tự động gán giá trị <code>parent_id</code> khớp với tài khoản Cửa hàng lớn hiện tại của bạn.
                </p>

                {/* Footer Buttons */}
                <div className="flex gap-2 justify-end border-t pt-4">
                  <button
                    type="button"
                    onClick={() => setShowBranchModal(false)}
                    className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold rounded-xl transition"
                  >
                    Hủy
                  </button>
                  <button
                    type="submit"
                    disabled={branchFormLoading}
                    className="px-5 py-2 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-xs font-bold rounded-xl transition shadow-sm flex items-center gap-1.5"
                  >
                    {branchFormLoading && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                    <span>Lưu & Khởi tạo</span>
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* ─── MODAL 2: PRODUCT ADD/EDIT FORM ──────────────────────── */}
      <AnimatePresence>
        {showProductModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-white rounded-2xl shadow-xl border border-slate-150 max-w-xl w-full overflow-hidden flex flex-col"
            >
              {/* Header */}
              <div className="px-5 py-4 bg-indigo-50 border-b border-indigo-100 flex items-center justify-between">
                <h3 className="text-sm font-bold text-slate-800">
                  {editingProduct ? 'Cập nhật hàng hóa chi nhánh' : 'Thêm hàng hóa mới cho chi nhánh'}
                </h3>
                <button onClick={() => setShowProductModal(false)} className="p-1 hover:bg-indigo-100 rounded text-slate-400 hover:text-slate-650 transition">
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Form body */}
              <form onSubmit={handleProductFormSubmit} className="p-5 space-y-4 overflow-y-auto max-h-[500px]">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {/* Left panel: Fields */}
                  <div className="space-y-3">
                    {/* Name */}
                    <div className="space-y-1">
                      <label className="block text-xs font-bold text-slate-700">Tên mặt hàng</label>
                      <input
                        type="text"
                        required
                        value={productFormData.name}
                        onChange={e => setProductFormData({ ...productFormData, name: e.target.value })}
                        placeholder="Ví dụ: Nước uống Coca Cola..."
                        className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl outline-none focus:ring-2 focus:ring-indigo-100"
                      />
                    </div>

                    {/* Category Selection */}
                    <div className="space-y-1">
                      <label className="block text-xs font-bold text-slate-700">Nhóm ngành sản phẩm</label>
                      <div className="relative">
                        <select
                          value={selectedCategoryId}
                          onChange={e => setSelectedCategoryId(e.target.value)}
                          className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl outline-none appearance-none cursor-pointer bg-white"
                        >
                          <option value="">— Chưa phân ngành hàng —</option>
                          {categories.map(c => (
                            <option key={c.id} value={c.id}>
                              {'　'.repeat(c.depth)}{c.label}
                            </option>
                          ))}
                        </select>
                        <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
                      </div>
                    </div>

                    {/* Price and Stock */}
                    <div className="grid grid-cols-2 gap-2">
                      <div className="space-y-1">
                        <label className="block text-xs font-bold text-slate-700">Giá bán (VND)</label>
                        <input
                          type="number"
                          required
                          min="0"
                          value={productFormData.price}
                          onChange={e => setProductFormData({ ...productFormData, price: e.target.value })}
                          className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl outline-none"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="block text-xs font-bold text-slate-700">Tồn kho ban đầu</label>
                        <input
                          type="number"
                          required
                          min="0"
                          value={productFormData.stockQuantity}
                          onChange={e => setProductFormData({ ...productFormData, stockQuantity: e.target.value })}
                          className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl outline-none"
                        />
                      </div>
                    </div>

                    {/* Warehouse & Supplier */}
                    <div className="grid grid-cols-2 gap-2">
                      <div className="space-y-1">
                        <label className="block text-xs font-bold text-slate-700">Khu vực kho hàng</label>
                        <input
                          type="text"
                          value={productFormData.warehouse}
                          onChange={e => setProductFormData({ ...productFormData, warehouse: e.target.value })}
                          placeholder="Kho A, B..."
                          className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl outline-none"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="block text-xs font-bold text-slate-700">Nhà cung ứng</label>
                        <input
                          type="text"
                          value={productFormData.supplier}
                          onChange={e => setProductFormData({ ...productFormData, supplier: e.target.value })}
                          placeholder="Nhà CC ABC..."
                          className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl outline-none"
                        />
                      </div>
                    </div>

                    {/* Status */}
                    <div className="space-y-1">
                      <label className="block text-xs font-bold text-slate-700">Trạng thái bán lẻ</label>
                      <div className="relative">
                        <select
                          value={productFormData.status}
                          onChange={e => setProductFormData({ ...productFormData, status: e.target.value as any })}
                          className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl outline-none appearance-none cursor-pointer bg-white"
                        >
                          <option value="AVAILABLE">Đang kinh doanh (Đang bán)</option>
                          <option value="OUT_OF_STOCK">Tạm hết hàng</option>
                          <option value="HIDDEN">Đang ẩn</option>
                        </select>
                        <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
                      </div>
                    </div>
                  </div>

                  {/* Right panel: Images & Description */}
                  <div className="space-y-3 flex flex-col">
                    {/* Description */}
                    <div className="space-y-1 flex-1 flex flex-col">
                      <label className="block text-xs font-bold text-slate-700">Mô tả chi tiết sản phẩm</label>
                      <textarea
                        value={productFormData.description}
                        onChange={e => setProductFormData({ ...productFormData, description: e.target.value })}
                        placeholder="Nhập thông số, mô tả sản phẩm..."
                        rows={3}
                        className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl outline-none flex-1 resize-none"
                      />
                    </div>

                    {/* Image Upload Area */}
                    <div className="space-y-1">
                      <label className="block text-xs font-bold text-slate-700">Hình ảnh sản phẩm (Đồng bộ MinIO)</label>
                      <div className="border-2 border-dashed border-slate-200 rounded-xl p-3 text-center flex flex-col items-center justify-center relative bg-slate-50 min-h-[140px]">
                        {imagePreview ? (
                          <>
                            <img src={imagePreview} alt="Preview" className="max-h-[120px] rounded-lg object-contain" />
                            <button
                              type="button"
                              onClick={() => { setImageFile(null); setImagePreview(''); }}
                              className="absolute top-1.5 right-1.5 p-1 bg-red-100 text-red-600 rounded-lg hover:bg-red-200 transition"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </>
                        ) : (
                          <button
                            type="button"
                            onClick={() => fileInputRef.current?.click()}
                            className="flex flex-col items-center justify-center gap-1.5 text-slate-405 hover:text-indigo-650 transition"
                          >
                            <Camera className="w-8 h-8 text-slate-300" />
                            <span className="text-[10px] font-bold">Chọn ảnh để upload lên MinIO</span>
                          </button>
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
                  </div>
                </div>

                {/* Footer Buttons */}
                <div className="flex gap-2 justify-end border-t pt-4">
                  <button
                    type="button"
                    onClick={() => setShowProductModal(false)}
                    className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold rounded-xl transition"
                  >
                    Hủy
                  </button>
                  <button
                    type="submit"
                    disabled={productFormLoading}
                    className="px-5 py-2 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-xs font-bold rounded-xl transition shadow-sm flex items-center gap-1.5"
                  >
                    {productFormLoading && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                    <span>Lưu thông tin</span>
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
