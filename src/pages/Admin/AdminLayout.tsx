import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuthStore } from '../../store/authStore';
import {
  Package, ShoppingBag, Users, Tag, MessageSquare,
  LogOut, ShoppingCart, LayoutDashboard, ChevronRight, BarChart3, Users2,
} from 'lucide-react';

const NAV_ITEMS = [
  { key: 'dashboard',  label: 'Tổng quan Doanh thu',          icon: BarChart3 },
  { key: 'products',   label: 'Quản lý Hàng hóa Chi nhánh',   icon: Package },
  { key: 'orders',     label: 'Quản lý Hóa đơn POS',          icon: ShoppingBag },
  { key: 'users',      label: 'Quản lý Hệ thống Chi nhánh',   icon: Users },
  { key: 'categories', label: 'Cấu hình Nhóm Sản phẩm',       icon: Tag },
  { key: 'reviews',    label: 'Trung tâm Phản hồi CRM',        icon: MessageSquare },
  { key: 'customers',  label: 'Quản lý Khách hàng CRM',        icon: Users2 },
  { key: 'chat',       label: 'Trực quầy Hỗ trợ Chat',        icon: MessageSquare },
] as const;

export type AdminSection = typeof NAV_ITEMS[number]['key'];

interface AdminLayoutProps {
  activeSection: AdminSection;
  onSectionChange: (s: AdminSection) => void;
  children: React.ReactNode;
}

export default function AdminLayout({ activeSection, onSectionChange, children }: AdminLayoutProps) {
  const { user, signOut } = useAuthStore();
  const navigate = useNavigate();
  const [collapsed, setCollapsed] = useState(false);

  const handleSignOut = () => { signOut(); navigate('/login'); };

  return (
    <div className="flex min-h-screen bg-slate-50">
      {/* ── Sidebar ──────────────────────────────────────────── */}
      <aside
        className={`sticky top-0 h-screen flex flex-col bg-slate-900 text-white transition-all duration-300 ${
          collapsed ? 'w-16' : 'w-64'
        } flex-shrink-0`}
      >
        {/* Brand */}
        <div className="flex items-center gap-3 px-4 py-5 border-b border-slate-700">
          <div className="w-8 h-8 bg-indigo-500 rounded-lg flex items-center justify-center flex-shrink-0">
            <LayoutDashboard className="w-4 h-4 text-white" />
          </div>
          {!collapsed && (
            <div className="overflow-hidden">
              <div className="text-sm font-bold truncate">Hệ thống POS Admin</div>
              <div className="text-[10px] text-slate-400 truncate">{user?.username}</div>
            </div>
          )}
          <button
            onClick={() => setCollapsed((v) => !v)}
            className="ml-auto text-slate-400 hover:text-white transition flex-shrink-0"
            title={collapsed ? 'Mở rộng' : 'Thu gọn'}
          >
            <ChevronRight
              className={`w-4 h-4 transition-transform duration-300 ${collapsed ? '' : 'rotate-180'}`}
            />
          </button>
        </div>

        {/* Navigation */}
        <nav className="flex-1 py-4 space-y-0.5 overflow-y-auto">
          {NAV_ITEMS.map(({ key, label, icon: Icon }) => (
            <button
              key={key}
              onClick={() => onSectionChange(key)}
              title={collapsed ? label : undefined}
              className={`w-full flex items-center gap-3 px-4 py-3 text-sm font-medium transition-colors text-left group ${
                activeSection === key
                  ? 'bg-indigo-600 text-white'
                  : 'text-slate-300 hover:bg-slate-800 hover:text-white'
              }`}
            >
              <Icon className="w-4 h-4 flex-shrink-0" />
              {!collapsed && <span className="truncate">{label}</span>}
              {/* Active indicator dot */}
              {!collapsed && activeSection === key && (
                <span className="ml-auto w-1.5 h-1.5 rounded-full bg-indigo-300 flex-shrink-0" />
              )}
            </button>
          ))}
        </nav>

        {/* Footer actions */}
        <div className="border-t border-slate-700 p-3 space-y-1">
          <button
            onClick={() => navigate('/')}
            className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-slate-400 hover:bg-slate-800 hover:text-white text-sm transition"
            title={collapsed ? 'Về Cửa hàng' : undefined}
          >
            <ShoppingCart className="w-4 h-4 flex-shrink-0" />
            {!collapsed && <span>Trở về Cửa hàng</span>}
          </button>
          <button
            onClick={handleSignOut}
            className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-slate-400 hover:bg-red-900/50 hover:text-red-400 text-sm transition"
            title={collapsed ? 'Đăng xuất' : undefined}
          >
            <LogOut className="w-4 h-4 flex-shrink-0" />
            {!collapsed && <span>Đăng xuất</span>}
          </button>
        </div>
      </aside>

      {/* ── Main content ─────────────────────────────────────── */}
      <main className="flex-1 min-w-0 overflow-auto">
        <header className="bg-white border-b border-slate-200 px-8 py-4 flex items-center gap-3 sticky top-0 z-10">
          <div>
            <h1 className="text-lg font-bold text-slate-900">
              {NAV_ITEMS.find((n) => n.key === activeSection)?.label}
            </h1>
            <p className="text-xs text-slate-500">Hệ thống Quản lý POS - Admin</p>
          </div>
        </header>
        <div className="p-8">{children}</div>
      </main>
    </div>
  );
}
