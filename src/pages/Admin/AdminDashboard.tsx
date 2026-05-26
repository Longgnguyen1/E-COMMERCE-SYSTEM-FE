import { useState, useEffect, useCallback } from 'react';
import {
  Plus, Pencil, Trash2, Save, X, Search, RefreshCw, Loader2,
  TrendingUp, Receipt, AlertTriangle, ArrowUpRight, Store,
  Clock, CheckCircle2, BarChart3, ChevronDown,
} from 'lucide-react';
import AdminLayout, { AdminSection } from './AdminLayout';
import { productService, orderService, categoryService, customerService } from '../../api';
import api from '../../api/axiosConfig';
import type { Product, Order, Category, Customer, CustomerType } from '../../types';
import toast from 'react-hot-toast';

// ─── Helpers ──────────────────────────────────────────────────
function useConfirmDelete(onDelete: (id: string) => Promise<void>) {
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const handleDelete = async (id: string) => {
    if (!window.confirm('Bạn có chắc muốn xóa bản ghi này? Thao tác không thể hoàn tác.')) return;
    setDeletingId(id);
    try { await onDelete(id); }
    finally { setDeletingId(null); }
  };
  return { deletingId, handleDelete };
}

// ══════════════════════════════════════════════════════════════
// EXEC DASHBOARD — Data Registry (all initialized to 0)
// ══════════════════════════════════════════════════════════════

/** KPI data keyed by branch selector value */
const BRANCH_DATA = {
  ALL: {
    label: 'Toàn hệ thống chuỗi',
    revenue: 0,
    invoices: 0,
    stockAlert: 0,
    revenuePct: 0,
  },
  LONG: {
    label: 'Long Shop (Trụ sở chính)',
    revenue: 0,
    invoices: 0,
    stockAlert: 0,
    revenuePct: 0,
  },
  CONG: {
    label: 'Cong Shop (Chi nhánh 2)',
    revenue: 0,
    invoices: 0,
    stockAlert: 0,
    revenuePct: 0,
  },
  ANH: {
    label: 'Anh Shop (Chi nhánh 3)',
    revenue: 0,
    invoices: 0,
    stockAlert: 0,
    revenuePct: 0,
  },
} as const;

type BranchKey = keyof typeof BRANCH_DATA;

/** Progress bar rows for the branch comparison section */
const BRANCH_BARS: { key: BranchKey; name: string; pct: number; revenue: number; color: string }[] = [
  { key: 'LONG', name: 'Long Shop (Trụ sở chính)', pct: 0, revenue: 0, color: 'bg-indigo-500' },
  { key: 'CONG', name: 'Cong Shop (Chi nhánh 2)',  pct: 0, revenue: 0, color: 'bg-emerald-500' },
  { key: 'ANH',  name: 'Anh Shop (Chi nhánh 3)',   pct: 0, revenue: 0, color: 'bg-amber-500' },
];

/** Transaction stream — each entry tagged with a branchKey for filtering */
const ALL_TRANSACTIONS: any[] = [];

const BRANCH_OPTIONS: { value: BranchKey; label: string }[] = [
  { value: 'ALL',  label: 'Toàn hệ thống chuỗi' },
  { value: 'LONG', label: 'Long Shop (Trụ sở chính)' },
  { value: 'CONG', label: 'Cong Shop (Chi nhánh 2)' },
  { value: 'ANH',  label: 'Anh Shop (Chi nhánh 3)' },
];

// ── ExecDashboard Component ────────────────────────────────────
function ExecDashboard() {
  const [selectedBranch, setSelectedBranch] = useState<BranchKey>('ALL');

  // Reactive data derived from selectedBranch
  const kpi = BRANCH_DATA[selectedBranch];
  const isAll = selectedBranch === 'ALL';

  // Branch bars: show all when ALL; highlight only selected when filtered
  const visibleBars = isAll
    ? BRANCH_BARS
    : BRANCH_BARS.filter(b => b.key === selectedBranch);

  // Transaction stream: filter by branch when not ALL
  const visibleTx = isAll
    ? ALL_TRANSACTIONS
    : ALL_TRANSACTIONS.filter(tx => tx.branchKey === selectedBranch);

  return (
    <div className="space-y-7">

      {/* ── Branch selector header ────────────────────────────── */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Tổng quan Doanh thu Chuỗi</h2>
          <p className="text-sm text-slate-500 mt-0.5">
            Đang hiển thị: <span className="font-semibold text-indigo-600">{kpi.label}</span>
          </p>
        </div>

        {/* Dropdown selector */}
        <div className="relative">
          <Store className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
          <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
          <select
            value={selectedBranch}
            onChange={e => setSelectedBranch(e.target.value as BranchKey)}
            className="appearance-none pl-9 pr-10 py-2.5 text-sm font-medium text-slate-700 bg-white border border-slate-200 rounded-xl shadow-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 cursor-pointer hover:border-indigo-300 transition-colors"
          >
            {BRANCH_OPTIONS.map(opt => (
              <option key={opt.value} value={opt.value}>{opt.label}</option>
            ))}
          </select>
        </div>
      </div>

      {/* ── KPI Cards ─────────────────────────────────────────── */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">

        {/* Card 1 — Revenue */}
        <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-6 flex flex-col gap-4 transition-all duration-300">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
              {isAll ? 'Tổng Doanh Thu Toàn Chuỗi' : `Doanh Thu — ${kpi.label}`}
            </span>
            <div className="w-9 h-9 rounded-xl bg-emerald-100 flex items-center justify-center">
              <TrendingUp className="w-4 h-4 text-emerald-600" />
            </div>
          </div>
          <div>
            <div className="text-3xl font-extrabold text-slate-900 tracking-tight transition-all duration-300">
              {kpi.revenue.toLocaleString('vi-VN')}đ
            </div>
            <div className="flex items-center gap-1 mt-1">
              <ArrowUpRight className="w-3.5 h-3.5 text-emerald-500" />
              <span className="text-xs text-emerald-600 font-semibold">+0% so với tháng trước</span>
            </div>
          </div>
          <div className="h-1.5 bg-slate-100 rounded-full overflow-hidden">
            <div
              className="h-full bg-emerald-500 rounded-full transition-all duration-500"
              style={{ width: `${kpi.revenuePct}%` }}
            />
          </div>
        </div>

        {/* Card 2 — Invoices */}
        <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-6 flex flex-col gap-4 transition-all duration-300">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
              Tổng Số Hóa Đơn POS
            </span>
            <div className="w-9 h-9 rounded-xl bg-indigo-100 flex items-center justify-center">
              <Receipt className="w-4 h-4 text-indigo-600" />
            </div>
          </div>
          <div>
            <div className="text-3xl font-extrabold text-slate-900 tracking-tight transition-all duration-300">
              {kpi.invoices.toLocaleString('vi-VN')} đơn
            </div>
            <div className="text-xs text-slate-500 mt-1 font-medium">đơn hàng trong tháng này</div>
          </div>
          <div className="h-1.5 bg-slate-100 rounded-full overflow-hidden">
            <div
              className="h-full bg-indigo-500 rounded-full transition-all duration-500"
              style={{ width: `${kpi.invoices > 0 ? Math.round((kpi.invoices / 1240) * 100) : 0}%` }}
            />
          </div>
        </div>

        {/* Card 3 — Stock Alerts */}
        <div className="bg-white rounded-2xl border border-rose-100 shadow-sm p-6 flex flex-col gap-4 transition-all duration-300">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-rose-500 uppercase tracking-wider">
              Cảnh Báo Hết Hàng
            </span>
            <div className="w-9 h-9 rounded-xl bg-rose-100 flex items-center justify-center">
              <AlertTriangle className="w-4 h-4 text-rose-500" />
            </div>
          </div>
          <div>
            <div className="text-3xl font-extrabold text-rose-500 tracking-tight transition-all duration-300">
              {kpi.stockAlert}
            </div>
            <div className="text-xs text-rose-400 mt-1 font-medium">mặt hàng sắp hết kho</div>
          </div>
          <div className="h-1.5 bg-rose-100 rounded-full overflow-hidden">
            <div
              className="h-full bg-rose-500 rounded-full transition-all duration-500"
              style={{ width: `${kpi.stockAlert > 0 ? Math.round((kpi.stockAlert / 12) * 100) : 0}%` }}
            />
          </div>
        </div>
      </div>

      {/* ── Branch Performance Bars ─────────────────────────────── */}
      <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-6">
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-2">
            <BarChart3 className="w-5 h-5 text-indigo-500" />
            <h2 className="font-bold text-slate-900">
              {isAll ? 'Hiệu suất doanh thu theo Chi nhánh' : `Chi tiết — ${kpi.label}`}
            </h2>
          </div>
          {!isAll && (
            <button
              onClick={() => setSelectedBranch('ALL')}
              className="text-xs text-indigo-600 hover:text-indigo-700 font-semibold transition-colors"
            >
              ← Xem toàn hệ thống
            </button>
          )}
        </div>

        <div className="space-y-5">
          {visibleBars.map(branch => (
            <div key={branch.key}>
              <div className="flex items-center justify-between mb-1.5">
                <div className="flex items-center gap-2">
                  <Store className="w-3.5 h-3.5 text-slate-400" />
                  <span className="text-sm font-medium text-slate-700">{branch.name}</span>
                </div>
                <div className="flex items-center gap-3">
                  <span className="text-sm font-bold text-slate-900">
                    {branch.revenue.toLocaleString('vi-VN')}đ
                  </span>
                  <span className="text-xs font-semibold text-slate-500 w-8 text-right">
                    {isAll ? `${branch.pct}%` : '100%'}
                  </span>
                </div>
              </div>
              <div className="h-3 bg-slate-100 rounded-full overflow-hidden">
                <div
                  className={`h-full ${branch.color} rounded-full transition-all duration-700`}
                  style={{ width: isAll ? `${branch.pct}%` : '100%' }}
                />
              </div>
            </div>
          ))}
        </div>

        <div className="mt-5 pt-5 border-t border-slate-100 flex items-center justify-between text-sm">
          <span className="text-slate-500">
            {isAll ? 'Tổng doanh thu chuỗi' : `Doanh thu ${kpi.label}`}
          </span>
          <span className="font-extrabold text-slate-900 text-lg">
            {kpi.revenue.toLocaleString('vi-VN')}đ
          </span>
        </div>
      </div>

      {/* ── Recent Transactions ─────────────────────────────────── */}
      <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 flex items-center gap-2">
          <Clock className="w-4 h-4 text-slate-400" />
          <h2 className="font-bold text-slate-900">Luồng Giao dịch Gần nhất</h2>
          {!isAll && (
            <span className="ml-2 text-xs bg-indigo-100 text-indigo-700 font-semibold px-2 py-0.5 rounded-full">
              {kpi.label}
            </span>
          )}
          <span className="ml-auto text-xs text-slate-400 font-medium">Hôm nay</span>
        </div>

        {visibleTx.length === 0 ? (
          <div className="py-12 text-center text-sm text-slate-400">
            Chưa có giao dịch nào từ {kpi.label}
          </div>
        ) : (
          <div className="divide-y divide-slate-50">
            {visibleTx.map((tx, i) => (
              <div
                key={`${tx.id}-${i}`}
                className="flex items-center gap-4 px-6 py-3.5 hover:bg-slate-50 transition-colors"
              >
                {/* Timestamp */}
                <div className="flex-shrink-0 w-12 text-right">
                  <span className="text-xs font-mono text-slate-400">{tx.time}</span>
                </div>
                {/* Order ID */}
                <div className="flex-shrink-0">
                  <span className="font-mono text-sm font-bold text-slate-900">{tx.id}</span>
                </div>
                {/* Branch */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-1.5">
                    <Store className="w-3 h-3 text-slate-400 flex-shrink-0" />
                    <span className="text-sm text-slate-600 truncate">{tx.branch}</span>
                  </div>
                </div>
                {/* Amount */}
                <div className="flex-shrink-0 text-right">
                  <span className="text-sm font-bold text-slate-900">
                    {tx.amount.toLocaleString('vi-VN')}đ
                  </span>
                </div>
                {/* Status badge */}
                <div className="flex-shrink-0">
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-[11px] font-bold border border-emerald-200">
                    <CheckCircle2 className="w-3 h-3" /> PAID
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}

        <div className="px-6 py-3 border-t border-slate-100 bg-slate-50 flex items-center justify-between">
          <span className="text-xs text-slate-400">
            Hiển thị {visibleTx.length} giao dịch
            {!isAll ? ` — ${kpi.label}` : ' — Toàn chuỗi'}
          </span>
          <button
            onClick={() => setSelectedBranch('ALL')}
            className="text-xs text-indigo-600 hover:text-indigo-700 font-semibold transition"
          >
            {isAll ? '' : 'Xem toàn bộ →'}
          </button>
        </div>
      </div>
    </div>
  );
}

// ══════════════════════════════════════════════════════════════
// PRODUCTS ADMIN
// ══════════════════════════════════════════════════════════════
function ProductsAdmin() {
  const [data, setData] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [editId, setEditId] = useState<string | null>(null);
  const [editRow, setEditRow] = useState<Partial<Product>>({});

  const load = useCallback(async () => {
    setLoading(true);
    try { setData((await productService.getAll()).data); }
    catch (err: any) {
      console.warn('[AdminDashboard] Failed to fetch products, using fallback:', err);
      toast.error('Lỗi 403/Mất kết nối khi tải hàng hóa. Sử dụng dữ liệu demo.');
      setData([
        { id: 'prod-1', name: 'Sản phẩm mẫu A', price: 150000, stockQuantity: 25, status: 'AVAILABLE', productCode: 'PROD-001', categoryId: 'cat-1', categoryName: 'Điện thoại', ownerId: 'long', description: 'Mô tả sản phẩm mẫu A' },
        { id: 'prod-2', name: 'Sản phẩm mẫu B', price: 250000, stockQuantity: 3, status: 'AVAILABLE', productCode: 'PROD-002', categoryId: 'cat-2', categoryName: 'Phụ kiện', ownerId: 'cong', description: 'Mô tả sản phẩm mẫu B' },
      ]);
    }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { load(); }, [load]);

  const startEdit = (p: Product) => {
    setEditId(p.id);
    setEditRow({ name: p.name, price: p.price, stockQuantity: p.stockQuantity, status: p.status });
  };
  const cancelEdit = () => { setEditId(null); setEditRow({}); };

  const saveEdit = async (id: string) => {
    try {
      await productService.update(id, editRow);
      toast.success('Cập nhật thành công'); cancelEdit(); load();
    } catch { toast.error('Cập nhật thất bại'); }
  };

  const { deletingId, handleDelete } = useConfirmDelete(async (id) => {
    await productService.delete(id);
    toast.success('Đã xóa hàng hóa'); load();
  });

  const filtered = data.filter(p => p.name?.toLowerCase().includes(search.toLowerCase()));

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3 flex-wrap">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Tìm kiếm hàng hóa..." className="w-full pl-9 pr-4 py-2 text-sm border border-slate-200 rounded-lg outline-none focus:ring-2 focus:ring-indigo-500" />
        </div>
        <button onClick={load} title="Tải lại" className="p-2 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-500 transition"><RefreshCw className="w-4 h-4" /></button>
        <span className="text-xs text-slate-500">{filtered.length} bản ghi</span>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 border-b border-slate-200">
              <tr>
                {['ID', 'Tên hàng hóa', 'Giá bán', 'Tồn kho', 'Trạng thái', 'Thao tác'].map(h => (
                  <th key={h} className="text-left px-4 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wider whitespace-nowrap">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr><td colSpan={6} className="text-center py-12"><Loader2 className="w-6 h-6 animate-spin mx-auto text-slate-400" /></td></tr>
              ) : filtered.length === 0 ? (
                <tr><td colSpan={6} className="text-center py-12 text-slate-400 text-sm">Không tìm thấy hàng hóa</td></tr>
              ) : filtered.map(p => (
                <tr key={p.id} className="hover:bg-slate-50 transition-colors">
                  <td className="px-4 py-3 font-mono text-xs text-slate-400">{p.id.slice(0, 8)}</td>
                  <td className="px-4 py-3">
                    {editId === p.id
                      ? <input value={editRow.name || ''} onChange={e => setEditRow({ ...editRow, name: e.target.value })} className="w-full px-2 py-1 border border-slate-300 rounded text-sm" />
                      : <span className="font-medium text-slate-900">{p.name}</span>}
                  </td>
                  <td className="px-4 py-3">
                    {editId === p.id
                      ? <input type="number" value={editRow.price || ''} onChange={e => setEditRow({ ...editRow, price: Number(e.target.value) })} className="w-28 px-2 py-1 border border-slate-300 rounded text-sm" />
                      : <span>{Number(p.price).toLocaleString('vi-VN')}đ</span>}
                  </td>
                  <td className="px-4 py-3">
                    {editId === p.id
                      ? <input type="number" value={editRow.stockQuantity || ''} onChange={e => setEditRow({ ...editRow, stockQuantity: Number(e.target.value) })} className="w-20 px-2 py-1 border border-slate-300 rounded text-sm" />
                      : <span className={p.stockQuantity <= 5 ? 'text-rose-500 font-bold' : ''}>{p.stockQuantity}</span>}
                  </td>
                  <td className="px-4 py-3">
                    <span className={`text-xs font-semibold px-2 py-0.5 rounded-full ${p.status === 'AVAILABLE' ? 'bg-green-100 text-green-700' : 'bg-slate-100 text-slate-500'}`}>
                      {p.status === 'AVAILABLE' ? 'Đang bán' : p.status}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    {editId === p.id ? (
                      <div className="flex gap-1">
                        <button onClick={() => saveEdit(p.id)} title="Lưu" className="p-1.5 bg-green-100 text-green-700 rounded hover:bg-green-200 transition"><Save className="w-3.5 h-3.5" /></button>
                        <button onClick={cancelEdit} title="Hủy" className="p-1.5 bg-slate-100 text-slate-600 rounded hover:bg-slate-200 transition"><X className="w-3.5 h-3.5" /></button>
                      </div>
                    ) : (
                      <div className="flex gap-1">
                        <button onClick={() => startEdit(p)} title="Sửa" className="p-1.5 bg-indigo-50 text-indigo-600 rounded hover:bg-indigo-100 transition"><Pencil className="w-3.5 h-3.5" /></button>
                        <button onClick={() => handleDelete(p.id)} disabled={deletingId === p.id} title="Xóa" className="p-1.5 bg-red-50 text-red-600 rounded hover:bg-red-100 disabled:opacity-50 transition">
                          {deletingId === p.id ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Trash2 className="w-3.5 h-3.5" />}
                        </button>
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

// ══════════════════════════════════════════════════════════════
// ORDERS ADMIN
// ══════════════════════════════════════════════════════════════
function OrdersAdmin() {
  const [data, setData] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const response = await orderService.getOrders();
      const resData = response.data;
      const ordersData = resData && (resData as any).content 
        ? (resData as any).content 
        : (Array.isArray(resData) ? resData : []);
      setData(ordersData);
    }
    catch (err: any) {
      console.warn('[AdminDashboard] Failed to fetch orders, using fallback:', err);
      toast.error('Lỗi 403/Mất kết nối khi tải hóa đơn. Sử dụng dữ liệu demo.');
      setData([
        { id: 'order-1', totalAmount: 0, paymentMethod: 'VIETQR', paymentStatus: 'SUCCESS', status: 'PAID', createdAt: new Date().toISOString(), buyerId: 'cust-1', sellerId: 'long', items: [], shippingAddress: 'Hà Nội' },
      ]);
    }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { load(); }, [load]);

  const handleStatusChange = async (orderId: string, status: string) => {
    try { await orderService.updateStatus(orderId, status); toast.success('Cập nhật trạng thái thành công'); load(); }
    catch { toast.error('Cập nhật thất bại'); }
  };

  const filtered = data.filter(o => o.id?.toLowerCase().includes(search.toLowerCase()));

  const STATUS_VN: Record<string, string> = {
    PENDING: 'Chờ xử lý', PAID: 'Đã thanh toán',
    SHIPPED: 'Đang giao', DELIVERED: 'Đã giao', CANCELLED: 'Đã hủy',
  };
  const statusColors: Record<string, string> = {
    PENDING: 'bg-amber-100 text-amber-700', PAID: 'bg-blue-100 text-blue-700',
    SHIPPED: 'bg-purple-100 text-purple-700', DELIVERED: 'bg-green-100 text-green-700',
    CANCELLED: 'bg-red-100 text-red-600',
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Tìm theo mã hóa đơn..." className="w-full pl-9 pr-4 py-2 text-sm border border-slate-200 rounded-lg outline-none focus:ring-2 focus:ring-indigo-500" />
        </div>
        <button onClick={load} title="Tải lại" className="p-2 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-500 transition"><RefreshCw className="w-4 h-4" /></button>
      </div>
      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 border-b border-slate-200">
              <tr>{['Mã HĐ', 'Tổng tiền', 'Thanh toán', 'Trạng thái', 'Ngày tạo', 'Đổi trạng thái'].map(h => (
                <th key={h} className="text-left px-4 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wider whitespace-nowrap">{h}</th>
              ))}</tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr><td colSpan={6} className="text-center py-12"><Loader2 className="w-6 h-6 animate-spin mx-auto text-slate-400" /></td></tr>
              ) : filtered.map(o => (
                <tr key={o.id} className="hover:bg-slate-50 transition-colors">
                  <td className="px-4 py-3 font-mono text-xs font-bold text-slate-700">#{o.id.slice(0, 8)}</td>
                  <td className="px-4 py-3 font-semibold text-slate-900">{Number(o.totalAmount).toLocaleString('vi-VN')}đ</td>
                  <td className="px-4 py-3"><span className={`text-xs px-2 py-0.5 rounded-full font-semibold ${o.paymentStatus === 'SUCCESS' ? 'bg-green-100 text-green-700' : 'bg-amber-100 text-amber-700'}`}>{o.paymentMethod}</span></td>
                  <td className="px-4 py-3"><span className={`text-xs px-2 py-0.5 rounded-full font-semibold ${statusColors[o.status] || 'bg-slate-100 text-slate-500'}`}>{STATUS_VN[o.status] || o.status}</span></td>
                  <td className="px-4 py-3 text-xs text-slate-400 whitespace-nowrap">{o.createdAt ? new Date(o.createdAt).toLocaleDateString('vi-VN') : '—'}</td>
                  <td className="px-4 py-3">
                    <select value={o.status} onChange={e => handleStatusChange(o.id, e.target.value)} className="text-xs border border-slate-200 rounded-lg px-2 py-1.5 outline-none focus:ring-1 focus:ring-indigo-500 bg-white">
                      {Object.entries(STATUS_VN).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                    </select>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

// ══════════════════════════════════════════════════════════════
// USERS / BRANCH ADMIN
// ══════════════════════════════════════════════════════════════
function UsersAdmin() {
  const [data, setData] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/branches');
      setData(res.data || []);
    }
    catch (err: any) {
      console.warn('[AdminDashboard] Failed to fetch branches:', err);
      setData([
        { id: 'user-2', username: 'long_shop', email: 'long@shop.com', parentId: null },
      ]);
    }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { load(); }, [load]);

  const { deletingId, handleDelete } = useConfirmDelete(async (id) => {
    await api.delete(`/branches/${id}`);
    toast.success('Đã tách chi nhánh khỏi chuỗi');
    load();
  });

  const filtered = data.filter((u: any) =>
    u.username?.toLowerCase().includes(search.toLowerCase()) ||
    u.email?.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Tìm theo tên đăng nhập / email..." className="w-full pl-9 pr-4 py-2 text-sm border border-slate-200 rounded-lg outline-none focus:ring-2 focus:ring-indigo-500" />
        </div>
        <button onClick={load} title="Tải lại" className="p-2 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-500 transition"><RefreshCw className="w-4 h-4" /></button>
      </div>
      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 border-b border-slate-200">
            <tr>{['ID', 'Tên đăng nhập', 'Email', 'Vai trò', 'Thao tác'].map(h => (
              <th key={h} className="text-left px-4 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wider">{h}</th>
            ))}</tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {loading ? (
              <tr><td colSpan={5} className="text-center py-12"><Loader2 className="w-6 h-6 animate-spin mx-auto text-slate-400" /></td></tr>
            ) : filtered.map((u: any) => (
              <tr key={u.id} className="hover:bg-slate-50">
                <td className="px-4 py-3 font-mono text-xs text-slate-400">{u.id?.slice(0, 8)}</td>
                <td className="px-4 py-3 font-medium text-slate-900">{u.username}</td>
                <td className="px-4 py-3 text-slate-600">{u.email}</td>
                <td className="px-4 py-3">
                  <span className={`text-xs px-2 py-0.5 rounded-full font-semibold ${u.role === 'ADMIN' ? 'bg-purple-100 text-purple-700' : 'bg-slate-100 text-slate-500'}`}>
                    {u.role === 'ADMIN' ? 'Quản trị' : 'Chi nhánh'}
                  </span>
                </td>
                <td className="px-4 py-3">
                  <button onClick={() => handleDelete(u.id)} disabled={deletingId === u.id || u.role === 'ADMIN'}
                    title={u.role === 'ADMIN' ? 'Không thể xóa tài khoản Admin' : 'Xóa chi nhánh'}
                    className="p-1.5 bg-red-50 text-red-600 rounded hover:bg-red-100 disabled:opacity-30 disabled:cursor-not-allowed transition">
                    {deletingId === u.id ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Trash2 className="w-3.5 h-3.5" />}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// ══════════════════════════════════════════════════════════════
// CATEGORIES ADMIN
// ══════════════════════════════════════════════════════════════
function CategoriesAdmin() {
  const [data, setData] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAdd, setShowAdd] = useState(false);
  const [newCat, setNewCat] = useState({ name: '', slug: '' });
  const [adding, setAdding] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try { setData((await categoryService.getAll()).data); }
    catch { toast.error('Không thể tải nhóm sản phẩm'); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { load(); }, [load]);

  const handleAdd = async () => {
    if (!newCat.name.trim() || !newCat.slug.trim()) return toast.error('Tên và slug không được để trống');
    setAdding(true);
    try {
      await categoryService.create(newCat);
      toast.success('Đã thêm nhóm sản phẩm');
      setNewCat({ name: '', slug: '' }); setShowAdd(false); load();
    } catch { toast.error('Thêm thất bại'); } finally { setAdding(false); }
  };

  const { deletingId, handleDelete } = useConfirmDelete(async (id) => {
    await categoryService.remove(id); toast.success('Đã xóa nhóm sản phẩm'); load();
  });

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3">
        <button onClick={load} title="Tải lại" className="p-2 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-500 transition"><RefreshCw className="w-4 h-4" /></button>
        <button onClick={() => setShowAdd(v => !v)} className="flex items-center gap-2 px-4 py-2 bg-indigo-600 text-white rounded-lg text-sm font-medium hover:bg-indigo-700 transition">
          <Plus className="w-4 h-4" /> Thêm nhóm sản phẩm
        </button>
      </div>

      {showAdd && (
        <div className="bg-indigo-50 border border-indigo-100 rounded-xl p-4 flex flex-wrap gap-3 items-end">
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Tên nhóm</label>
            <input value={newCat.name} onChange={e => setNewCat({ ...newCat, name: e.target.value })} className="px-3 py-2 text-sm border border-slate-200 rounded-lg" placeholder="Điện tử" />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Slug</label>
            <input value={newCat.slug} onChange={e => setNewCat({ ...newCat, slug: e.target.value })} className="px-3 py-2 text-sm border border-slate-200 rounded-lg" placeholder="dien-tu" />
          </div>
          <button onClick={handleAdd} disabled={adding} className="flex items-center gap-1.5 px-4 py-2 bg-indigo-600 text-white rounded-lg text-sm font-medium hover:bg-indigo-700 disabled:opacity-60 transition">
            {adding ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />} Lưu
          </button>
          <button onClick={() => setShowAdd(false)} className="px-4 py-2 border border-slate-200 rounded-lg text-sm text-slate-600 hover:bg-slate-50 transition">Hủy</button>
        </div>
      )}

      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 border-b border-slate-200">
            <tr>{['ID', 'Tên nhóm', 'Slug', 'Nhóm cha', 'Thao tác'].map(h => (
              <th key={h} className="text-left px-4 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wider">{h}</th>
            ))}</tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {loading ? (
              <tr><td colSpan={5} className="text-center py-12"><Loader2 className="w-6 h-6 animate-spin mx-auto text-slate-400" /></td></tr>
            ) : data.map(c => (
              <tr key={c.id} className="hover:bg-slate-50">
                <td className="px-4 py-3 font-mono text-xs text-slate-400">{c.id.slice(0, 8)}</td>
                <td className="px-4 py-3 font-medium text-slate-900">{c.name}</td>
                <td className="px-4 py-3 text-slate-500 font-mono text-xs">{c.slug}</td>
                <td className="px-4 py-3 text-xs text-slate-400 font-mono">{c.parentId ? c.parentId.slice(0, 8) : '—'}</td>
                <td className="px-4 py-3">
                  <button onClick={() => handleDelete(c.id)} disabled={deletingId === c.id} title="Xóa nhóm" className="p-1.5 bg-red-50 text-red-600 rounded hover:bg-red-100 disabled:opacity-50 transition">
                    {deletingId === c.id ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Trash2 className="w-3.5 h-3.5" />}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// ══════════════════════════════════════════════════════════════
// CRM — CUSTOMER MANAGEMENT
// ══════════════════════════════════════════════════════════════

/** Badge styles and labels keyed by CustomerType */
const CUSTOMER_TYPE_CONFIG: Record<CustomerType, { label: string; className: string }> = {
  NORMAL:   { label: 'Thường',   className: 'bg-slate-100 text-slate-600 border border-slate-200' },
  LOYAL:    { label: 'Thân thiết', className: 'bg-blue-100 text-blue-700 border border-blue-200' },
  SILVER:   { label: 'Bạc',      className: 'bg-gray-200 text-gray-700 border border-gray-300' },
  GOLD:     { label: 'Vàng',     className: 'bg-amber-100 text-amber-700 border border-amber-200' },
  VIP:      { label: 'VIP',      className: 'bg-purple-100 text-purple-700 border border-purple-300' },
  PLATINUM: { label: 'Bạch kim', className: 'bg-indigo-100 text-indigo-700 border border-indigo-300' },
  DIAMOND:  { label: 'Kim cương', className: 'bg-cyan-100 text-cyan-700 border border-cyan-300' },
};

function CustomerTypeBadge({ type }: { type: CustomerType }) {
  const cfg = CUSTOMER_TYPE_CONFIG[type] ?? CUSTOMER_TYPE_CONFIG.NORMAL;
  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold tracking-wide ${cfg.className}`}>
      {cfg.label}
    </span>
  );
}

function CustomersAdmin() {
  const [data, setData] = useState<Customer[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    try { setData((await customerService.getAll()).data); }
    catch (err: any) {
      console.warn('[AdminDashboard] Failed to fetch customers, using fallback:', err);
      toast.error('Lỗi 403/Mất kết nối khi tải danh sách khách hàng. Sử dụng dữ liệu demo.');
      setData([
        { id: 'cust-1', fullName: 'Nguyễn Văn A', phone: '0987654321', customerType: 'VIP', totalSpent: 0, discountPercentage: 18, notes: 'Khách hàng VIP lâu năm' },
      ]);
    }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { load(); }, [load]);

  const filtered = data.filter(c =>
    c.fullName?.toLowerCase().includes(search.toLowerCase()) ||
    c.phone?.includes(search)
  );

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3 flex-wrap">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <input
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Tìm theo tên hoặc SĐT..."
            className="w-full pl-9 pr-4 py-2 text-sm border border-slate-200 rounded-lg outline-none focus:ring-2 focus:ring-indigo-500"
          />
        </div>
        <button onClick={load} title="Tải lại" className="p-2 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-500 transition">
          <RefreshCw className="w-4 h-4" />
        </button>
        <span className="text-xs text-slate-500">{filtered.length} khách hàng</span>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 border-b border-slate-200">
              <tr>
                {[
                  'Tên khách hàng',
                  'Số điện thoại',
                  'Phân loại hạng',
                  'Tổng chi tiêu',
                  'Mức chiết khấu',
                  'Ghi chú chăm sóc',
                ].map(h => (
                  <th
                    key={h}
                    className="text-left px-4 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wider whitespace-nowrap"
                  >
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr><td colSpan={6} className="text-center py-12"><Loader2 className="w-6 h-6 animate-spin mx-auto text-slate-400" /></td></tr>
              ) : filtered.length === 0 ? (
                <tr><td colSpan={6} className="text-center py-12 text-slate-400 text-sm">Chưa có dữ liệu khách hàng</td></tr>
              ) : filtered.map(c => (
                <tr key={c.id} className="hover:bg-slate-50 transition-colors">
                  {/* Tên khách hàng */}
                  <td className="px-4 py-3">
                    <span className="font-semibold text-slate-900">{c.fullName}</span>
                  </td>
                  {/* Số điện thoại */}
                  <td className="px-4 py-3 font-mono text-sm text-slate-600">{c.phone}</td>
                  {/* Phân loại hạng */}
                  <td className="px-4 py-3">
                    <CustomerTypeBadge type={c.customerType} />
                  </td>
                  {/* Tổng chi tiêu */}
                  <td className="px-4 py-3 font-medium text-slate-900 whitespace-nowrap">
                    {Number(c.totalSpent).toLocaleString('vi-VN')}đ
                  </td>
                  {/* Mức chiết khấu */}
                  <td className="px-4 py-3">
                    <span className="font-bold text-indigo-700 text-sm">{c.discountPercentage}%</span>
                  </td>
                  {/* Ghi chú chăm sóc */}
                  <td className="px-4 py-3 text-slate-500 max-w-xs">
                    <span className="truncate block" title={c.notes}>
                      {c.notes || <span className="text-slate-300 italic">Không có ghi chú</span>}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

// ══════════════════════════════════════════════════════════════
// REVIEWS / CRM ADMIN
// ══════════════════════════════════════════════════════════════
function ReviewsAdmin() {
  const [data, setData] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try { const res = await api.get('/reviews'); setData(res.data || []); }
    catch (err: any) {
      console.warn('[AdminDashboard] Failed to fetch reviews, using fallback:', err);
      toast.error('Lỗi 404/Mất kết nối khi tải phản hồi CRM. Sử dụng dữ liệu demo.');
      setData([
        { id: 'rev-1', productId: 'prod-1', userId: 'cust-1', rating: 5, comment: 'Dịch vụ và sản phẩm của chi nhánh rất xuất sắc!', createdAt: new Date().toISOString() },
      ]);
    }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { load(); }, [load]);

  const { deletingId, handleDelete } = useConfirmDelete(async (id) => {
    await api.delete(`/reviews/${id}`); toast.success('Đã xóa phản hồi'); load();
  });

  const stars = (n: number) => '★'.repeat(Math.max(0, n)) + '☆'.repeat(Math.max(0, 5 - n));

  return (
    <div className="space-y-4">
      <button onClick={load} title="Tải lại" className="p-2 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-500 transition"><RefreshCw className="w-4 h-4" /></button>
      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 border-b border-slate-200">
            <tr>{['ID', 'Mã SP', 'Khách hàng', 'Mức hài lòng', 'Nội dung', 'Ngày', 'Thao tác'].map(h => (
              <th key={h} className="text-left px-4 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wider whitespace-nowrap">{h}</th>
            ))}</tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {loading ? (
              <tr><td colSpan={7} className="text-center py-12"><Loader2 className="w-6 h-6 animate-spin mx-auto text-slate-400" /></td></tr>
            ) : data.length === 0 ? (
              <tr><td colSpan={7} className="text-center py-12 text-slate-400 text-sm">Chưa có phản hồi nào</td></tr>
            ) : data.map((r: any) => (
              <tr key={r.id} className="hover:bg-slate-50">
                <td className="px-4 py-3 font-mono text-xs text-slate-400">{r.id?.slice(0, 8)}</td>
                <td className="px-4 py-3 font-mono text-xs text-slate-400">{r.productId?.slice(0, 8)}</td>
                <td className="px-4 py-3 text-slate-700">{r.reviewer?.fullName || r.userId?.slice(0, 8) || '—'}</td>
                <td className="px-4 py-3 text-amber-500 text-sm tracking-tight">{stars(r.rating)}</td>
                <td className="px-4 py-3 text-slate-600 max-w-xs truncate">{r.comment}</td>
                <td className="px-4 py-3 text-xs text-slate-400 whitespace-nowrap">{r.createdAt ? new Date(r.createdAt).toLocaleDateString('vi-VN') : '—'}</td>
                <td className="px-4 py-3">
                  <button onClick={() => handleDelete(r.id)} disabled={deletingId === r.id} title="Xóa phản hồi" className="p-1.5 bg-red-50 text-red-600 rounded hover:bg-red-100 disabled:opacity-50 transition">
                    {deletingId === r.id ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Trash2 className="w-3.5 h-3.5" />}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// ══════════════════════════════════════════════════════════════
// ROOT — AdminDashboard  (default: executive dashboard)
// ══════════════════════════════════════════════════════════════
const SECTION_MAP: Record<AdminSection, React.ReactNode> = {
  dashboard:  <ExecDashboard />,
  products:   <ProductsAdmin />,
  orders:     <OrdersAdmin />,
  users:      <UsersAdmin />,
  categories: <CategoriesAdmin />,
  reviews:    <ReviewsAdmin />,
  customers:  <CustomersAdmin />,
};

export default function AdminDashboard() {
  const [activeSection, setActiveSection] = useState<AdminSection>('dashboard');
  return (
    <AdminLayout activeSection={activeSection} onSectionChange={setActiveSection}>
      {SECTION_MAP[activeSection]}
    </AdminLayout>
  );
}
