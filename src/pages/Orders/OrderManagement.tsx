import { useState, useEffect, useCallback } from 'react';
import {
  Receipt, RefreshCw, Search, Loader2,
  ChevronDown, ShoppingBag, Store, Clock, FileSpreadsheet,
} from 'lucide-react';
import { motion } from 'framer-motion';
import { orderService, api } from '../../api';
import { useAuthStore } from '../../store/authStore';
import type { Order } from '../../types';
import toast from 'react-hot-toast';

// ============================================================
// OrderManagement — Full invoice management table
//
// Data: GET /api/orders (all orders relevant to current user)
// View toggle: "Hóa đơn mua" vs "Hóa đơn bán"
// Filter: by status
// Status badges: color-coded per design spec
// ============================================================

// ── Status badge config ───────────────────────────────────────
const STATUS_BADGE: Record<string, { label: string; cls: string; dot: string }> = {
  PENDING:   { label: 'Chờ xử lý',      cls: 'bg-amber-50 text-amber-700 border-amber-200',    dot: 'bg-amber-400' },
  PAID:      { label: 'Đã thanh toán',   cls: 'bg-emerald-50 text-emerald-700 border-emerald-200', dot: 'bg-emerald-500' },
  SHIPPED:   { label: 'Đang giao',       cls: 'bg-blue-50 text-blue-700 border-blue-200',       dot: 'bg-blue-500' },
  DELIVERED: { label: 'Đã giao',         cls: 'bg-indigo-50 text-indigo-700 border-indigo-200', dot: 'bg-indigo-500' },
  CANCELLED: { label: 'Đã hủy',          cls: 'bg-red-50 text-red-600 border-red-200',          dot: 'bg-red-500' },
};

const PAYMENT_BADGE: Record<string, { label: string; cls: string }> = {
  PENDING: { label: 'Chưa TT',   cls: 'bg-slate-100 text-slate-600' },
  SUCCESS: { label: 'Đã TT',     cls: 'bg-emerald-100 text-emerald-700' },
  FAILED:  { label: 'Thất bại',  cls: 'bg-red-100 text-red-600' },
};

const STATUS_OPTIONS = ['ALL', 'PENDING', 'PAID', 'SHIPPED', 'DELIVERED', 'CANCELLED'];
const PAYMENT_METHODS: Record<string, string> = { COD: 'COD', MOMO: 'MoMo', VIETQR: 'VietQR' };

function StatusBadgeCell({ status }: { status: string }) {
  const cfg = STATUS_BADGE[status] ?? { label: status, cls: 'bg-slate-100 text-slate-600 border-slate-200', dot: 'bg-slate-400' };
  return (
    <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${cfg.cls}`}>
      <span className={`w-1.5 h-1.5 rounded-full ${cfg.dot}`} />
      {cfg.label}
    </span>
  );
}

export default function OrderManagement() {
  const { user } = useAuthStore();
  const [viewType, setViewType] = useState<'purchases' | 'sales'>('sales');
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [search, setSearch] = useState('');
  const [exportLoading, setExportLoading] = useState(false);

  const handleExportExcel = async () => {
    setExportLoading(true);
    const exportToast = toast.loading('Đang chuẩn bị xuất hóa đơn...');
    try {
      // 1. Try to fetch from backend with responseType 'blob' as required
      const response = await api.get('/orders/export', {
        responseType: 'blob'
      });

      // If backend returns JSON, it's probably an error (like 404/500)
      if (response.data.type === 'application/json') {
        throw new Error('Backend export API not found, falling back to client-side CSV');
      }

      // Generate a temporary download URL for the blob
      const url = window.URL.createObjectURL(new Blob([response.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `danh-sach-hoa-don-${Date.now()}.xlsx`);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
      toast.success('Xuất file Excel thành công! (Từ Backend)', { id: exportToast });
    } catch (err) {
      console.warn('Backend export not implemented, falling back to client-side CSV generator.', err);
      // Fallback: Generate Excel-compatible CSV with UTF-8 BOM on the client side
      try {
        const headers = [
          'Mã hóa đơn',
          'Người mua',
          'Người bán',
          'Phương thức',
          'Tổng tiền (VND)',
          'Trạng thái HĐ',
          'Trạng thái TT',
          'Thời gian tạo'
        ];

        const rows = displayed.map(o => [
          o.id.toUpperCase(),
          o.buyer?.fullName || o.buyerId || 'Khách vãng lai',
          o.seller?.fullName || o.sellerId || 'Chi nhánh',
          o.paymentMethod || 'COD',
          o.totalAmount,
          o.status,
          o.paymentStatus,
          o.createdAt ? new Date(o.createdAt).toLocaleString('vi-VN') : ''
        ]);

        const BOM = '\uFEFF';
        const csvContent = BOM + [headers.join(','), ...rows.map(r => r.map(val => `"${String(val).replace(/"/g, '""')}"`).join(','))].join('\n');

        const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
        const url = window.URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.setAttribute('download', `danh-sach-hoa-don-${Date.now()}.csv`);
        document.body.appendChild(link);
        link.click();
        link.remove();
        window.URL.revokeObjectURL(url);
        toast.success('Xuất file Excel/CSV thành công!', { id: exportToast });
      } catch (fallbackErr) {
        toast.error('Xuất báo cáo thất bại', { id: exportToast });
      }
    } finally {
      setExportLoading(false);
    }
  };

  const loadOrders = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    try {
      const res = await orderService.getAll();
      const resData = res.data;
      let data: Order[] = resData && (resData as any).content 
        ? (resData as any).content 
        : (Array.isArray(resData) ? resData : []);

      // Client-side filter by buyer/seller
      if (viewType === 'purchases') {
        data = data.filter(o => o.buyerId === user.id);
      } else {
        data = data.filter(o => o.sellerId === user.id);
      }

      // Sort newest first
      data.sort((a, b) =>
        new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime()
      );
      setOrders(data);
    } catch (err) {
      console.error('[OrderManagement] Failed to load orders', err);
      toast.error('Không thể tải danh sách hóa đơn');
    } finally {
      setLoading(false);
    }
  }, [user, viewType]);

  useEffect(() => { loadOrders(); }, [loadOrders]);

  const handleUpdateStatus = async (orderId: string, status: Order['status']) => {
    try {
      await orderService.updateStatus(orderId, status);
      toast.success('Cập nhật trạng thái thành công');
      loadOrders();
    } catch {
      toast.error('Cập nhật thất bại');
    }
  };

  // Combined filter: status + search
  const displayed = orders.filter(o => {
    const matchStatus = statusFilter === 'ALL' || o.status === statusFilter;
    const matchSearch = !search.trim() ||
      o.id.toLowerCase().includes(search.toLowerCase()) ||
      o.buyerId?.toLowerCase().includes(search.toLowerCase());
    return matchStatus && matchSearch;
  });

  return (
    <div className="space-y-4 h-full flex flex-col">

      {/* ── Header ─────────────────────────────────────── */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 flex-shrink-0">
        <div>
          <h2 className="text-lg font-bold text-slate-900">Quản lý hóa đơn</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            {displayed.length} hóa đơn
            {statusFilter !== 'ALL' ? ` — trạng thái: ${STATUS_BADGE[statusFilter]?.label}` : ''}
          </p>
        </div>
        <div className="flex gap-2 self-start">
          <button
            onClick={handleExportExcel}
            disabled={exportLoading || displayed.length === 0}
            className="flex items-center gap-1.5 px-3 py-2 text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white rounded-xl transition shadow-sm"
          >
            {exportLoading ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <FileSpreadsheet className="w-3.5 h-3.5" />
            )}
            Xuất Excel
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
      <div className="flex flex-wrap items-center gap-3 flex-shrink-0">
        {/* View toggle */}
        <div className="flex bg-white border border-slate-200 rounded-xl p-1 gap-0.5">
          <button
            onClick={() => setViewType('sales')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
              viewType === 'sales'
                ? 'bg-indigo-600 text-white shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Store className="w-3.5 h-3.5" />
            Hóa đơn bán ra
          </button>
          <button
            onClick={() => setViewType('purchases')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
              viewType === 'purchases'
                ? 'bg-indigo-600 text-white shadow-sm'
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
            className="appearance-none pl-3 pr-8 py-2 text-xs font-medium border border-slate-200 rounded-xl bg-white focus:ring-2 focus:ring-indigo-300 outline-none cursor-pointer"
          >
            {STATUS_OPTIONS.map(s => (
              <option key={s} value={s}>
                {s === 'ALL' ? 'Tất cả trạng thái' : (STATUS_BADGE[s]?.label ?? s)}
              </option>
            ))}
          </select>
          <ChevronDown className="absolute right-2.5 top-1/2 -translate-y-1/2 w-3 h-3 text-slate-400 pointer-events-none" />
        </div>

        {/* Search */}
        <div className="relative flex-1 max-w-xs">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Tìm theo mã hóa đơn..."
            className="w-full pl-9 pr-3 py-2 text-xs border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-300 focus:border-transparent outline-none transition bg-white"
          />
        </div>
      </div>

      {/* ── Table ──────────────────────────────────────── */}
      <div className="flex-1 bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden flex flex-col">
        <div className="overflow-auto flex-1">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 border-b border-slate-200 sticky top-0 z-10">
              <tr>
                {[
                  'Mã hóa đơn',
                  viewType === 'sales' ? 'Người mua' : 'Người bán',
                  'Thanh toán',
                  'Tổng tiền',
                  'Trạng thái HĐ',
                  'Thanh toán',
                  'Thời gian tạo',
                  'Thao tác',
                ].map(h => (
                  <th
                    key={h}
                    className="text-left px-4 py-3 text-[11px] font-semibold text-slate-500 uppercase tracking-wider whitespace-nowrap"
                  >
                    {h}
                  </th>
                ))}
              </tr>
            </thead>

            <tbody className="divide-y divide-slate-50">
              {loading ? (
                <tr>
                  <td colSpan={8} className="py-16 text-center">
                    <Loader2 className="w-6 h-6 animate-spin mx-auto text-indigo-400" />
                    <p className="text-xs text-slate-400 mt-2">Đang tải dữ liệu...</p>
                  </td>
                </tr>
              ) : displayed.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-16 text-center">
                    <div className="flex flex-col items-center gap-2">
                      <div className="w-12 h-12 bg-slate-50 rounded-2xl flex items-center justify-center">
                        <Receipt className="w-6 h-6 text-slate-300" />
                      </div>
                      <p className="text-sm font-medium text-slate-500">Chưa có hóa đơn nào</p>
                      <p className="text-xs text-slate-400">
                        {viewType === 'sales'
                          ? 'Hóa đơn sẽ xuất hiện sau khi xuất từ POS'
                          : 'Hóa đơn mua sẽ xuất hiện ở đây'}
                      </p>
                    </div>
                  </td>
                </tr>
              ) : (
                displayed.map((order, idx) => {
                  const payBadge = PAYMENT_BADGE[order.paymentStatus] ?? PAYMENT_BADGE.PENDING;
                  const canShip = viewType === 'sales' && order.status === 'PAID';
                  const canDeliver = viewType === 'sales' && order.status === 'SHIPPED';

                  return (
                    <motion.tr
                      key={order.id}
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      transition={{ delay: idx * 0.02 }}
                      className="hover:bg-slate-50/80 transition-colors"
                    >
                      {/* Order ID */}
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <Receipt className="w-3.5 h-3.5 text-slate-400 flex-shrink-0" />
                          <span className="font-mono text-xs font-bold text-slate-700">
                            #{order.id.slice(0, 8).toUpperCase()}
                          </span>
                        </div>
                        <p className="font-mono text-[10px] text-slate-300 pl-5 mt-0.5">
                          {order.id.slice(8, 16)}...
                        </p>
                      </td>

                      {/* Buyer / Seller */}
                      <td className="px-4 py-3">
                        <p className="text-xs font-semibold text-slate-800 truncate max-w-[120px]">
                          {viewType === 'sales'
                            ? (order.buyer?.fullName || order.buyerId?.slice(0, 8) || '—')
                            : (order.seller?.fullName || order.sellerId?.slice(0, 8) || '—')}
                        </p>
                      </td>

                      {/* Payment method */}
                      <td className="px-4 py-3">
                        <span className="text-xs text-slate-600 font-medium">
                          {PAYMENT_METHODS[order.paymentMethod] ?? order.paymentMethod}
                        </span>
                      </td>

                      {/* Total amount */}
                      <td className="px-4 py-3">
                        <span className="text-sm font-bold text-slate-900">
                          {Number(order.totalAmount).toLocaleString('vi-VN')}đ
                        </span>
                      </td>

                      {/* Order status badge */}
                      <td className="px-4 py-3">
                        <StatusBadgeCell status={order.status} />
                      </td>

                      {/* Payment status */}
                      <td className="px-4 py-3">
                        <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${payBadge.cls}`}>
                          {payBadge.label}
                        </span>
                      </td>

                      {/* Created at */}
                      <td className="px-4 py-3 whitespace-nowrap">
                        <div className="flex items-center gap-1 text-[11px] text-slate-500">
                          <Clock className="w-3 h-3 text-slate-300" />
                          {order.createdAt
                            ? new Date(order.createdAt).toLocaleString('vi-VN', {
                                day: '2-digit', month: '2-digit', year: '2-digit',
                                hour: '2-digit', minute: '2-digit',
                              })
                            : '—'}
                        </div>
                      </td>

                      {/* Actions */}
                      <td className="px-4 py-3">
                        <div className="flex gap-1.5">
                          {canShip && (
                            <button
                              onClick={() => handleUpdateStatus(order.id, 'SHIPPED')}
                              className="px-2.5 py-1 text-[11px] font-semibold bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition whitespace-nowrap"
                            >
                              Giao hàng
                            </button>
                          )}
                          {canDeliver && (
                            <button
                              onClick={() => handleUpdateStatus(order.id, 'DELIVERED')}
                              className="px-2.5 py-1 text-[11px] font-semibold bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition whitespace-nowrap"
                            >
                              Đã giao
                            </button>
                          )}
                          {!canShip && !canDeliver && (
                            <span className="text-[11px] text-slate-300">—</span>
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
          <div className="px-4 py-2.5 border-t border-slate-100 bg-slate-50 flex items-center justify-between flex-shrink-0">
            <span className="text-xs text-slate-400">
              Hiển thị <span className="font-semibold text-slate-600">{displayed.length}</span> hóa đơn
            </span>
            <span className="text-xs font-bold text-slate-700">
              Tổng: {displayed.reduce((s, o) => s + (o.totalAmount || 0), 0).toLocaleString('vi-VN')}đ
            </span>
          </div>
        )}
      </div>
    </div>
  );
}
