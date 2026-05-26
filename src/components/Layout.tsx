import { ReactNode } from 'react';
import { ShoppingCart, User, Receipt, Store, MessageCircle, LogOut, LayoutDashboard } from 'lucide-react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAuthStore } from '../store/authStore';
import { useCartStore } from '../store/cartStore';

interface LayoutProps {
  children: ReactNode;
}

const navItems = [
  { id: '/', label: 'POS & Tổng quan', icon: LayoutDashboard },
  { id: '/inventory', label: 'Hàng hóa Chi nhánh', icon: Store },
  { id: '/orders', label: 'Hóa đơn', icon: Receipt },
  { id: '/chat', label: 'Tin nhắn', icon: MessageCircle },
];

export default function Layout({ children }: LayoutProps) {
  const { user, signOut } = useAuthStore();
  const { toggleCart, getTotalItems } = useCartStore();
  const totalItems = getTotalItems();
  const navigate = useNavigate();
  const location = useLocation();

  const currentPath = location.pathname;

  return (
    <div className="min-h-screen bg-surface-50">
      <header className="bg-white/80 backdrop-blur-md border-b border-slate-100 sticky top-0 z-40">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">
            <div className="flex items-center gap-8">
              <div className="flex items-center gap-2.5 cursor-pointer" onClick={() => navigate('/')}>
                <div className="w-8 h-8 bg-brand-600 rounded-lg flex items-center justify-center">
                  <LayoutDashboard className="w-4 h-4 text-white" />
                </div>
                <span className="text-lg font-bold text-slate-900 tracking-tight">POS Manager</span>
              </div>

              <nav className="hidden md:flex items-center gap-1">
                {navItems.map(({ id, label, icon: Icon }) => (
                  <button
                    key={id}
                    onClick={() => navigate(id)}
                    className={`nav-link ${currentPath === id ? 'nav-link-active' : 'nav-link-inactive'}`}
                  >
                    <Icon className="w-4 h-4" />
                    {label}
                  </button>
                ))}
              </nav>
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={toggleCart}
                className="relative p-2.5 text-slate-500 hover:text-slate-800 hover:bg-surface-100 rounded-xl transition-all duration-150"
              >
                <ShoppingCart className="w-5 h-5" />
                {totalItems > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 bg-brand-600 text-white text-[10px] font-bold rounded-full min-w-[18px] h-[18px] flex items-center justify-center px-1 leading-none">
                    {totalItems}
                  </span>
                )}
              </button>

              <button
                onClick={() => navigate('/profile')}
                className="flex items-center gap-2 pl-1 pr-3 py-1.5 hover:bg-surface-100 rounded-xl transition-all duration-150"
              >
                <div className="w-7 h-7 rounded-lg bg-brand-100 flex items-center justify-center">
                  <User className="w-4 h-4 text-brand-600" />
                </div>
                <span className="hidden md:block text-sm font-medium text-slate-700">{user?.username}</span>
              </button>

              <div className="w-px h-5 bg-slate-200 mx-0.5" />

              <button
                onClick={() => {
                  signOut();
                  navigate('/login');
                }}
                className="p-2.5 text-slate-400 hover:text-red-500 hover:bg-red-50 rounded-xl transition-all duration-150"
                title="Sign out"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {children}
      </main>

      <nav className="md:hidden fixed bottom-0 inset-x-0 bg-white/90 backdrop-blur border-t border-slate-100 z-40 px-2 py-2">
        <div className="flex items-center justify-around">
          {navItems.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              onClick={() => navigate(id)}
              className={`flex flex-col items-center gap-0.5 px-3 py-1.5 rounded-xl transition-all ${
                currentPath === id ? 'text-brand-600' : 'text-slate-400 hover:text-slate-700'
              }`}
            >
              <Icon className="w-5 h-5" />
              <span className="text-[10px] font-medium">{label}</span>
            </button>
          ))}
        </div>
      </nav>
    </div>
  );
}
