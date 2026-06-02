import React, { useState, useEffect, useCallback } from 'react';
import {
  Plus, Pencil, Trash2, Save, X, Search, RefreshCw, Loader2,
  TrendingUp, Receipt, AlertTriangle, Store,
} from 'lucide-react';
import {
  ResponsiveContainer, PieChart, Pie, Cell, Legend, Tooltip,
  BarChart, Bar, XAxis, YAxis, CartesianGrid
} from 'recharts';
import AdminLayout, { AdminSection } from './AdminLayout';
import { productService, orderService, categoryService, customerService } from '../../api';
import api from '../../api/axiosConfig';
import type { Product, Order, Category, Customer, CustomerType } from '../../types';
import toast from 'react-hot-toast';
import AdminChat from './AdminChat';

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
// EXEC DASHBOARD — Dynamic State driven logic
// ══════════════════════════════════════════════════════════════

const COLORS = [
  '#1e1b4b', // Indigo 900 (Darkest - Doanh thu cao nhất)
  '#312e81', // Indigo 800
  '#3730a3', // Indigo 750
  '#4338ca', // Indigo 700
  '#4f46e5', // Indigo 600
  '#6366f1', // Indigo 500
  '#818cf8', // Indigo 400
  '#a5b4fc', // Indigo 300
  '#c7d2fe', // Indigo 200 (Lightest)
];

function ExecDashboard() {
  const [shopOwners, setShopOwners] = useState<any[]>([]);
  const [selectedOwnerId, setSelectedOwnerId] = useState<string | null>(null);
  const [loadingOwners, setLoadingOwners] = useState(true);

  const [kpi, setKpi] = useState({ revenue: 0, invoices: 0, stockAlert: 0 });
  const [branchRevenue, setBranchRevenue] = useState<any[]>([]);
  const [dailyRevenue, setDailyRevenue] = useState<any[]>([]);
  const [transactions, setTransactions] = useState<any[]>([]);
  const [loadingStats, setLoadingStats] = useState(false);

  useEffect(() => {
    const fetchOwners = async () => {
      setLoadingOwners(true);
      try {
        const res = await api.get('/branches');
        const list = Array.isArray(res.data) ? res.data : [];
        setShopOwners(list);
        if (list.length > 0) {
          setSelectedOwnerId(list[0].id);
        }
      } catch (err) {
        console.error('Failed to fetch shop owners list', err);
        toast.error('Không thể tải danh sách chuỗi chi nhánh');
      } finally {
        setLoadingOwners(false);
      }
    };
    fetchOwners();
  }, []);

  useEffect(() => {
    if (!selectedOwnerId) return;

    const loadStats = async () => {
      setLoadingStats(true);
      try {
        // 1. Fetch branch revenue analytics
        const branchRevRes = await api.get('/analytics/branches-revenue', {
          params: { shopOwnerId: selectedOwnerId }
        });
        const branchRev = Array.isArray(branchRevRes.data) ? branchRevRes.data : [];

        // 2. Fetch daily revenue analytics
        const dailyRevRes = await api.get('/analytics/weekly-revenue', {
          params: { shopOwnerId: selectedOwnerId }
        });
        const dailyRev = Array.isArray(dailyRevRes.data) ? dailyRevRes.data : [];

        // 3. Fetch orders list
        const orderRes = await api.get('/orders', {
          params: { branchId: selectedOwnerId }
        });
        const resData = orderRes.data;
        const allOrders = resData && (resData as any).content 
          ? (resData as any).content 
          : (Array.isArray(resData) ? resData : []);

        // 4. Fetch low stock alert count
        const productRes = await productService.getAll();
        const productList = Array.isArray(productRes.data) ? productRes.data : [];

        const owner = shopOwners.find(o => o.id === selectedOwnerId);
        const branchIds = owner ? [owner.id, ...(owner.branches || []).map((b: any) => b.id)] : [selectedOwnerId];
        const branchUsernames = owner ? [owner.username, ...(owner.branches || []).map((b: any) => b.username)] : [];

        const lowStock = productList.filter(
          p => p.stockQuantity <= 5 && (branchIds.includes(p.ownerId) || branchUsernames.includes(p.ownerId))
        ).length;

        const totalRevenue = branchRev.reduce((sum, item) => sum + Number(item.branch_revenue || 0), 0);

        // Pass 1: Identify micro-branches that need to be forced to 1% display baseline
        let microBranchesCount = 0;
        const mappedData = branchRev.map((item: any) => {
          const rev = Number(item.branch_revenue || 0);
          const rawPercent = totalRevenue > 0 ? (rev / totalRevenue) * 100 : 0;
          const isMicroBranch = rev > 0 && Math.round(rawPercent) === 0;
          
          if (isMicroBranch) {
            microBranchesCount++;
          }
          return { ...item, rev, rawPercent, isMicroBranch };
        });

        // Pass 2: Deduct forced micro-allocations from the massive branch to normalize the pie chart to 100%
        const computedBranchStats = mappedData.map((item: any) => {
          let finalPercent = Math.round(item.rawPercent);
          
          if (item.isMicroBranch) {
            finalPercent = 1; // Enforce visual 1% floor label
          } else if (finalPercent > 90 && microBranchesCount > 0) {
            // Deduct the micro-allocations from the giant node (e.g., 100% becomes 97%)
            finalPercent = finalPercent - microBranchesCount;
          }

          // Force the Recharts geometric engine to allocate a real visible 1.5% arc angle for small nodes.
          const calibratedValue = item.isMicroBranch ? totalRevenue * 0.015 : item.rev;

          return {
            name: item.branch_label || 'Chi nhánh',
            value: calibratedValue, // Tied to Recharts dataKey="value" for drawing arcs
            pct: finalPercent, // Used for exact text label printing
            realRevenue: item.rev
          };
        }).sort((a, b) => b.realRevenue - a.realRevenue);

        const computedWeeklyStats = dailyRev.map((item: any) => {
          const rev = Number(item.totalRevenue || 0);
          return {
            week: item.weekLabel || '',
            revenue: rev,
            visualValue: rev
          };
        });

        const maxRevenue = computedWeeklyStats.reduce((max, w) => Math.max(max, w.revenue), 0);
        if (maxRevenue > 0) {
          computedWeeklyStats.forEach(w => {
            if (w.revenue > 0 && w.revenue < maxRevenue * 0.02) {
              w.visualValue = maxRevenue * 0.02;
            }
          });
        }

        setBranchRevenue(computedBranchStats);
        setDailyRevenue(computedWeeklyStats);
        setTransactions(allOrders.slice(0, 10)); // Top 10
        setKpi({
          revenue: totalRevenue,
          invoices: allOrders.length,
          stockAlert: lowStock
        });
      } catch (err) {
        console.error('Failed to load stats for chain', err);
        toast.error('Lỗi khi tải dữ liệu thống kê chuỗi');
      } finally {
        setLoadingStats(false);
      }
    };

    loadStats();
  }, [selectedOwnerId, shopOwners]);

  if (loadingOwners) {
    return (
      <div className="flex flex-col items-center justify-center py-20 gap-2">
        <Loader2 className="w-8 h-8 animate-spin text-indigo-650" />
        <p className="text-sm text-slate-500 font-semibold">Đang tải danh sách chuỗi...</p>
      </div>
    );
  }

  const formatVND = (value: number) => {
    return value.toLocaleString('vi-VN') + 'đ';
  };

  return (
    <div className="space-y-7">
      {/* Visual Grid of Shop Owners */}
      <div>
        <h2 className="text-base font-bold text-slate-900 mb-4 flex items-center gap-2">
          <Store className="w-5 h-5 text-indigo-500" />
          Danh sách Chuỗi Chi nhánh lớn
        </h2>
        {shopOwners.length === 0 ? (
          <div className="p-6 bg-white border border-slate-200 rounded-2xl text-center text-sm text-slate-400">
            Chưa có Shop Owner nào đăng ký
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
            {shopOwners.map((owner) => {
              const isSelected = selectedOwnerId === owner.id;
              return (
                <button
                  key={owner.id}
                  onClick={() => setSelectedOwnerId(owner.id)}
                  className={`p-5 rounded-2xl border text-left transition-all duration-300 flex items-start gap-4 ${
                    isSelected
                      ? 'border-indigo-600 bg-indigo-50/40 shadow-md ring-2 ring-indigo-100'
                      : 'border-slate-200 bg-white hover:border-indigo-300 hover:shadow-sm'
                  }`}
                >
                  <div className={`p-3 rounded-xl ${isSelected ? 'bg-indigo-600 text-white' : 'bg-slate-50 text-slate-400'}`}>
                    <Store className="w-5 h-5" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wide">Chuỗi Cửa Hàng</p>
                    <h3 className="text-sm font-extrabold text-slate-800 truncate mt-0.5">{owner.username}</h3>
                    <p className="text-xs text-slate-400 truncate mt-0.5">{owner.email}</p>
                    <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-slate-100 border border-slate-200 text-[10px] text-slate-600 font-bold mt-2">
                      {owner.branches ? owner.branches.length : 0} chi nhánh phụ
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {loadingStats ? (
        <div className="flex flex-col items-center justify-center py-20 gap-2">
          <Loader2 className="w-8 h-8 animate-spin text-indigo-650" />
          <p className="text-sm text-slate-500 font-semibold">Đang tải số liệu chuỗi...</p>
        </div>
      ) : selectedOwnerId ? (
        <div className="space-y-6">
          {/* ── KPI Cards ─────────────────────────────────────────── */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
            {/* Card 1 — Revenue */}
            <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-6 flex flex-col gap-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                  Doanh Thu Chuỗi Cửa Hàng
                </span>
                <div className="w-9 h-9 rounded-xl bg-emerald-100 flex items-center justify-center">
                  <TrendingUp className="w-4 h-4 text-emerald-600" />
                </div>
              </div>
              <div>
                <div className="text-3xl font-extrabold text-slate-900 tracking-tight">
                  {formatVND(kpi.revenue)}
                </div>
                <div className="text-xs text-slate-500 mt-1 font-medium">Doanh số thực tế đã thanh toán</div>
              </div>
            </div>

            {/* Card 2 — Invoices */}
            <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-6 flex flex-col gap-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                  Tổng Số Hóa Đơn Chuỗi
                </span>
                <div className="w-9 h-9 rounded-xl bg-indigo-100 flex items-center justify-center">
                  <Receipt className="w-4 h-4 text-indigo-600" />
                </div>
              </div>
              <div>
                <div className="text-3xl font-extrabold text-slate-900 tracking-tight">
                  {kpi.invoices} đơn
                </div>
                <div className="text-xs text-slate-500 mt-1 font-medium">Đơn hàng phát sinh toàn chuỗi</div>
              </div>
            </div>

            {/* Card 3 — Stock Alerts */}
            <div className="bg-white rounded-2xl border border-rose-100 shadow-sm p-6 flex flex-col gap-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-rose-500 uppercase tracking-wider">
                  Cảnh Báo Hết Hàng
                </span>
                <div className="w-9 h-9 rounded-xl bg-rose-100 flex items-center justify-center">
                  <AlertTriangle className="w-4 h-4 text-rose-500" />
                </div>
              </div>
              <div>
                <div className="text-3xl font-extrabold text-rose-500 tracking-tight">
                  {kpi.stockAlert}
                </div>
                <div className="text-xs text-rose-400 mt-1 font-medium">Sản phẩm có tồn kho dưới 5</div>
              </div>
            </div>
          </div>

          {/* ── Charts Grid ───────────────────────────────────────── */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Pie Chart — Branch Breakdown */}
            <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-6 flex flex-col">
              <div className="flex items-center gap-2 mb-6">
                <Store className="w-5 h-5 text-indigo-500" />
                <h3 className="font-bold text-slate-900">Tỷ trọng doanh số theo Chi nhánh</h3>
              </div>
              <div className="flex-1 min-h-[300px] flex items-center justify-center">
                {!Array.isArray(branchRevenue) || branchRevenue.length === 0 ? (
                  <p className="text-slate-400 text-sm">Chưa có dữ liệu chi nhánh</p>
                ) : (
                  <ResponsiveContainer width="100%" height={300}>
                    <PieChart>
                      <Pie
                        data={branchRevenue}
                        cx="50%"
                        cy="50%"
                        labelLine={false}
                        label={({ name, pct }: any) => {
                          if (!pct || pct <= 0) return '';
                          return `${name}: ${pct}%`;
                        }}
                        outerRadius={90}
                        fill="#8884d8"
                        dataKey="value"
                      >
                        {branchRevenue.map((_, index) => (
                          <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip
                        formatter={(value: any, _name: any, props: any) => [
                          `${Number(props.payload?.realRevenue ?? value).toLocaleString('vi-VN')} đ`,
                          'Doanh thu'
                        ]}
                        contentStyle={{ borderRadius: '12px', border: '1px solid #e2e8f0', fontSize: 12 }}
                      />
                      <Legend layout="horizontal" verticalAlign="bottom" align="center" />
                    </PieChart>
                  </ResponsiveContainer>
                )}
              </div>
            </div>

            {/* Bar Chart — Daily Aggregate Revenue */}
            <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-6 flex flex-col">
              <div className="flex items-center gap-2 mb-6">
                <TrendingUp className="w-5 h-5 text-indigo-500" />
                <h3 className="font-bold text-slate-900">Tổng doanh thu chuỗi theo ngày</h3>
              </div>
              <div className="flex-1 min-h-[300px] flex items-center justify-center">
                {!Array.isArray(dailyRevenue) || dailyRevenue.length === 0 || dailyRevenue.every(w => w.revenue === 0) ? (
                  <p className="text-slate-400 text-sm">Chưa có doanh số bán hàng</p>
                ) : (
                  <ResponsiveContainer width="100%" height={300}>
                    <BarChart
                      data={dailyRevenue}
                      margin={{ top: 10, right: 10, left: 10, bottom: 0 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                      <XAxis dataKey="week" stroke="#94a3b8" fontSize={11} tickLine={false} />
                      <YAxis
                        stroke="#94a3b8"
                        fontSize={11}
                        tickLine={false}
                        tickFormatter={(val) => `${(val / 1000000).toFixed(0)}M`}
                      />
                      <Tooltip
                        formatter={(value: any, _name: any, entry: any) => [
                          formatVND(entry.payload?.revenue ?? value),
                          'Doanh thu'
                        ]}
                      />
                      <Bar dataKey="visualValue" name="Doanh thu" fill="#4f46e5" radius={[6, 6, 0, 0]}>
                        {dailyRevenue.map((_, index) => (
                          <Cell key={`cell-${index}`} fill="#4f46e5" fillOpacity={0.85 + (index / 50)} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                )}
              </div>
            </div>
          </div>

          {/* ── Recent Transactions ────────────────────────────── */}
          <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-bold text-slate-900 flex items-center gap-2">
                <Receipt className="w-5 h-5 text-indigo-500" />
                Giao dịch gần đây của chuỗi
              </h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-slate-50 border-b border-slate-200">
                  <tr>
                    {['Mã HĐ', 'Tổng tiền', 'Người bán', 'Thanh toán', 'Trạng thái', 'Ngày tạo'].map(h => (
                      <th key={h} className="px-4 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wider">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {transactions.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="text-center py-6 text-slate-400 text-xs font-semibold">Chưa phát sinh giao dịch nào</td>
                    </tr>
                  ) : (
                    transactions.map((tx: any) => (
                      <tr key={tx.id} className="hover:bg-slate-50 transition-colors">
                        <td className="px-4 py-3 font-mono text-xs font-bold text-slate-700">#{tx.id?.slice(0, 8)}</td>
                        <td className="px-4 py-3 font-semibold text-slate-900">{formatVND(tx.totalAmount || 0)}</td>
                        <td className="px-4 py-3 text-slate-600 font-medium">{tx.sellerName || tx.sellerId || '—'}</td>
                        <td className="px-4 py-3">
                          <span className={`text-xs px-2.5 py-0.5 rounded-full font-bold ${tx.paymentStatus === 'SUCCESS' ? 'bg-green-100 text-green-700' : 'bg-amber-100 text-amber-700'}`}>
                            {tx.paymentMethod}
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          <span className={`text-[10px] px-2 py-0.5 rounded-full font-extrabold ${tx.status === 'PAID' ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-100 text-slate-600'}`}>
                            {tx.status}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-400 font-semibold">{tx.createdAt ? new Date(tx.createdAt).toLocaleDateString('vi-VN') : '—'}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      ) : (
        <div className="p-12 text-center bg-white border border-slate-200 rounded-2xl text-slate-400 text-sm">
          Vui lòng chọn một chuỗi cửa hàng để bắt đầu phân tích dữ liệu
        </div>
      )}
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
  const [branches, setBranches] = useState<any[]>([]);

  useEffect(() => {
    const loadBranches = async () => {
      try {
        const res = await api.get('/branches');
        const list = res.data || [];
        const flatList: any[] = [];
        list.forEach((parent: any) => {
          flatList.push(parent);
          if (Array.isArray(parent.branches)) {
            parent.branches.forEach((child: any) => flatList.push(child));
          }
        });
        setBranches(flatList);
      } catch (err) {
        console.warn('Failed to load branches for mapping', err);
      }
    };
    loadBranches();
  }, []);

  const getBranchName = (ownerId?: string) => {
    if (!ownerId) return '—';
    const found = branches.find(b => b.id === ownerId || b.username === ownerId || b.email === ownerId);
    return found ? found.username : ownerId;
  };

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
                {['ID', 'Tên hàng hóa', 'Chi nhánh sở hữu', 'Giá bán', 'Tồn kho', 'Trạng thái', 'Thao tác'].map(h => (
                  <th key={h} className="text-left px-4 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wider whitespace-nowrap">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr><td colSpan={7} className="text-center py-12"><Loader2 className="w-6 h-6 animate-spin mx-auto text-slate-400" /></td></tr>
              ) : filtered.length === 0 ? (
                <tr><td colSpan={7} className="text-center py-12 text-slate-400 text-sm">Không tìm thấy hàng hóa</td></tr>
              ) : filtered.map(p => (
                <tr key={p.id} className="hover:bg-slate-50 transition-colors">
                  <td className="px-4 py-3 font-mono text-xs text-slate-400">{p.id.slice(0, 8)}</td>
                  <td className="px-4 py-3">
                    {editId === p.id
                      ? <input value={editRow.name || ''} onChange={e => setEditRow({ ...editRow, name: e.target.value })} className="w-full px-2 py-1 border border-slate-300 rounded text-sm" />
                      : <span className="font-medium text-slate-900">{p.name}</span>}
                  </td>
                  <td className="px-4 py-3 text-xs font-semibold text-indigo-600">{getBranchName(p.ownerId)}</td>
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
  const [searchDate, setSearchDate] = useState('');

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

  const filtered = data.filter(o => {
    const matchesSearch = o.id?.toLowerCase().includes(search.toLowerCase());
    let matchesDate = true;
    if (searchDate) {
      const orderDate = o.createdAt ? o.createdAt.split('T')[0] : '';
      matchesDate = orderDate === searchDate;
    }
    return matchesSearch && matchesDate;
  });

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
      <div className="flex items-center flex-wrap gap-3">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Tìm theo mã hóa đơn..." className="w-full pl-9 pr-4 py-2 text-sm border border-slate-200 rounded-lg outline-none focus:ring-2 focus:ring-indigo-500" />
        </div>
        
        {/* Lọc theo ngày mua */}
        <div className="relative flex items-center gap-1.5 border border-slate-200 rounded-lg px-2.5 py-1.5 bg-white focus-within:ring-2 focus-within:ring-indigo-500">
          <span className="text-xs font-semibold text-slate-500">Ngày mua:</span>
          <input
            type="date"
            value={searchDate}
            onChange={e => setSearchDate(e.target.value)}
            className="text-xs outline-none bg-transparent cursor-pointer text-slate-700 font-medium"
          />
          {searchDate && (
            <button
              onClick={() => setSearchDate('')}
              className="text-slate-405 hover:text-slate-600 text-xs font-bold pl-1"
              title="Xóa lọc ngày"
            >
              ✕
            </button>
          )}
        </div>

        <button onClick={load} title="Tải lại" className="p-2 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-500 transition"><RefreshCw className="w-4 h-4" /></button>
        <span className="text-xs text-slate-400 font-semibold">{filtered.length} hóa đơn</span>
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
  const [showModal, setShowModal] = useState<'ADD' | 'EDIT' | null>(null);
  const [selectedBranch, setSelectedBranch] = useState<any | null>(null);
  
  const [allBranches, setAllBranches] = useState<any[]>([]);
  const [form, setForm] = useState({
    username: '',
    email: '',
    password: '',
    role: 'ROLE_BRANCH',
    parentId: '',
    fullName: '',
    phone: '',
    address: ''
  });

  const load = useCallback(async (searchQuery = '') => {
    setLoading(true);
    try {
      const res = await api.get('/admin/branches', {
        params: searchQuery ? { search: searchQuery } : {}
      });
      setData(res.data || []);
      if (!searchQuery) {
        setAllBranches(res.data || []);
      }
    }
    catch (err: any) {
      console.warn('[AdminDashboard] Failed to fetch branches:', err);
      toast.error('Lỗi khi tải danh sách chi nhánh');
    }
    finally { setLoading(false); }
  }, []);

  useEffect(() => {
    const delayDebounceFn = setTimeout(() => {
      load(search);
    }, 300);
    return () => clearTimeout(delayDebounceFn);
  }, [search, load]);

  const { deletingId, handleDelete } = useConfirmDelete(async (id) => {
    await api.delete(`/admin/branches/${id}`);
    toast.success('Đã xóa chi nhánh/người dùng khỏi hệ thống');
    load(search);
  });

  const handleOpenAdd = () => {
    setForm({
      username: '',
      email: '',
      password: '',
      role: 'ROLE_BRANCH',
      parentId: '',
      fullName: '',
      phone: '',
      address: ''
    });
    setShowModal('ADD');
  };

  const handleOpenEdit = (branch: any) => {
    setSelectedBranch(branch);
    setForm({
      username: branch.username || '',
      email: branch.email || '',
      password: '',
      role: branch.role || 'ROLE_BRANCH',
      parentId: branch.parentId || '',
      fullName: branch.fullName || '',
      phone: branch.phone || '',
      address: branch.address || ''
    });
    setShowModal('EDIT');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.username.trim() || !form.email.trim()) {
      toast.error('Vui lòng nhập Username và Email!');
      return;
    }
    if (showModal === 'ADD' && !form.password) {
      toast.error('Vui lòng nhập mật khẩu cho chi nhánh mới!');
      return;
    }

    try {
      if (showModal === 'ADD') {
        await api.post('/admin/branches', form);
        toast.success('Thêm chi nhánh thành công');
      } else if (showModal === 'EDIT' && selectedBranch) {
        await api.put(`/admin/branches/${selectedBranch.id}`, form);
        toast.success('Cập nhật chi nhánh thành công');
      }
      setShowModal(null);
      load(search);
    } catch (err: any) {
      const msg = err.response?.data?.message || 'Thao tác thất bại';
      toast.error(msg);
    }
  };

  const groupHierarchically = (list: any[]) => {
    const parents = list.filter(u => u.role === 'ROLE_SHOP_OWNER');
    const children = list.filter(u => u.role !== 'ROLE_SHOP_OWNER');
    const grouped: any[] = [];
    const addedIds = new Set<string>();

    parents.forEach(p => {
      grouped.push(p);
      addedIds.add(p.id);
      
      const parentChildren = children.filter(c => c.parentId === p.id);
      parentChildren.forEach(c => {
        grouped.push({ ...c, isChildRow: true });
        addedIds.add(c.id);
      });
    });

    children.forEach(c => {
      if (!addedIds.has(c.id)) {
        grouped.push(c);
        addedIds.add(c.id);
      }
    });

    return grouped;
  };

  const filtered = groupHierarchically(data);
  const parentBranches = allBranches.filter(u => u.role === 'ROLE_SHOP_OWNER');

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div className="flex items-center gap-3 flex-1 max-w-sm">
          <div className="relative w-full">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Tìm theo tên, email, họ tên..." className="w-full pl-9 pr-4 py-2 text-sm border border-slate-200 rounded-lg outline-none focus:ring-2 focus:ring-indigo-500" />
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={() => load(search)} title="Tải lại" className="p-2 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-500 transition"><RefreshCw className="w-4 h-4" /></button>
          <button onClick={handleOpenAdd} className="flex items-center gap-2 px-4 py-2 bg-indigo-600 text-white rounded-lg text-sm font-semibold shadow-soft transition">
            <Plus className="w-4 h-4" /> Thêm chi nhánh
          </button>
        </div>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-soft">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 border-b border-slate-200">
              <tr>
                {['Tên đăng nhập', 'Email', 'Họ tên', 'Số điện thoại', 'Vai trò', 'Chi nhánh mẹ', 'Thao tác'].map(h => (
                  <th key={h} className="text-left px-4 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wider">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr><td colSpan={7} className="text-center py-12"><Loader2 className="w-6 h-6 animate-spin mx-auto text-indigo-650" /></td></tr>
              ) : filtered.length === 0 ? (
                <tr><td colSpan={7} className="text-center py-12 text-slate-400 text-sm font-semibold">Không tìm thấy chi nhánh/người dùng nào</td></tr>
              ) : filtered.map((u: any) => (
                <tr key={u.id} className={`transition-colors ${u.isChildRow ? 'bg-slate-50/40 hover:bg-slate-50' : 'hover:bg-slate-50'}`}>
                  <td className="px-4 py-3 font-medium text-slate-900">
                    <div className="flex items-center gap-1.5">
                      {u.isChildRow && (
                        <span className="text-slate-400 font-mono select-none mr-1 flex-shrink-0">
                          └──
                        </span>
                      )}
                      <span className={u.isChildRow ? "text-slate-700 text-xs font-semibold" : ""}>
                        {u.username}
                      </span>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-slate-600 font-medium">{u.email}</td>
                  <td className="px-4 py-3 text-slate-700">{u.fullName || '—'}</td>
                  <td className="px-4 py-3 text-slate-600 font-mono text-xs">{u.phone || '—'}</td>
                  <td className="px-4 py-3">
                    <span className={`text-[10px] px-2 py-0.5 rounded-full font-extrabold whitespace-nowrap ${
                      u.role === 'ROLE_SHOP_OWNER' 
                        ? 'bg-purple-100 text-purple-700' 
                        : u.role === 'ROLE_BRANCH' 
                        ? 'bg-blue-100 text-blue-700' 
                        : 'bg-slate-100 text-slate-650'
                    }`}>
                      {u.role === 'ROLE_SHOP_OWNER' ? 'Shop Owner' : u.role === 'ROLE_BRANCH' ? 'Branch' : 'Staff'}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-slate-500 font-semibold">{u.parentName || '—'}</td>
                  <td className="px-4 py-3">
                    <div className="flex gap-2">
                      <button onClick={() => handleOpenEdit(u)} title="Sửa thông tin" className="p-1.5 bg-indigo-50 hover:bg-indigo-100 text-indigo-600 rounded-lg transition">
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button onClick={() => handleDelete(u.id)} disabled={deletingId === u.id} title="Xóa tài khoản" className="p-1.5 bg-red-50 hover:bg-red-100 text-red-600 rounded-lg disabled:opacity-30 transition">
                        {deletingId === u.id ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Trash2 className="w-3.5 h-3.5" />}
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {showModal && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-150 shadow-2xl w-full max-w-lg overflow-hidden animate-in fade-in zoom-in duration-200">
            <div className="px-6 py-4 bg-slate-50 border-b border-slate-150 flex items-center justify-between">
              <h3 className="font-extrabold text-slate-900 text-base">
                {showModal === 'ADD' ? 'Thêm Chi nhánh/Người dùng mới' : 'Cập nhật thông tin Chi nhánh'}
              </h3>
              <button onClick={() => setShowModal(null)} className="p-1.5 text-slate-400 hover:text-slate-650 hover:bg-slate-100 rounded-lg transition">
                <X className="w-4 h-4" />
              </button>
            </div>
            
            <form onSubmit={handleSubmit} className="p-6 space-y-4 max-h-[calc(100vh-12rem)] overflow-y-auto">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">Tên đăng nhập *</label>
                  <input required value={form.username} onChange={e => setForm({ ...form, username: e.target.value })} className="w-full px-3 py-2 text-xs border border-slate-250 rounded-xl outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500" placeholder="vd: hanoi_store" />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">Email liên hệ *</label>
                  <input required type="email" value={form.email} onChange={e => setForm({ ...form, email: e.target.value })} className="w-full px-3 py-2 text-xs border border-slate-250 rounded-xl outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500" placeholder="email@viethung.com" />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">
                  Mật khẩu {showModal === 'EDIT' && '(Để trống nếu không muốn đổi)'}
                </label>
                <input required={showModal === 'ADD'} type="password" value={form.password} onChange={e => setForm({ ...form, password: e.target.value })} className="w-full px-3 py-2 text-xs border border-slate-250 rounded-xl outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500" placeholder="••••••••" />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">Vai trò hệ thống</label>
                  <select value={form.role} onChange={e => setForm({ ...form, role: e.target.value })} className="w-full px-3 py-2 text-xs border border-slate-250 bg-white rounded-xl outline-none focus:border-indigo-500">
                    <option value="ROLE_SHOP_OWNER">Shop Owner (Chuỗi lớn)</option>
                    <option value="ROLE_BRANCH">Branch (Chi nhánh phụ)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">Thuộc chuỗi chi nhánh lớn</label>
                  <select value={form.parentId} onChange={e => setForm({ ...form, parentId: e.target.value })} className="w-full px-3 py-2 text-xs border border-slate-250 bg-white rounded-xl outline-none focus:border-indigo-500">
                    <option value="">— Không thuộc chuỗi nào (Cấp lớn nhất) —</option>
                    {parentBranches.map((p: any) => (
                      <option key={p.id} value={p.id}>{p.username} ({p.email})</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="border-t border-slate-100 my-4" />

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">Họ và tên đại diện</label>
                  <input value={form.fullName} onChange={e => setForm({ ...form, fullName: e.target.value })} className="w-full px-3 py-2 text-xs border border-slate-250 rounded-xl outline-none focus:border-indigo-500" placeholder="Nguyễn Văn A" />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">Số điện thoại</label>
                  <input value={form.phone} onChange={e => setForm({ ...form, phone: e.target.value })} className="w-full px-3 py-2 text-xs border border-slate-250 rounded-xl outline-none focus:border-indigo-500" placeholder="0987654321" />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">Địa chỉ chi nhánh</label>
                <input value={form.address} onChange={e => setForm({ ...form, address: e.target.value })} className="w-full px-3 py-2 text-xs border border-slate-250 rounded-xl outline-none focus:border-indigo-500" placeholder="Số 10, Trần Phú, Hà Nội" />
              </div>

              <div className="flex justify-end gap-2 pt-4 border-t border-slate-100">
                <button type="button" onClick={() => setShowModal(null)} className="px-4 py-2 border border-slate-250 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-50 transition">
                  Hủy bỏ
                </button>
                <button type="submit" className="flex items-center gap-1.5 px-4 py-2 bg-indigo-650 hover:bg-indigo-700 text-white rounded-xl text-xs font-semibold shadow-soft transition">
                  <Save className="w-3.5 h-3.5" /> Lưu lại
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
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
  const [newCat, setNewCat] = useState({ name: '', slug: '', parentId: '' });
  const [adding, setAdding] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editForm, setEditForm] = useState({ name: '', slug: '', parentId: '' });
  const [saving, setSaving] = useState(false);

  // Flatten cây danh mục để lấy danh sách phẳng cho dropdown
  const flattenTree = (categories: Category[], depth = 0): { cat: Category; depth: number }[] => {
    const result: { cat: Category; depth: number }[] = [];
    for (const cat of categories) {
      result.push({ cat, depth });
      if (cat.children && cat.children.length > 0) {
        result.push(...flattenTree(cat.children, depth + 1));
      }
    }
    return result;
  };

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
      await categoryService.create({
        name: newCat.name.trim(),
        slug: newCat.slug.trim(),
        parentId: newCat.parentId || undefined,
      });
      toast.success('Đã thêm nhóm sản phẩm');
      setNewCat({ name: '', slug: '', parentId: '' });
      setShowAdd(false);
      load();
    } catch { toast.error('Thêm thất bại'); } finally { setAdding(false); }
  };

  const startEdit = (cat: Category) => {
    setEditingId(cat.id);
    setEditForm({ name: cat.name, slug: cat.slug || '', parentId: cat.parentId || '' });
  };

  const handleSaveEdit = async () => {
    if (!editingId) return;
    setSaving(true);
    try {
      await categoryService.update(editingId, {
        name: editForm.name.trim(),
        slug: editForm.slug.trim(),
        parentId: editForm.parentId || undefined,
      });
      toast.success('Đã cập nhật nhóm sản phẩm');
      setEditingId(null);
      load();
    } catch { toast.error('Cập nhật thất bại'); } finally { setSaving(false); }
  };

  const { deletingId, handleDelete } = useConfirmDelete(async (id) => {
    await categoryService.remove(id); toast.success('Đã xóa nhóm sản phẩm'); load();
  });

  // Render đệ quy cây danh mục có thụt lề
  const renderTreeRows = (categories: Category[], depth = 0): React.ReactNode => {
    return categories.map(c => (
      <React.Fragment key={c.id}>
        <tr key={c.id} className={`hover:bg-slate-50 transition ${depth > 0 ? 'bg-slate-50/40' : ''}`}>
          {/* Tên với thụt lề theo cấp */}
          <td className="px-4 py-3">
            <div className="flex items-center gap-1.5" style={{ paddingLeft: `${depth * 20}px` }}>
              {depth > 0 && <span className="text-slate-300 text-xs select-none">└─</span>}
              {editingId === c.id ? (
                <input
                  value={editForm.name}
                  onChange={e => setEditForm({ ...editForm, name: e.target.value })}
                  className="px-2 py-1 text-sm border border-indigo-300 rounded-lg w-44 focus:ring-1 focus:ring-indigo-400 outline-none"
                />
              ) : (
                <span className={`font-medium text-slate-900 ${depth > 0 ? 'text-sm' : ''}`}>{c.name}</span>
              )}
            </div>
          </td>

          {/* Slug */}
          <td className="px-4 py-3 text-slate-500 font-mono text-xs">
            {editingId === c.id ? (
              <input
                value={editForm.slug}
                onChange={e => setEditForm({ ...editForm, slug: e.target.value })}
                className="px-2 py-1 text-xs border border-indigo-300 rounded-lg w-32 font-mono focus:ring-1 focus:ring-indigo-400 outline-none"
              />
            ) : c.slug}
          </td>

          {/* Nhóm cha */}
          <td className="px-4 py-3 text-xs text-slate-400">
            {editingId === c.id ? (
              <select
                value={editForm.parentId}
                onChange={e => setEditForm({ ...editForm, parentId: e.target.value })}
                className="px-2 py-1 text-xs border border-indigo-300 rounded-lg w-36 focus:ring-1 focus:ring-indigo-400 outline-none"
              >
                <option value="">— Nhóm gốc —</option>
                {flattenTree(data).filter(({ cat }) => cat.id !== c.id).map(({ cat, depth: d }) => (
                  <option key={cat.id} value={cat.id}>
                    {'　'.repeat(d)}{cat.name}
                  </option>
                ))}
              </select>
            ) : (
              c.parentId ? (
                <span className="px-1.5 py-0.5 bg-slate-100 rounded text-slate-600 font-mono">
                  {flattenTree(data).find(({ cat }) => cat.id === c.parentId)?.cat.name || c.parentId.slice(0, 8)}
                </span>
              ) : <span className="text-slate-300 text-xs">—</span>
            )}
          </td>

          {/* Số danh mục con */}
          <td className="px-4 py-3 text-xs text-center text-slate-500">
            {c.children?.length ? (
              <span className="px-1.5 py-0.5 bg-indigo-50 text-indigo-600 rounded-full font-semibold">
                {c.children.length}
              </span>
            ) : '—'}
          </td>

          {/* Thao tác */}
          <td className="px-4 py-3">
            <div className="flex items-center gap-1.5">
              {editingId === c.id ? (
                <>
                  <button
                    onClick={handleSaveEdit}
                    disabled={saving}
                    className="flex items-center gap-1 px-2.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-semibold transition disabled:opacity-60"
                  >
                    {saving ? <Loader2 className="w-3 h-3 animate-spin" /> : <Save className="w-3 h-3" />} Lưu
                  </button>
                  <button
                    onClick={() => setEditingId(null)}
                    className="p-1.5 bg-slate-100 text-slate-600 rounded-lg hover:bg-slate-200 transition"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </>
              ) : (
                <>
                  <button
                    onClick={() => startEdit(c)}
                    className="p-1.5 bg-indigo-50 text-indigo-600 rounded-lg hover:bg-indigo-100 transition"
                    title="Sửa nhóm"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => handleDelete(c.id)}
                    disabled={deletingId === c.id}
                    className="p-1.5 bg-red-50 text-red-600 rounded-lg hover:bg-red-100 disabled:opacity-50 transition"
                    title="Xóa nhóm"
                  >
                    {deletingId === c.id ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Trash2 className="w-3.5 h-3.5" />}
                  </button>
                </>
              )}
            </div>
          </td>
        </tr>
        {/* Đệ quy render danh mục con */}
        {c.children && c.children.length > 0 && renderTreeRows(c.children, depth + 1)}
      </React.Fragment>
    ));
  };

  const flatList = flattenTree(data);

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3">
        <button onClick={load} title="Tải lại" className="p-2 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-500 transition">
          <RefreshCw className="w-4 h-4" />
        </button>
        <button
          onClick={() => setShowAdd(v => !v)}
          className="flex items-center gap-2 px-4 py-2 bg-indigo-600 text-white rounded-lg text-sm font-medium hover:bg-indigo-700 transition"
        >
          <Plus className="w-4 h-4" /> Thêm nhóm sản phẩm
        </button>
        <span className="ml-auto text-xs text-slate-400">
          {flatList.length} nhóm ({data.length} nhóm gốc)
        </span>
      </div>

      {/* ── Form thêm mới ─────────────────────────────────────── */}
      {showAdd && (
        <div className="bg-indigo-50 border border-indigo-100 rounded-xl p-4 space-y-3">
          <h4 className="text-sm font-semibold text-indigo-900">Thêm nhóm sản phẩm mới</h4>
          <div className="flex flex-wrap gap-3 items-end">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Tên nhóm <span className="text-red-500">*</span></label>
              <input
                value={newCat.name}
                onChange={e => setNewCat({ ...newCat, name: e.target.value })}
                className="px-3 py-2 text-sm border border-slate-200 rounded-lg focus:ring-2 focus:ring-indigo-300 outline-none w-44"
                placeholder="Ví dụ: Điện tử"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Slug <span className="text-red-500">*</span></label>
              <input
                value={newCat.slug}
                onChange={e => setNewCat({ ...newCat, slug: e.target.value })}
                className="px-3 py-2 text-sm border border-slate-200 rounded-lg font-mono focus:ring-2 focus:ring-indigo-300 outline-none w-36"
                placeholder="dien-tu"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Nhóm cha (tùy chọn)</label>
              <select
                value={newCat.parentId}
                onChange={e => setNewCat({ ...newCat, parentId: e.target.value })}
                className="px-3 py-2 text-sm border border-slate-200 rounded-lg focus:ring-2 focus:ring-indigo-300 outline-none w-52 bg-white"
              >
                <option value="">— Để trống nếu là nhóm tối cao —</option>
                {flatList.map(({ cat, depth: d }) => (
                  <option key={cat.id} value={cat.id}>
                    {'　'.repeat(d)}{cat.name}
                  </option>
                ))}
              </select>
            </div>
            <button
              onClick={handleAdd}
              disabled={adding}
              className="flex items-center gap-1.5 px-4 py-2 bg-indigo-600 text-white rounded-lg text-sm font-medium hover:bg-indigo-700 disabled:opacity-60 transition"
            >
              {adding ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />} Lưu
            </button>
            <button onClick={() => setShowAdd(false)} className="px-4 py-2 border border-slate-200 rounded-lg text-sm text-slate-600 hover:bg-slate-50 transition">Hủy</button>
          </div>
        </div>
      )}

      {/* ── Bảng danh mục dạng cây ─────────────────────────────── */}
      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 border-b border-slate-200">
            <tr>
              {['Tên nhóm sản phẩm', 'Slug', 'Nhóm cha', 'Danh mục con', 'Thao tác'].map(h => (
                <th key={h} className="text-left px-4 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wider">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {loading ? (
              <tr><td colSpan={5} className="text-center py-12"><Loader2 className="w-6 h-6 animate-spin mx-auto text-slate-400" /></td></tr>
            ) : data.length === 0 ? (
              <tr><td colSpan={5} className="text-center py-12 text-slate-400 text-sm">Chưa có nhóm sản phẩm nào. Hãy thêm nhóm mới!</td></tr>
            ) : renderTreeRows(data)}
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
  const [branches, setBranches] = useState<any[]>([]);

  useEffect(() => {
    const loadBranches = async () => {
      try {
        const res = await api.get('/branches');
        const list = res.data || [];
        const flatList: any[] = [];
        list.forEach((parent: any) => {
          flatList.push(parent);
          if (Array.isArray(parent.branches)) {
            parent.branches.forEach((child: any) => flatList.push(child));
          }
        });
        setBranches(flatList);
      } catch (err) {
        console.warn('Failed to load branches for mapping in CustomersAdmin', err);
      }
    };
    loadBranches();
  }, []);

  const getBranchName = (branchId?: string) => {
    if (!branchId) return '—';
    const found = branches.find(b => b.id === branchId || b.username === branchId || b.email === branchId);
    return found ? found.username : branchId;
  };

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
                  'Chi nhánh sở hữu',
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
                <tr><td colSpan={7} className="text-center py-12"><Loader2 className="w-6 h-6 animate-spin mx-auto text-slate-400" /></td></tr>
              ) : filtered.length === 0 ? (
                <tr><td colSpan={7} className="text-center py-12 text-slate-400 text-sm">Chưa có dữ liệu khách hàng</td></tr>
              ) : filtered.map(c => (
                <tr key={c.id} className="hover:bg-slate-50 transition-colors">
                  {/* Tên khách hàng */}
                  <td className="px-4 py-3">
                    <span className="font-semibold text-slate-900">{c.fullName}</span>
                  </td>
                  {/* Số điện thoại */}
                  <td className="px-4 py-3 font-mono text-sm text-slate-600">{c.phone}</td>
                  {/* Chi nhánh sở hữu */}
                  <td className="px-4 py-3 text-xs font-semibold text-indigo-600">{getBranchName(c.branchId)}</td>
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
  chat:       <AdminChat />,
};

export default function AdminDashboard() {
  const [activeSection, setActiveSection] = useState<AdminSection>('dashboard');
  return (
    <AdminLayout activeSection={activeSection} onSectionChange={setActiveSection}>
      {SECTION_MAP[activeSection]}
    </AdminLayout>
  );
}
