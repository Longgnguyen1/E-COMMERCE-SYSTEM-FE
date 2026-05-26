import { useState } from 'react';
import {
  LayoutDashboard, Store, Receipt, MessageCircle,
  User, LogOut, ChevronRight, BarChart3, ShoppingCart
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import { useAuthStore } from '../../store/authStore';

// Tab content imports
import DashboardOverview from './DashboardOverview';
import POSOverview from './POSOverview';
import BranchManager from './BranchManager';
import OrderInvoiceList from '../Orders/OrderInvoiceList';
import ChatInterface from '../Chat/ChatInterface';

// ============================================================
// BranchDashboard — Main container for branch staff interface
//
// Left sidebar (fixed 220px) — tab navigation
// Right content area           — active tab component
//
// Tabs:
//   dashboard  → DashboardOverview (rich charts & analytics)
//   inventory  → BranchProductManager (hierarchical branch stock CRUD)
//   pos        → POSOverview (sell products + VietQR payment)
//   orders     → OrderManagement (invoice list & Apache POI excel export)
//   chatbot    → ChatInterface (WebSocket-connected smart bot)
// ============================================================

type Tab = 'dashboard' | 'inventory' | 'pos' | 'orders' | 'chatbot';

const TABS: { id: Tab; label: string; sublabel: string; icon: React.ComponentType<{ className?: string; style?: React.CSSProperties }> }[] = [
  { id: 'dashboard', label: 'Dashboard & Thống kê',   sublabel: 'Thống kê tổng quan',         icon: BarChart3 },
  { id: 'inventory', label: 'Hàng hóa Chi nhánh',     sublabel: 'Phân cấp & quản lý tồn kho',  icon: Store },
  { id: 'pos',       label: 'POS Bán hàng',           sublabel: 'Bán lẻ tại quầy & VietQR',  icon: ShoppingCart },
  { id: 'orders',    label: 'Quản lý hóa đơn',        sublabel: 'Hóa đơn & Xuất báo cáo',    icon: Receipt },
  { id: 'chatbot',   label: 'Trợ lý Chatbot',         sublabel: 'Hỗ trợ kỹ thuật phần mềm',  icon: MessageCircle },
];

export default function BranchDashboard() {
  const [activeTab, setActiveTab] = useState<Tab>('dashboard');
  const { user, signOut } = useAuthStore();
  const navigate = useNavigate();

  const handleSignOut = () => {
    signOut();
    navigate('/login');
  };

  const renderContent = () => {
    switch (activeTab) {
      case 'dashboard': return <DashboardOverview />;
      case 'inventory': return <BranchManager />;
      case 'pos':       return <POSOverview onCheckoutSuccess={() => setActiveTab('orders')} />;
      case 'orders':    return <OrderInvoiceList />;
      case 'chatbot':   return <ChatInterface />;
      default:          return <DashboardOverview />;
    }
  };

  const currentTab = TABS.find(t => t.id === activeTab)!;

  return (
    <div className="flex h-screen bg-slate-50 overflow-hidden">

      {/* ══════════════════════════════════════════════════
          SIDEBAR — fixed 220px
      ══════════════════════════════════════════════════ */}
      <aside className="w-[220px] flex-shrink-0 bg-white border-r border-slate-100 flex flex-col shadow-sm z-10">

        {/* Brand */}
        <div className="px-5 py-4 border-b border-slate-100">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 bg-indigo-600 rounded-xl flex items-center justify-center shadow-sm shadow-indigo-400/30">
              <LayoutDashboard className="w-4 h-4 text-white" />
            </div>
            <div>
              <p className="text-xs font-extrabold text-indigo-600 tracking-tight leading-none">POS Manager</p>
              <p className="text-[9px] text-slate-400 font-bold mt-0.5">N.V.Long 73DCTT22358</p>
            </div>
          </div>
        </div>

        {/* Navigation */}
        <nav className="flex-1 px-3 py-3 space-y-0.5 overflow-y-auto">
          {TABS.map(tab => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-left transition-all duration-150 group ${
                  isActive
                    ? 'bg-indigo-50 text-indigo-700'
                    : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                }`}
              >
                <tab.icon className={`w-4.5 h-4.5 flex-shrink-0 ${isActive ? 'text-indigo-600' : 'text-slate-400 group-hover:text-slate-600'}`} style={{ width: 18, height: 18 }} />
                <div className="flex-1 min-w-0">
                  <p className={`text-xs font-semibold truncate ${isActive ? 'text-indigo-800' : ''}`}>
                    {tab.label}
                  </p>
                  <p className="text-[10px] text-slate-400 truncate mt-0.5">{tab.sublabel}</p>
                </div>
                {isActive && (
                  <ChevronRight className="w-3.5 h-3.5 text-indigo-400 flex-shrink-0" />
                )}
              </button>
            );
          })}
        </nav>

        {/* User info + sign out */}
        <div className="px-3 py-3 border-t border-slate-100">
          <button
            onClick={() => navigate('/profile')}
            className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl hover:bg-slate-50 transition group mb-1"
          >
            <div className="w-7 h-7 rounded-lg bg-indigo-100 flex items-center justify-center flex-shrink-0">
              <User className="w-3.5 h-3.5 text-indigo-600" />
            </div>
            <div className="flex-1 min-w-0 text-left">
              <p className="text-xs font-semibold text-slate-800 truncate">{user?.username}</p>
              <p className="text-[10px] text-slate-400 truncate">{user?.email}</p>
            </div>
          </button>
          <button
            onClick={handleSignOut}
            className="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-slate-400 hover:text-red-500 hover:bg-red-50 transition text-xs font-medium"
          >
            <LogOut className="w-3.5 h-3.5" />
            Đăng xuất
          </button>
        </div>
      </aside>

      {/* ══════════════════════════════════════════════════
          CONTENT AREA
      ══════════════════════════════════════════════════ */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">

        {/* Content header breadcrumb */}
        <div className="bg-white border-b border-slate-100 px-6 py-3 flex items-center justify-between shadow-sm flex-shrink-0">
          <div className="flex items-center gap-3">
            <currentTab.icon className="w-5 h-5 text-indigo-500" />
            <div>
              <h1 className="text-base font-bold text-slate-900 leading-none">{currentTab.label}</h1>
              <p className="text-xs text-slate-400 mt-0.5">{currentTab.sublabel}</p>
            </div>
          </div>
          <div className="hidden md:flex items-center gap-2 text-right">
            <span className="text-[10px] font-bold bg-indigo-50 text-indigo-700 px-2.5 py-1 rounded-full border border-indigo-100">
              Nguyễn Vũ Long | Lớp 73DCTT23 - MSV 73DCTT22358
            </span>
          </div>
        </div>

        {/* Scrollable content */}
        <div className="flex-1 overflow-auto p-5">
          <AnimatePresence mode="wait">
            <motion.div
              key={activeTab}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.18 }}
              className="h-full"
            >
              {renderContent()}
            </motion.div>
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
}
