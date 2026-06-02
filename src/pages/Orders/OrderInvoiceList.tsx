import { useState, useEffect, useCallback } from 'react';
import {
  Receipt, RefreshCw, Search, Loader2,
  ChevronDown, ShoppingBag, Store, Clock, FileSpreadsheet, X, Eye
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import api from '../../api/axiosConfig';
import { orderService } from '../../api';
import { useAuthStore } from '../../store/authStore';
import type { Order } from '../../types';
import toast from 'react-hot-toast';

// ─── Status badge configuration ──────────────────────────────
const STATUS_BADGE: Record<string, { label: string; cls: string; dot: string }> = {
  PENDING:   { label: 'Chờ xử lý',      cls: 'bg-amber-100 border-amber-200 text-amber-800',    dot: 'bg-amber-500' },
  PAID:      { label: 'Đã thanh toán',   cls: 'bg-emerald-100 border-emerald-200 text-emerald-800', dot: 'bg-emerald-500' },
  CANCELLED: { label: 'Đã hủy',          cls: 'bg-rose-100 border-rose-200 text-rose-800',          dot: 'bg-rose-500' },
  SHIPPED:   { label: 'Đang giao',       cls: 'bg-blue-100 border-blue-200 text-blue-800',       dot: 'bg-blue-500' },
  DELIVERED: { label: 'Đã giao',         cls: 'bg-indigo-100 border-indigo-200 text-indigo-800', dot: 'bg-indigo-500' },
};

const PAYMENT_BADGE: Record<string, { label: string; cls: string }> = {
  PENDING: { label: 'Chưa thanh toán',   cls: 'bg-slate-100 text-slate-700 border-slate-200' },
  SUCCESS: { label: 'Đã thanh toán',     cls: 'bg-emerald-100 text-emerald-800 border-emerald-200' },
  FAILED:  { label: 'Thanh toán thất bại',  cls: 'bg-rose-100 text-rose-800 border-rose-200' },
};

const STATUS_OPTIONS = ['ALL', 'PENDING', 'PAID', 'CANCELLED', 'SHIPPED', 'DELIVERED'];
const PAYMENT_METHODS: Record<string, string> = { COD: 'COD', MOMO: 'MoMo', VIETQR: 'VietQR' };

function StatusBadgeCell({ status }: { status: string }) {
  const cfg = STATUS_BADGE[status] ?? { label: status, cls: 'bg-slate-100 border-slate-200 text-slate-700', dot: 'bg-slate-400' };
  return (
    <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold border ${cfg.cls}`}>
      <span className={`w-2 h-2 rounded-full ${cfg.dot}`} />
      {cfg.label}
    </span>
  );
}

export default function OrderInvoiceList() {
  const { user } = useAuthStore();
  const [viewType, setViewType] = useState<'purchases' | 'sales'>('sales');
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [search, setSearch] = useState('');
  const [exportLoading, setExportLoading] = useState(false);
  const [selectedOrderIds, setSelectedOrderIds] = useState<string[]>([]);
  
  // Branches list for filtering
  const [branches, setBranches] = useState<any[]>([]);
  const [selectedBranch, setSelectedBranch] = useState<string>('');

  // Fetch branches for filter selection
  useEffect(() => {
    const fetchBranches = async () => {
      try {
        const res = await api.get('/branches');
        setBranches(Array.isArray(res.data) ? res.data : []);
      } catch (err) {
        console.warn('Failed to load branches for invoice filtering', err);
      }
    };
    fetchBranches();
  }, []);

  // Modal for detail view
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);

  const handleExportExcel = async () => {
    if (selectedOrderIds.length === 0) {
      toast.error('Vui lòng chọn ít nhất một hóa đơn để xuất Excel!');
      return;
    }
    setExportLoading(true);
    const exportToast = toast.loading('Đang chuẩn bị xuất hóa đơn...');
    try {
      // 1. Fetch from backend with responseType 'blob' and filtered by selected ids
      const response = await api.get('/orders/export', {
        params: { ids: selectedOrderIds.join(',') },
        responseType: 'blob'
      });

      // Generate a temporary download URL for the blob
      const blob = new Blob([response.data], { 
        type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' 
      });
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `hoadon_${Date.now()}.xlsx`);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
      toast.success('Xuất file Excel thành công!', { id: exportToast });
    } catch (err) {
      console.error('Failed to export Excel from backend', err);
      toast.error('Lỗi khi xuất hóa đơn file Excel từ backend', { id: exportToast });
    } finally {
      setExportLoading(false);
    }
  };

  const loadOrders = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    setSelectedOrderIds([]); // Reset selection on reload
    try {
      // Determine branchId for the query:
      // If branch user, always query by their own username.
      // If parent user, optionally filter by selectedBranch.
      let queryBranchId: string | undefined = undefined;
      if (user.role === 'BRANCH') {
        queryBranchId = user.username;
      } else if (viewType === 'sales' && selectedBranch) {
        queryBranchId = selectedBranch;
      }

      const res = await orderService.getOrders(queryBranchId);
      const resData = res.data;
      // Handle Spring Data Page structure or standard array response safely
      let data: Order[] = resData && (resData as any).content 
        ? (resData as any).content 
        : (Array.isArray(resData) ? resData : []);

      // Filter by buyer/seller
      if (viewType === 'purchases') {
        data = data.filter(o => o.buyerId === user.id);
      }

      // Sort newest first
      data.sort((a, b) =>
        new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime()
      );
      setOrders(data);
    } catch (err) {
      console.error('[OrderInvoiceList] Failed to load orders', err);
      toast.error('Không thể tải danh sách hóa đơn');
    } finally {
      setLoading(false);
    }
  }, [user, viewType, selectedBranch]);

  useEffect(() => {
    loadOrders();
  }, [loadOrders]);

  const handleUpdateStatus = async (orderId: string, status: Order['status']) => {
    try {
      await api.put(`/orders/${orderId}/status`, { status });
      toast.success('Cập nhật trạng thái thành công');
      loadOrders();
      if (selectedOrder?.id === orderId) {
        setSelectedOrder(prev => prev ? { ...prev, status } : null);
      }
    } catch {
      toast.error('Cập nhật thất bại');
    }
  };

  // Combined filter: status + search
  const displayed = orders.filter(o => {
    const matchStatus = statusFilter === 'ALL' || o.status === statusFilter;
    const matchSearch = !search.trim() ||
      o.id.toLowerCase().includes(search.toLowerCase()) ||
      o.buyerId?.toLowerCase().includes(search.toLowerCase()) ||
      o.buyer?.fullName?.toLowerCase().includes(search.toLowerCase());
    return matchStatus && matchSearch;
  });

  return (
    <div className="space-y-5 h-full flex flex-col min-h-0">
      {/* ── Header ─────────────────────────────────────── */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 flex-shrink-0">
        <div>
          <h2 className="text-lg font-bold text-slate-900">Quản lý hóa đơn & Lịch sử thanh toán</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Tìm thấy <span className="font-bold text-indigo-600">{displayed.length}</span> hóa đơn
            {statusFilter !== 'ALL' ? ` trong trạng thái ${STATUS_BADGE[statusFilter]?.label}` : ''}
          </p>
        </div>
        <div className="flex gap-2 self-start">
          <button
            onClick={handleExportExcel}
            disabled={exportLoading}
            className="flex items-center gap-1.5 px-4 py-2 text-xs font-bold bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white rounded-xl transition shadow-sm"
          >
            {exportLoading ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <FileSpreadsheet className="w-3.5 h-3.5" />
            )}
            Xuất hóa đơn file Excel
          </button>

          <button
            onClick={loadOrders}
            disabled={loading}
            className="flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-600 bg-white border border-slate-200 rounded-xl hover:bg-slate-50 transition"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            Tải lại
          </button>
        </div>
      </div>

      {/* ── Controls ───────────────────────────────────── */}
      <div className="flex flex-wrap items-center gap-3 flex-shrink-0 bg-white border border-slate-200 rounded-2xl p-3 shadow-sm">
        {/* View toggle */}
        <div className="flex bg-slate-100 rounded-xl p-1 gap-0.5 border border-slate-100">
          <button
            onClick={() => setViewType('sales')}
            className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all ${
              viewType === 'sales'
                ? 'bg-white text-indigo-700 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Store className="w-3.5 h-3.5" />
            Hóa đơn bán ra
          </button>
          <button
            onClick={() => setViewType('purchases')}
            className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all ${
              viewType === 'purchases'
                ? 'bg-white text-indigo-700 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <ShoppingBag className="w-3.5 h-3.5" />
            Hóa đơn mua vào
          </button>
        </div>

        {/* Status filter */}
        <div className="relative">
          <select
            value={statusFilter}
            onChange={e => setStatusFilter(e.target.value)}
            className="appearance-none pl-3 pr-8 py-2 text-xs font-semibold border border-slate-200 rounded-xl bg-white focus:ring-2 focus:ring-indigo-300 outline-none cursor-pointer text-slate-700"
          >
            {STATUS_OPTIONS.map(s => (
              <option key={s} value={s}>
                {s === 'ALL' ? 'Tất cả trạng thái' : (STATUS_BADGE[s]?.label ?? s)}
              </option>
            ))}
          </select>
          <ChevronDown className="absolute right-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400 pointer-events-none" />
        </div>

        {/* Branch filter (only for sales view) */}
        {viewType === 'sales' && branches.length > 0 && (
          <div className="relative">
            <select
              value={selectedBranch}
              onChange={e => {
                setSelectedBranch(e.target.value);
              }}
              className="appearance-none pl-3 pr-8 py-2 text-xs font-semibold border border-slate-200 rounded-xl bg-white focus:ring-2 focus:ring-indigo-300 outline-none cursor-pointer text-slate-700"
            >
              <option value="">Tất cả chi nhánh con</option>
              {branches.map(b => (
                <option key={b.id} value={b.username}>
                  {b.username}
                </option>
              ))}
            </select>
            <ChevronDown className="absolute right-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400 pointer-events-none" />
          </div>
        )}

        {/* Search */}
        <div className="relative flex-1 max-w-xs">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Tìm theo mã đơn, khách hàng..."
            className="w-full pl-9 pr-3 py-2 text-xs border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-300 focus:border-transparent outline-none transition bg-white text-slate-700"
          />
        </div>
      </div>

      {/* ── Table ──────────────────────────────────────── */}
      <div className="flex-1 bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden flex flex-col min-h-0">
        <div className="overflow-auto flex-1">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 border-b border-slate-200 sticky top-0 z-10">
              <tr>
                <th className="px-4 py-3 text-center w-10">
                  <input
                    type="checkbox"
                    checked={displayed.length > 0 && selectedOrderIds.length === displayed.length}
                    onChange={(e) => {
                      if (e.target.checked) {
                        setSelectedOrderIds(displayed.map(o => o.id));
                      } else {
                        setSelectedOrderIds([]);
                      }
                    }}
                    className="rounded text-indigo-600 focus:ring-indigo-500 cursor-pointer"
                  />
                </th>
                {[
                  'Mã hóa đơn',
                  viewType === 'sales' ? 'Khách hàng / Người mua' : 'Chi nhánh bán',
                  ...(viewType === 'sales' ? ['Chi nhánh bán'] : []),
                  'Phương thức',
                  'Tổng tiền (VND)',
                  'Trạng thái HĐ',
                  'Thanh toán',
                  'Thời gian tạo',
                  'Thao tác',
                ].map(h => (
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
              {loading ? (
                <tr>
                  <td colSpan={viewType === 'sales' ? 10 : 9} className="py-16 text-center">
                    <Loader2 className="w-8 h-8 animate-spin mx-auto text-indigo-500" />
                    <p className="text-xs text-slate-400 mt-2">Đang tải danh sách hóa đơn từ hệ thống...</p>
                  </td>
                </tr>
              ) : displayed.length === 0 ? (
                <tr>
                  <td colSpan={viewType === 'sales' ? 10 : 9} className="py-16 text-center">
                    <div className="flex flex-col items-center gap-2">
                      <div className="w-12 h-12 bg-slate-50 rounded-2xl flex items-center justify-center">
                        <Receipt className="w-6 h-6 text-slate-300" />
                      </div>
                      <p className="text-sm font-semibold text-slate-700">Chưa ghi nhận hóa đơn nào</p>
                      <p className="text-xs text-slate-400">
                        {viewType === 'sales'
                          ? 'Đơn hàng bán lẻ từ POS sẽ tự động hiển thị tại đây sau khi hoàn tất'
                          : 'Đơn hàng mua của bạn sẽ xuất hiện ở đây'}
                      </p>
                    </div>
                  </td>
                </tr>
              ) : (
                displayed.map((order, idx) => {
                  const payBadge = PAYMENT_BADGE[order.paymentStatus] ?? PAYMENT_BADGE.PENDING;
                  const canShip = viewType === 'sales' && order.status === 'PAID';
                  const canDeliver = viewType === 'sales' && order.status === 'SHIPPED';
                  const canCancel = order.status !== 'CANCELLED' && order.status !== 'DELIVERED';

                  return (
                    <motion.tr
                      key={order.id}
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      transition={{ delay: Math.min(idx * 0.02, 0.3) }}
                      className="hover:bg-slate-50/70 transition-colors"
                    >
                      <td className="px-4 py-3 text-center">
                        <input
                          type="checkbox"
                          checked={selectedOrderIds.includes(order.id)}
                          onChange={(e) => {
                            if (e.target.checked) {
                              setSelectedOrderIds(prev => [...prev, order.id]);
                            } else {
                              setSelectedOrderIds(prev => prev.filter(id => id !== order.id));
                            }
                          }}
                          className="rounded text-indigo-600 focus:ring-indigo-500 cursor-pointer"
                        />
                      </td>
                      {/* Order ID */}
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-1.5">
                          <Receipt className="w-3.5 h-3.5 text-indigo-500 flex-shrink-0" />
                          <span className="font-mono text-xs font-bold text-slate-800">
                            #{order.id.slice(0, 8).toUpperCase()}
                          </span>
                        </div>
                        <p className="font-mono text-[9px] text-slate-400 pl-5 mt-0.5">
                          {order.id.slice(8, 18)}...
                        </p>
                      </td>

                      {/* Buyer / Seller — Column 1 */}
                      <td className="px-4 py-3">
                        <p className="text-xs font-bold text-slate-800 truncate max-w-[150px]">
                          {viewType === 'sales'
                            ? (order.buyerId || 'Khách vãng lai')
                            : (order.sellerName || order.seller?.fullName || order.sellerId || 'Chi nhánh')}
                        </p>
                      </td>

                      {/* Chi nhánh bán — Column 2 (chỉ hiện cho view sales) */}
                      {viewType === 'sales' && (
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-1.5">
                            <Store className="w-3 h-3 text-indigo-400 flex-shrink-0" />
                            <p className="text-xs font-semibold text-indigo-700 truncate max-w-[130px]">
                              {(order as any).sellerName || order.sellerId || '—'}
                            </p>
                          </div>
                        </td>
                      )}

                      {/* Payment method */}
                      <td className="px-4 py-3">
                        <span className="text-xs font-semibold text-indigo-600 bg-indigo-50 border border-indigo-100 px-2.5 py-0.5 rounded-lg">
                          {PAYMENT_METHODS[order.paymentMethod] ?? order.paymentMethod}
                        </span>
                      </td>

                      {/* Total amount */}
                      <td className="px-4 py-3">
                        <span className="text-sm font-extrabold text-slate-900">
                          {Number(order.totalAmount).toLocaleString('vi-VN')}đ
                        </span>
                      </td>

                      {/* Order status badge */}
                      <td className="px-4 py-3">
                        <StatusBadgeCell status={order.status} />
                      </td>

                      {/* Payment status */}
                      <td className="px-4 py-3">
                        <span className={`inline-flex items-center text-[10px] font-bold px-2 py-0.5 rounded-full border ${payBadge.cls}`}>
                          {payBadge.label}
                        </span>
                      </td>

                      {/* Created at */}
                      <td className="px-4 py-3 whitespace-nowrap">
                        <div className="flex items-center gap-1 text-[11px] text-slate-500 font-medium">
                          <Clock className="w-3.5 h-3.5 text-slate-350" />
                          {order.createdAt
                            ? new Date(order.createdAt).toLocaleString('vi-VN', {
                                day: '2-digit', month: '2-digit', year: 'numeric',
                                hour: '2-digit', minute: '2-digit', second: '2-digit'
                              })
                            : '—'}
                        </div>
                      </td>

                      {/* Actions */}
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-1.5">
                          <button
                            onClick={() => setSelectedOrder(order)}
                            className="p-1.5 text-slate-500 hover:text-indigo-600 hover:bg-slate-100 rounded-lg transition"
                            title="Xem chi tiết đơn hàng"
                          >
                            <Eye className="w-4 h-4" />
                          </button>
                          
                          {canShip && (
                            <button
                              onClick={() => handleUpdateStatus(order.id, 'DELIVERED')}
                              className="px-2.5 py-1 text-[10px] font-bold bg-blue-600 hover:bg-blue-700 text-white rounded-lg transition whitespace-nowrap"
                            >
                              Giao hàng
                            </button>
                          )}
                          {canDeliver && (
                            <button
                              onClick={() => handleUpdateStatus(order.id, 'DELIVERED')}
                              className="px-2.5 py-1 text-[10px] font-bold bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg transition whitespace-nowrap"
                            >
                              Đã giao
                            </button>
                          )}
                          {canCancel && (
                            <button
                              onClick={() => handleUpdateStatus(order.id, 'CANCELLED')}
                              className="px-2 py-1 text-[10px] font-semibold bg-red-50 hover:bg-red-100 text-red-600 border border-red-250 rounded-lg transition whitespace-nowrap"
                            >
                              Hủy
                            </button>
                          )}
                        </div>
                      </td>
                    </motion.tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Footer summary */}
        {!loading && displayed.length > 0 && (
          <div className="px-5 py-3 border-t border-slate-100 bg-slate-50 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 flex-shrink-0">
            <span className="text-xs text-slate-500 font-medium">
              Hiển thị <span className="font-bold text-slate-700">{displayed.length}</span> hóa đơn trong phạm vi lọc
            </span>
            <span className="text-sm font-extrabold text-indigo-800">
              Tổng giá trị: {displayed.reduce((s, o) => s + (o.totalAmount || 0), 0).toLocaleString('vi-VN')}đ
            </span>
          </div>
        )}
      </div>

      {/* ── Detail View Modal ───────────────────────────────── */}
      <AnimatePresence>
        {selectedOrder && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-white rounded-2xl shadow-xl border border-slate-150 max-w-lg w-full overflow-hidden flex flex-col"
            >
              {/* Modal header */}
              <div className="px-5 py-4 bg-indigo-50 border-b border-indigo-100 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Receipt className="w-5 h-5 text-indigo-600" />
                  <h3 className="text-sm font-bold text-slate-800">
                    Chi tiết hóa đơn #{selectedOrder.id.slice(0, 8).toUpperCase()}
                  </h3>
                </div>
                <button
                  onClick={() => setSelectedOrder(null)}
                  className="p-1.5 hover:bg-indigo-100 rounded-lg text-slate-400 hover:text-slate-600 transition"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Modal Body */}
              <div className="p-5 space-y-4 overflow-y-auto max-h-[450px] text-xs">
                {/* General parameters */}
                <div className="grid grid-cols-2 gap-3 border-b border-slate-100 pb-3">
                  <div>
                    <span className="text-slate-400 block mb-0.5">Trạng thái đơn hàng:</span>
                    <StatusBadgeCell status={selectedOrder.status} />
                  </div>
                  <div>
                    <span className="text-slate-400 block mb-0.5">Trạng thái thanh toán:</span>
                    <span className={`inline-block font-bold px-2 py-0.5 rounded-full border ${PAYMENT_BADGE[selectedOrder.paymentStatus]?.cls}`}>
                      {PAYMENT_BADGE[selectedOrder.paymentStatus]?.label || selectedOrder.paymentStatus}
                    </span>
                  </div>
                  <div className="mt-2">
                    <span className="text-slate-400 block">Thời gian lập đơn:</span>
                    <span className="font-bold text-slate-800">
                      {selectedOrder.createdAt ? new Date(selectedOrder.createdAt).toLocaleString('vi-VN') : '—'}
                    </span>
                  </div>
                  <div className="mt-2">
                    <span className="text-slate-400 block">Phương thức thanh toán:</span>
                    <span className="font-bold text-indigo-600">{selectedOrder.paymentMethod}</span>
                  </div>
                </div>

                {/* Tenant IDs */}
                <div className="grid grid-cols-2 gap-2 border-b border-slate-100 pb-3 bg-slate-50 p-2.5 rounded-xl">
                  <div>
                    <span className="text-slate-400 block">Người bán:</span>
                    <span className="font-bold text-slate-800">
                      {selectedOrder.seller?.fullName || selectedOrder.sellerId || '—'}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-400 block">Khách hàng:</span>
                    <span className="font-bold text-slate-800">
                      {selectedOrder.buyer?.fullName || selectedOrder.buyerId || 'Khách vãng lai'}
                    </span>
                  </div>
                </div>

                {/* Items purchase */}
                <div>
                  <h4 className="font-bold text-slate-700 uppercase tracking-wide mb-2">Chi tiết sản phẩm mua</h4>
                  <div className="border border-slate-100 rounded-xl overflow-hidden divide-y divide-slate-100">
                    {selectedOrder.items && selectedOrder.items.length > 0 ? (
                      selectedOrder.items.map((item: any) => (
                        <div key={item.id} className="p-3 flex items-center justify-between bg-slate-50/30">
                          <div>
                            <p className="font-bold text-slate-800">{item.productName || item.product?.name || 'Sản phẩm'}</p>
                            <p className="text-[10px] text-slate-400">
                              Đơn giá: {Number(item.priceAtPurchase).toLocaleString('vi-VN')}đ × {item.quantity}
                            </p>
                          </div>
                          <span className="font-extrabold text-slate-900">
                            {(item.priceAtPurchase * item.quantity).toLocaleString('vi-VN')}đ
                          </span>
                        </div>
                      ))
                    ) : (
                      <p className="p-4 text-center text-slate-400">Không có dữ liệu mặt hàng</p>
                    )}
                  </div>
                </div>

                {/* Pricing sum */}
                <div className="text-right space-y-1.5 border-t border-slate-100 pt-3">
                  <div className="flex justify-between">
                    <span className="text-slate-400 font-medium">Tổng tiền gốc:</span>
                    <span className="font-semibold text-slate-700">
                      {selectedOrder.items?.reduce((s: number, i: any) => s + (i.priceAtPurchase * i.quantity), 0).toLocaleString('vi-VN')}đ
                    </span>
                  </div>
                  <div className="flex justify-between border-t border-dashed border-slate-200 pt-1.5">
                    <span className="text-slate-700 font-bold">Số tiền cuối cùng:</span>
                    <span className="text-sm font-extrabold text-indigo-700">
                      {Number(selectedOrder.totalAmount).toLocaleString('vi-VN')}đ
                    </span>
                  </div>
                </div>
              </div>

              {/* Modal actions */}
              <div className="px-5 py-3 border-t border-slate-100 bg-slate-50 flex justify-end gap-2">
                <button
                  onClick={() => setSelectedOrder(null)}
                  className="px-4 py-2 bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 font-semibold rounded-xl transition"
                >
                  Đóng
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
