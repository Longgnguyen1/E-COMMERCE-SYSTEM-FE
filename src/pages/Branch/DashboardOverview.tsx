import { useState, useEffect, useCallback } from 'react';
import {
  ResponsiveContainer, PieChart, Pie, Cell, Legend, Tooltip,
  BarChart, Bar, XAxis, YAxis, CartesianGrid
} from 'recharts';
import {
  TrendingUp, Receipt, AlertTriangle, ArrowUpRight, Store,
  Clock, Loader2, RefreshCw
} from 'lucide-react';
import { orderService, productService, api } from '../../api';
import { useAuthStore } from '../../store/authStore';
import type { Order, Product } from '../../types';
import toast from 'react-hot-toast';

// ─── Colors for Pie Chart ───────────────────────────────────────
const COLORS = ['#4f46e5', '#10b981', '#f59e0b', '#ec4899', '#8b5cf6', '#06b6d4'];

interface BranchStat {
  name: string;
  value: number;
  pct: number;
}

interface WeeklyStat {
  week: string;
  revenue: number;
}

export default function DashboardOverview() {
  const { user } = useAuthStore();
  const [loading, setLoading] = useState(true);

  // Calculated Stats (Initial State is strictly 0)
  const [kpi, setKpi] = useState({
    revenue: 0,
    invoices: 0,
    stockAlert: 0,
  });
  const [branchData, setBranchData] = useState<BranchStat[]>([]);
  const [weeklyData, setWeeklyData] = useState<WeeklyStat[]>([]);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      // 1. Fetch sub-branches
      let branchList: any[] = [];
      try {
        const branchRes = await api.get('/branches');
        branchList = Array.isArray(branchRes.data) ? branchRes.data : [];
      } catch (err) {
        console.warn('Could not fetch branches, falling back to empty list', err);
      }

      // 2. Fetch products for stock alert count
      let productList: Product[] = [];
      try {
        const productRes = await productService.getAll();
        productList = Array.isArray(productRes.data) ? productRes.data : [];
      } catch (err) {
        console.warn('Could not fetch products, falling back to empty list', err);
      }

      // 3. Fetch all orders using getOrders instead of getAll to fix [API 405]
      const userStr = localStorage.getItem('user');
      let localBranchId = '';
      if (userStr) {
        try {
          const parsedUser = JSON.parse(userStr);
          localBranchId = parsedUser.branchId || parsedUser.username || '';
        } catch (e) {
          console.error(e);
        }
      }

      let queryBranchId: string | undefined = undefined;
      if (user?.role === 'BRANCH' || user?.role === 'STAFF') {
        queryBranchId = localBranchId || user.username;
      }
      const orderRes = await orderService.getOrders(queryBranchId);
      const resData = orderRes.data;
      const allOrders: Order[] = resData && (resData as any).content 
        ? (resData as any).content 
        : (Array.isArray(resData) ? resData : []);

      // ─── AGGREGATE DATA ──────────────────────────────────────────────
      // Filter sales orders (where seller is current user or one of their branches)
      const salesOrders = allOrders.filter(
        o => o.sellerId === user?.id || branchList.some(b => b.id === o.sellerId)
      );

      // KPI: Total Revenue
      const totalRevenue = salesOrders
        .filter(o => o.status !== 'CANCELLED')
        .reduce((sum, o) => sum + (o.totalAmount || 0), 0);

      // KPI: Total Invoices
      const totalInvoices = salesOrders.length;

      // KPI: Stock Alert (stock quantity <= 5)
      const lowStockCount = productList.filter(
        p => p.stockQuantity <= 5 && (p.ownerId === user?.id || branchList.some(b => b.username === p.ownerId))
      ).length;

      setKpi({
        revenue: totalRevenue,
        invoices: totalInvoices,
        stockAlert: lowStockCount,
      });

      // ─── PIE CHART: Revenue per branch ──────────────────────────────
      const branchRevenueMap: Record<string, number> = {};

      // Initialize with 0 for all known branches + parent
      branchRevenueMap[user?.username || 'Chủ chuỗi'] = 0;
      branchList.forEach(b => {
        branchRevenueMap[b.username] = 0;
      });

      // Aggregate
      salesOrders
        .filter(o => o.status !== 'CANCELLED')
        .forEach(o => {
          const sellerName = o.seller?.fullName || o.sellerId || 'Khác';
          branchRevenueMap[sellerName] = (branchRevenueMap[sellerName] || 0) + (o.totalAmount || 0);
        });

      // Convert to Array
      let computedBranchStats: BranchStat[] = Object.entries(branchRevenueMap)
        .map(([name, value]) => ({ name, value, pct: 0 }))
        .filter(item => item.value > 0);

      const computedTotal = computedBranchStats.reduce((sum, item) => sum + item.value, 0);

      if (computedTotal > 0) {
        computedBranchStats = computedBranchStats.map(item => ({
          ...item,
          pct: Math.round((item.value / computedTotal) * 100)
        }));
      }

      // No mockup fallback data; keep it empty if database is empty/clean
      setBranchData(computedBranchStats);

      // ─── DAILY CHART: Daily Aggregate Revenue ──────────────────────
      const dailyRevenueMap: Record<string, number> = {};
      const now = new Date();

      // Initialize last 8 days
      const dayLabels: String[] = [];
      for (let i = 7; i >= 0; i--) {
        const d = new Date();
        d.setDate(now.getDate() - i);
        const day = String(d.getDate()).padStart(2, '0');
        const month = String(d.getMonth() + 1).padStart(2, '0');
        const year = d.getFullYear();
        const label = `${day}-${month}-${year}`;
        dayLabels.push(label);
        dailyRevenueMap[label] = 0;
      }

      // Aggregate orders into days
      salesOrders
        .filter(o => o.status !== 'CANCELLED' && o.createdAt)
        .forEach(o => {
          const d = new Date(o.createdAt!);
          const day = String(d.getDate()).padStart(2, '0');
          const month = String(d.getMonth() + 1).padStart(2, '0');
          const year = d.getFullYear();
          const label = `${day}-${month}-${year}`;
          if (dailyRevenueMap[label] !== undefined) {
            dailyRevenueMap[label] += o.totalAmount || 0;
          }
        });

      const computedWeeklyStats: WeeklyStat[] = dayLabels.map(label => ({
        week: label,
        revenue: dailyRevenueMap[label] || 0
      }));

      // No mockup fallback data; keep it 0 if database is empty/clean
      setWeeklyData(computedWeeklyStats);

    } catch (err) {
      console.error('[DashboardOverview] Failed to load statistics', err);
      toast.error('Lỗi khi tải dữ liệu thống kê');
      setKpi({
        revenue: 0,
        invoices: 0,
        stockAlert: 0,
      });
      setBranchData([]);
      setWeeklyData([]);
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Helper to extract ISO week number
  function getWeekNumber(d: Date) {
    const date = new Date(d.getTime());
    date.setHours(0, 0, 0, 0);
    date.setDate(date.getDate() + 3 - (date.getDay() + 6) % 7);
    const week1 = new Date(date.getFullYear(), 0, 4);
    return 1 + Math.round(((date.getTime() - week1.getTime()) / 86400000 - 3 + (week1.getDay() + 6) % 7) / 7);
  }

  // Format currency
  const formatVND = (value: number) => {
    return value.toLocaleString('vi-VN') + 'đ';
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center h-[300px] gap-2">
        <Loader2 className="w-8 h-8 animate-spin text-indigo-600" />
        <p className="text-sm text-slate-500 font-medium">Đang tải số liệu phân tích...</p>
      </div>
    );
  }

  const calculatedTotalRevenue = branchData.reduce((sum, item) => sum + item.value, 0);

  return (
    <div className="space-y-6">
      {/* Student Banner */}
      <div className="bg-gradient-to-r from-indigo-600 via-purple-600 to-indigo-500 rounded-2xl p-4 text-white shadow-md">
        <h2 className="text-sm font-extrabold tracking-wide uppercase">Báo cáo phân tích chuỗi cửa hàng trực tuyến</h2>
        <p className="text-xs text-indigo-100 mt-1 font-medium">
          Đồ án tốt nghiệp thực hiện bởi: <strong>Nguyễn Vũ Long</strong> (Lớp 73DCTT23 - MSV 73DCTT22358)
        </p>
      </div>

      {/* ── KPI Cards ─────────────────────────────────────────── */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
        {/* Card 1 — Revenue */}
        <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-6 flex flex-col gap-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
              Doanh Thu Toàn Hệ Thống
            </span>
            <div className="w-9 h-9 rounded-xl bg-emerald-100 flex items-center justify-center">
              <TrendingUp className="w-4 h-4 text-emerald-600" />
            </div>
          </div>
          <div>
            <div className="text-3xl font-extrabold text-slate-900 tracking-tight">
              {formatVND(calculatedTotalRevenue || kpi.revenue || 0)}
            </div>
            <div className="flex items-center gap-1 mt-1">
              <ArrowUpRight className="w-3.5 h-3.5 text-emerald-500" />
              <span className="text-xs text-emerald-600 font-semibold">+0% so với tuần trước</span>
            </div>
          </div>
          <div className="h-1.5 bg-slate-100 rounded-full overflow-hidden">
            <div className="h-full bg-emerald-500 rounded-full" style={{ width: '0%' }} />
          </div>
        </div>

        {/* Card 2 — Invoices */}
        <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-6 flex flex-col gap-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
              Tổng Số Hóa Đơn
            </span>
            <div className="w-9 h-9 rounded-xl bg-indigo-100 flex items-center justify-center">
              <Receipt className="w-4 h-4 text-indigo-600" />
            </div>
          </div>
          <div>
            <div className="text-3xl font-extrabold text-slate-900 tracking-tight">
              {kpi.invoices} đơn
            </div>
            <div className="text-xs text-slate-500 mt-1 font-medium">Hóa đơn phát sinh trong tháng</div>
          </div>
          <div className="h-1.5 bg-slate-100 rounded-full overflow-hidden">
            <div className="h-full bg-indigo-500 rounded-full" style={{ width: '0%' }} />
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
          <div className="h-1.5 bg-rose-100 rounded-full overflow-hidden">
            <div className="h-full bg-rose-500 rounded-full" style={{ width: kpi.stockAlert > 0 ? '45%' : '0%' }} />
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
            {branchData.length === 0 ? (
              <p className="text-slate-400 text-sm">Chưa có dữ liệu chi nhánh</p>
            ) : (
              <ResponsiveContainer width="100%" height={300}>
                <PieChart>
                  <Pie
                    data={branchData}
                    cx="50%"
                    cy="50%"
                    labelLine={false}
                    label={({ name, pct }: any) => `${name}: ${pct}%`}
                    outerRadius={90}
                    fill="#8884d8"
                    dataKey="value"
                  >
                    {branchData.map((_, index) => (
                      <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip formatter={(value: any) => formatVND(Number(value))} />
                  <Legend layout="horizontal" verticalAlign="bottom" align="center" />
                </PieChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        {/* Bar Chart — Weekly Aggregate Revenue */}
        <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-6 flex flex-col">
          <div className="flex items-center gap-2 mb-6">
            <TrendingUp className="w-5 h-5 text-indigo-500" />
            <h3 className="font-bold text-slate-900">Tổng doanh thu toàn chuỗi theo ngày</h3>
          </div>
          <div className="flex-1 min-h-[300px] flex items-center justify-center">
            {weeklyData.every(w => w.revenue === 0) ? (
              <p className="text-slate-400 text-sm">Chưa có doanh số bán hàng</p>
            ) : (
              <ResponsiveContainer width="100%" height={300}>
                <BarChart
                  data={weeklyData}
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
                  <Tooltip formatter={(value: any) => formatVND(Number(value))} />
                  <Bar dataKey="revenue" name="Doanh thu" fill="#4f46e5" radius={[6, 6, 0, 0]}>
                    {weeklyData.map((_, index) => (
                      <Cell key={`cell-${index}`} fill="#4f46e5" fillOpacity={0.85 + (index / 50)} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>
      </div>

      {/* ── Footer ────────────────────────────────────────────── */}
      <div className="bg-slate-50 border border-slate-100 rounded-xl p-4 flex items-center justify-between text-xs text-slate-500">
        <span className="flex items-center gap-1.5">
          <Clock className="w-3.5 h-3.5" /> Dữ liệu được cập nhật tự động từ hệ thống POS
        </span>
        <button
          onClick={loadData}
          className="flex items-center gap-1 hover:text-indigo-600 transition font-semibold"
        >
          <RefreshCw className="w-3 h-3" /> Làm mới
        </button>
      </div>
    </div>
  );
}
