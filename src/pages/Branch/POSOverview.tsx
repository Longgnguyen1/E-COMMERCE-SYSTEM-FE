import { useState, useEffect, useCallback } from 'react';
import {
  Search, Plus, Minus, Trash2, ShoppingCart, User2, Phone,
  Package, Loader2, BadgePercent, CheckCircle2,
  RefreshCw, X, ArrowLeft, ArrowRight, QrCode, ChevronDown
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { customerService } from '../../api';
import api from '../../api/axiosConfig';
import { useAuthStore } from '../../store/authStore';
import type { Product, Customer } from '../../types';
import toast from 'react-hot-toast';

interface PosCartItem {
  product: Product;
  quantity: number;
}

const STATUS_CFG: Record<string, { label: string; cls: string }> = {
  AVAILABLE:    { label: 'Còn hàng',  cls: 'bg-emerald-100 text-emerald-700' },
  OUT_OF_STOCK: { label: 'Hết hàng',  cls: 'bg-red-100 text-red-600' },
  HIDDEN:       { label: 'Ẩn',        cls: 'bg-slate-100 text-slate-500' },
};

const DISCOUNT_MAP: Record<string, number> = {
  NORMAL:   0,
  LOYAL:    5,
  SILVER:   8,
  GOLD:     12,
  VIP:      18,
  PLATINUM: 22,
  DIAMOND:  25,
};

interface POSOverviewProps {
  onCheckoutSuccess: () => void;
}

export default function POSOverview({ onCheckoutSuccess }: POSOverviewProps) {
  const { user } = useAuthStore();

  // ── Step State for Wizard ──────────────────────────────────
  const [step, setStep] = useState<1 | 2 | 3>(1);

  // ── Products State ─────────────────────────────────────────
  const [products, setProducts]         = useState<Product[]>([]);
  const [prodLoading, setProdLoading]   = useState(true);
  const [prodSearch, setProdSearch]     = useState('');

  // ── Cart State ─────────────────────────────────────────────
  const [cart, setCart] = useState<PosCartItem[]>([]);

  // ── Branch sourcing State ──────────────────────────────────
  const [branches, setBranches] = useState<any[]>([]);
  const [selectedBranchId, setSelectedBranchId] = useState<string>('');

  // ── Customer lookup State ──────────────────────────────────
  const [phone, setPhone]               = useState('');
  const [customer, setCustomer]         = useState<Customer | null>(null);
  const [searching, setSearching]       = useState(false);
  const [customerNotFound, setCustomerNotFound] = useState(false);

  // ── Checkout / QR code State ──────────────────────────────
  const [checkingOut, setCheckingOut]   = useState(false);
  const [qrUrl, setQrUrl]               = useState<string>('');
  const [orderUuid, setOrderUuid]       = useState<string>('');
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [selectedMethod, setSelectedMethod] = useState<'TIỀN MẶT' | 'CHUYỂN KHOẢN'>('TIỀN MẶT');

  // ── Load branches ─────────────────────────────────────────
  useEffect(() => {
    const fetchBranches = async () => {
      try {
        const res = await api.get('/branches');
        const list = res.data || [];
        setBranches(list);
        if (list.length > 0) {
          setSelectedBranchId(list[0].id);
        }
      } catch (err) {
        console.warn('Failed to load branches', err);
      }
    };
    fetchBranches();
  }, []);

  // ── Load branch products (AVAILABLE only) ──────────────────
  const loadProducts = useCallback(async () => {
    setProdLoading(true);
    try {
      const targetBranchId = selectedBranchId || user?.id || '';
      const res = await api.get<Product[]>('/products', {
        params: targetBranchId ? { branchId: targetBranchId } : undefined
      });
      const availableProds = res.data.filter(p => p.status === 'AVAILABLE');
      setProducts(availableProds);
    } catch (err) {
      toast.error('Không thể tải danh sách hàng hóa chi nhánh');
      console.error(err);
    } finally {
      setProdLoading(false);
    }
  }, [selectedBranchId, user]);

  useEffect(() => {
    loadProducts();
  }, [loadProducts]);

  // ── Sync local cart to Redis Cache in real-time (debounced) ──
  useEffect(() => {
    if (!user) return;
    const timer = setTimeout(() => {
      const syncCart = async () => {
        try {
          await api.delete('/cart');
          for (const item of cart) {
            await api.post('/cart', {
              productId: item.product.id,
              quantity: item.quantity
            });
          }
        } catch (err) {
          console.warn('[POSOverview] Redis sync failed:', err);
        }
      };
      syncCart();
    }, 500); // Debounce delay 500ms
    return () => clearTimeout(timer);
  }, [cart, user]);

  // ── Cart helpers ───────────────────────────────────────────
  const addToCart = (product: Product) => {
    setCart(prev => {
      const existing = prev.find(i => i.product.id === product.id);
      if (existing) {
        if (existing.quantity >= product.stockQuantity) {
          toast.error(`Chỉ còn ${product.stockQuantity} sản phẩm trong kho`);
          return prev;
        }
        return prev.map(i =>
          i.product.id === product.id ? { ...i, quantity: i.quantity + 1 } : i
        );
      }
      return [...prev, { product, quantity: 1 }];
    });
  };

  const updateQty = (productId: string, delta: number) => {
    setCart(prev =>
      prev
        .map(i => i.product.id === productId ? { ...i, quantity: i.quantity + delta } : i)
        .filter(i => i.quantity > 0)
    );
  };

  const removeFromCart = (productId: string) => {
    setCart(prev => prev.filter(i => i.product.id !== productId));
  };

  const clearCart = () => {
    setCart([]);
    setCustomer(null);
    setPhone('');
    setCustomerNotFound(false);
  };

  // ── Customer CRM lookup ────────────────────────────────────
  const handlePhoneSearch = async () => {
    if (!phone.trim()) return;
    setSearching(true);
    setCustomer(null);
    setCustomerNotFound(false);
    try {
      const res = await customerService.searchByPhone(phone.trim());
      setCustomer(res.data);
      toast.success(`Tìm thấy khách hàng VIP: ${res.data.fullName}`);
    } catch (err: any) {
      if (err.response?.status === 404) {
        setCustomerNotFound(true);
        toast.error('Không tìm thấy thông tin khách hàng trong CRM');
      } else {
        toast.error('Lỗi tra cứu khách hàng');
      }
    } finally {
      setSearching(false);
    }
  };

  // ── Pricing calculations ───────────────────────────────────
  const subtotal   = cart.reduce((sum, i) => sum + i.product.price * i.quantity, 0);
  const discountPct = customer ? (DISCOUNT_MAP[customer.customerType] ?? 0) : 0;
  const discountAmt = subtotal * (discountPct / 100);
  const total       = subtotal - discountAmt;

  // ── Proceed to Step 2 & Generate QR ─────────────────────────
  const handleProceedToPayment = () => {
    if (cart.length === 0) {
      toast.error('Vui lòng thêm sản phẩm vào giỏ hàng');
      return;
    }
    setShowPaymentModal(true);
  };

  const handleModalConfirm = async () => {
    setShowPaymentModal(false);
    
    // Generate order UUID for VietQR and Backend
    const uuid = 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function(c) {
      const r = Math.random() * 16 | 0;
      const v = c === 'x' ? r : (r & 0x3 | 0x8);
      return v.toString(16);
    });
    setOrderUuid(uuid);

    const syncToast = toast.loading('Đang đồng bộ giỏ hàng lên Redis Cache...');
    try {
      // Force immediate Redis cache sync
      await api.delete('/cart');
      for (const item of cart) {
        await api.post('/cart', {
          productId: item.product.id,
          quantity: item.quantity
        });
      }
      toast.dismiss(syncToast);
    } catch (err) {
      console.error('Failed to sync cart to Redis', err);
      toast.error('Lỗi khi đồng bộ giỏ hàng lên Redis', { id: syncToast });
      return;
    }

    if (selectedMethod === 'TIỀN MẶT') {
      await handleConfirmOrder('TIỀN MẶT', uuid);
    } else {
      // Render dynamic VietQR image link according to standard: bank-account-template.jpg
      const bankId = '970422'; // MB Bank BIN
      const accountNo = '0362720865'; // Mã tài khoản hệ thống
      const qrTemplate = 'compact'; // QRTemplate standard

      const openQrUrl = `https://api.vietqr.io/image/${bankId}-${accountNo}-${qrTemplate}.jpg?amount=${Math.round(total)}&addInfo=${uuid}`;
      setQrUrl(openQrUrl);
      setStep(2);
    }
  };

  // ── Submit Order (Step 3 Checkout Exec) ──────────────────────
  const handleConfirmOrder = async (method: 'TIỀN MẶT' | 'CHUYỂN KHOẢN', customUuid?: string) => {
    const targetUuid = customUuid || orderUuid;
    setStep(3);
    setCheckingOut(true);
    try {
      // 1. Perform order placement via POST /api/orders
      await api.post('/orders', {
        id: targetUuid,
        customerPhone: customer?.phone || '',
        paymentMethod: method,
        sellerId: selectedBranchId || undefined
      });

      toast.success('Xuất hóa đơn & thanh toán thành công!');

      // 2. Clear cart states
      clearCart();
      
      // 3. Auto-navigation to Invoice Management tab
      setTimeout(() => {
        onCheckoutSuccess();
      }, 1000);

    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Có lỗi xảy ra trong quá trình đặt hàng');
      if (method === 'CHUYỂN KHOẢN') {
        setStep(2);
      } else {
        setStep(1);
      }
    } finally {
      setCheckingOut(false);
    }
  };

  // ── Filtered product list ──────────────────────────────────
  const filtered = products.filter(p =>
    p.name.toLowerCase().includes(prodSearch.toLowerCase()) ||
    p.productCode?.toLowerCase().includes(prodSearch.toLowerCase())
  );

  return (
    <div className="h-full flex flex-col min-h-0">
      
      {/* ═══ STEP 1: WIZARD CART & CRM SETUP ════════════════════════ */}
      {step === 1 && (
        <div className="flex gap-5 h-[calc(100vh-10rem)] min-h-0">
          {/* LEFT — Product Grid (65%) */}
          <div className="flex-[65] flex flex-col min-w-0 bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
            {/* Header */}
            <div className="flex items-center gap-3 px-5 py-3.5 border-b border-slate-100">
              <Package className="w-5 h-5 text-indigo-500 flex-shrink-0" />
              <span className="font-bold text-slate-800">Kho hàng xuất bán</span>
              
              {/* Sourcing Branch Dropdown */}
              <div className="ml-4 relative flex items-center gap-1">
                <span className="text-xs text-slate-405 font-medium">Chi nhánh:</span>
                <select
                  value={selectedBranchId}
                  onChange={e => setSelectedBranchId(e.target.value)}
                  className="appearance-none bg-slate-50 border border-slate-200 rounded-lg pl-2.5 pr-8 py-1 text-xs font-semibold text-slate-700 outline-none cursor-pointer focus:ring-1 focus:ring-indigo-500"
                >
                  <option value="">— Mặc định (Shop chính) —</option>
                  {branches.map(b => (
                    <option key={b.id} value={b.id}>{b.username}</option>
                  ))}
                </select>
                <ChevronDown className="absolute right-2 top-1/2 -translate-y-1/2 w-3 h-3 text-slate-400 pointer-events-none" />
              </div>

              <span className="ml-auto text-xs text-slate-400 font-medium">{filtered.length} mặt hàng</span>
              <button
                onClick={loadProducts}
                disabled={prodLoading}
                className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-400 hover:text-slate-600 transition"
                title="Tải lại"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${prodLoading ? 'animate-spin' : ''}`} />
              </button>
            </div>

            {/* Search */}
            <div className="px-5 py-3 border-b border-slate-50">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
                <input
                  type="text"
                  value={prodSearch}
                  onChange={e => setProdSearch(e.target.value)}
                  placeholder="Tìm theo tên hoặc mã hàng..."
                  className="w-full pl-9 pr-4 py-2 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:ring-2 focus:ring-indigo-300 focus:border-transparent outline-none transition"
                />
              </div>
            </div>

            {/* Grid */}
            <div className="flex-1 overflow-y-auto p-4">
              {prodLoading ? (
                <div className="flex items-center justify-center h-full">
                  <Loader2 className="w-7 h-7 animate-spin text-indigo-400" />
                </div>
              ) : filtered.length === 0 ? (
                <div className="flex flex-col items-center justify-center h-full text-center">
                  <Package className="w-12 h-12 text-slate-200 mb-3" />
                  <p className="text-sm text-slate-400 font-medium">
                    {prodSearch ? 'Không tìm thấy sản phẩm' : 'Chưa có hàng hóa nào tại chi nhánh này'}
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-3">
                  {filtered.map(product => {
                    const inCart = cart.find(i => i.product.id === product.id);
                    const cfg = STATUS_CFG[product.status] ?? STATUS_CFG.AVAILABLE;
                    return (
                      <motion.button
                        key={product.id}
                        whileHover={{ scale: 1.02 }}
                        whileTap={{ scale: 0.97 }}
                        onClick={() => addToCart(product)}
                        className="relative flex flex-col bg-white border border-slate-200 rounded-xl overflow-hidden hover:border-indigo-300 hover:shadow-md transition-all text-left group"
                      >
                        <div className="aspect-square bg-slate-50 relative overflow-hidden">
                          {product.productImageUrl ? (
                            <img
                              src={product.productImageUrl}
                              alt={product.name}
                              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                            />
                          ) : (
                            <div className="flex items-center justify-center h-full">
                              <Package className="w-8 h-8 text-slate-200" />
                            </div>
                          )}
                          <span className={`absolute top-1.5 left-1.5 text-[10px] font-bold px-1.5 py-0.5 rounded-md ${cfg.cls}`}>
                            {cfg.label}
                          </span>
                          {inCart && (
                            <span className="absolute top-1.5 right-1.5 bg-indigo-600 text-white text-[10px] font-bold px-1.5 py-0.5 rounded-md">
                              ×{inCart.quantity}
                            </span>
                          )}
                        </div>
                        <div className="p-2.5 flex-1 flex flex-col">
                          <span className="text-xs font-semibold text-slate-800 line-clamp-2 flex-1">{product.name}</span>
                          <div className="flex items-end justify-between mt-1.5">
                            <span className="text-sm font-bold text-indigo-600">
                              {Number(product.price).toLocaleString('vi-VN')}đ
                            </span>
                            <span className="text-[10px] text-slate-400">{product.stockQuantity} tồn</span>
                          </div>
                        </div>
                      </motion.button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* RIGHT — Cart + CRM + Checkout Wizard Navigation (35%) */}
          <div className="flex-[35] flex flex-col gap-3 min-w-0 min-h-0">
            {/* Customer CRM Lookup */}
            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4">
              <div className="flex items-center gap-2 mb-3">
                <User2 className="w-4 h-4 text-indigo-500" />
                <span className="text-sm font-bold text-slate-800">Khách hàng CRM</span>
                {customer && (
                  <button onClick={() => { setCustomer(null); setPhone(''); setCustomerNotFound(false); }}
                    className="ml-auto p-0.5 rounded hover:bg-slate-100 text-slate-400 hover:text-slate-650 transition">
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              <div className="flex gap-2">
                <div className="relative flex-1">
                  <Phone className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400 pointer-events-none" />
                  <input
                    type="tel"
                    value={phone}
                    onChange={e => setPhone(e.target.value)}
                    onKeyDown={e => e.key === 'Enter' && handlePhoneSearch()}
                    placeholder="Nhập SĐT tìm khách hàng VIP..."
                    className="w-full pl-9 pr-3 py-2 text-xs border border-slate-200 rounded-lg focus:ring-2 focus:ring-indigo-300 focus:border-transparent outline-none"
                  />
                </div>
                <button
                  onClick={handlePhoneSearch}
                  disabled={searching || !phone.trim()}
                  className="px-3 py-2 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-xs font-semibold rounded-lg transition flex items-center gap-1"
                >
                  {searching ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Search className="w-3.5 h-3.5" />}
                </button>
              </div>

              <AnimatePresence>
                {customer && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    exit={{ opacity: 0, height: 0 }}
                    className="overflow-hidden"
                  >
                    <div className="mt-3 p-3 bg-indigo-50 border border-indigo-100 rounded-xl">
                      <div className="flex items-center gap-2 mb-1">
                        <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                        <span className="text-sm font-bold text-slate-900">{customer.fullName}</span>
                        <span className="ml-auto text-[10px] font-bold px-2 py-0.5 rounded-full bg-indigo-100 text-indigo-700">
                          {customer.customerType}
                        </span>
                      </div>
                      <p className="text-xs text-slate-500">{customer.phone}</p>
                      {discountPct > 0 && (
                        <div className="flex items-center gap-1.5 mt-2">
                           <BadgePercent className="w-3.5 h-3.5 text-rose-500" />
                           <span className="text-xs font-bold text-rose-600">
                             Chiết khấu VIP: -{discountPct}% (−{discountAmt.toLocaleString('vi-VN')}đ)
                           </span>
                        </div>
                      )}
                    </div>
                  </motion.div>
                )}
                {customerNotFound && (
                  <motion.p
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    className="mt-2 text-xs text-slate-400 text-center"
                  >
                    Không tìm thấy khách hàng
                  </motion.p>
                )}
              </AnimatePresence>
            </div>

            {/* Cart Box */}
            <div className="flex-1 bg-white rounded-2xl border border-slate-200 shadow-sm flex flex-col overflow-hidden min-h-0">
              <div className="flex items-center gap-2 px-4 py-3 border-b border-slate-100">
                <ShoppingCart className="w-4 h-4 text-indigo-500" />
                <span className="text-sm font-bold text-slate-800">Giỏ hàng thanh toán</span>
                <span className="ml-1 text-xs bg-indigo-100 text-indigo-700 font-bold px-2 py-0.5 rounded-full">
                  {cart.reduce((s, i) => s + i.quantity, 0)}
                </span>
                {cart.length > 0 && (
                  <button onClick={clearCart} className="ml-auto text-xs text-slate-400 hover:text-red-500 transition font-medium">
                    Xóa tất cả
                  </button>
                )}
              </div>

              {/* Items List */}
              <div className="flex-1 overflow-y-auto px-4 py-2">
                {cart.length === 0 ? (
                  <div className="flex flex-col items-center justify-center h-full text-center py-8">
                    <ShoppingCart className="w-10 h-10 text-slate-200 mb-2" />
                    <p className="text-xs text-slate-400 font-medium">Giỏ hàng trống. Click chọn sản phẩm.</p>
                  </div>
                ) : (
                  <div className="space-y-2">
                    <AnimatePresence initial={false}>
                      {cart.map(item => (
                        <motion.div
                          key={item.product.id}
                          initial={{ opacity: 0, x: 10 }}
                          animate={{ opacity: 1, x: 0 }}
                          exit={{ opacity: 0, x: -10 }}
                          className="flex items-center gap-2 bg-slate-50 rounded-xl p-2"
                        >
                          <div className="flex-1 min-w-0">
                            <p className="text-xs font-semibold text-slate-800 truncate">{item.product.name}</p>
                            <p className="text-[10px] text-indigo-600 font-bold">
                              {(item.product.price * item.quantity).toLocaleString('vi-VN')}đ
                            </p>
                          </div>
                          <div className="flex items-center gap-1">
                            <button
                              onClick={() => updateQty(item.product.id, -1)}
                              className="w-5.5 h-5.5 rounded-lg bg-white border border-slate-200 flex items-center justify-center hover:bg-slate-100 transition"
                            >
                              <Minus className="w-2.5 h-2.5 text-slate-600" />
                            </button>
                            <span className="w-5 text-center text-xs font-bold text-slate-800">{item.quantity}</span>
                            <button
                              onClick={() => updateQty(item.product.id, 1)}
                              disabled={item.quantity >= item.product.stockQuantity}
                              className="w-5.5 h-5.5 rounded-lg bg-white border border-slate-200 flex items-center justify-center hover:bg-slate-100 disabled:opacity-40 transition"
                            >
                              <Plus className="w-2.5 h-2.5 text-slate-600" />
                            </button>
                            <button
                              onClick={() => removeFromCart(item.product.id)}
                              className="w-5.5 h-5.5 rounded-lg bg-white border border-slate-200 flex items-center justify-center text-slate-400 hover:text-red-500 hover:bg-red-50 hover:border-red-200 transition ml-1"
                            >
                              <Trash2 className="w-2.5 h-2.5" />
                            </button>
                          </div>
                        </motion.div>
                      ))}
                    </AnimatePresence>
                  </div>
                )}
              </div>

              {/* Totals & Wizard Trigger */}
              <div className="border-t border-slate-100 px-4 py-3 space-y-2.5">
                <div className="space-y-1">
                  <div className="flex justify-between text-xs text-slate-500">
                    <span>Tạm tính</span>
                    <span className="font-semibold text-slate-700">{subtotal.toLocaleString('vi-VN')}đ</span>
                  </div>
                  {discountPct > 0 && (
                    <div className="flex justify-between text-xs">
                      <span className="text-rose-500 font-medium">Chiết khấu VIP ({discountPct}%)</span>
                      <span className="text-rose-500 font-bold">−{discountAmt.toLocaleString('vi-VN')}đ</span>
                    </div>
                  )}
                  <div className="flex justify-between text-sm font-extrabold text-slate-900 border-t border-dashed border-slate-200 pt-2">
                    <span>Tổng cộng thanh toán</span>
                    <span className="text-indigo-700">{total.toLocaleString('vi-VN')}đ</span>
                  </div>
                </div>

                <motion.button
                  whileHover={{ scale: cart.length > 0 ? 1.01 : 1 }}
                  whileTap={{ scale: cart.length > 0 ? 0.99 : 1 }}
                  onClick={handleProceedToPayment}
                  disabled={cart.length === 0}
                  className="w-full flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white font-bold text-xs transition shadow-sm"
                >
                  <span>Tiếp tục thanh toán</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </motion.button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ═══ STEP 2: VIETQR PAYMENTS SCREEN ═════════════════════════ */}
      {step === 2 && (
        <div className="max-w-2xl mx-auto w-full bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden flex flex-col p-6 space-y-6">
          <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
            <QrCode className="w-5 h-5 text-indigo-600" />
            <h3 className="text-sm font-bold text-slate-800">Cổng thanh toán điện tử VietQR</h3>
           
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-center">
            {/* Left QR Image display */}
            <div className="flex flex-col items-center justify-center bg-slate-50 border border-slate-150 rounded-xl p-4 relative min-h-[260px]">
              {qrUrl ? (
                <img
                  src={qrUrl}
                  alt="Mã VietQR"
                  className="w-48 h-48 object-contain shadow-soft rounded-lg border border-slate-100"
                />
              ) : (
                <Loader2 className="w-8 h-8 animate-spin text-indigo-500" />
              )}
              <p className="text-[10px] text-slate-400 mt-3 font-semibold uppercase tracking-wider">
                Quét mã để chuyển khoản
              </p>
            </div>

            {/* Right Summary metrics */}
            <div className="space-y-4 text-xs">
              <h4 className="font-bold text-slate-700 border-b pb-1.5 uppercase tracking-wide">Chi tiết hóa đơn</h4>
              <div className="space-y-2">
                <div className="flex justify-between">
                  <span className="text-slate-400">Chi nhánh xuất bán:</span>
                  <span className="font-bold text-slate-800">
                    {branches.find(b => b.id === selectedBranchId)?.username || 'Shop chính'}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Phương thức TT:</span>
                  <span className={`font-bold text-[11px] px-2 py-0.5 rounded-full ${
                    selectedMethod === 'TIỀN MẶT'
                      ? 'bg-emerald-100 text-emerald-700'
                      : 'bg-blue-100 text-blue-700'
                  }`}>
                    {selectedMethod === 'TIỀN MẶT' ? '💵 Tiền mặt' : '📱 Chuyển khoản / QR'}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Khách hàng CRM:</span>
                  <span className="font-semibold text-slate-800">
                    {customer ? `${customer.fullName} (${customer.customerType})` : 'Khách vãng lai'}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Tổng tiền sản phẩm:</span>
                  <span className="font-semibold text-slate-700">{subtotal.toLocaleString('vi-VN')}đ</span>
                </div>
                {discountPct > 0 && (
                  <div className="flex justify-between text-rose-500 font-medium">
                    <span>VIP chiết khấu (-{discountPct}%):</span>
                    <span>−{discountAmt.toLocaleString('vi-VN')}đ</span>
                  </div>
                )}
                <div className="flex justify-between border-t border-dashed pt-2.5 text-sm font-bold text-slate-900">
                  <span>Số tiền cuối cùng:</span>
                  <span className="text-indigo-700 text-base">{total.toLocaleString('vi-VN')}đ</span>
                </div>
              </div>

              <div className="bg-amber-50 border border-amber-200 text-amber-800 rounded-xl p-3 text-[11px] leading-relaxed">
                <strong>Chú ý:</strong> Xác nhận giao dịch chỉ bấm khi khách hàng đã chuyển khoản thành công hoặc đã nhận tiền mặt từ khách.
              </div>
            </div>
          </div>

          {/* Buttons Navigation */}
          <div className="flex gap-4 border-t border-slate-100 pt-4">
            <button
              onClick={() => setStep(1)}
              className="flex items-center justify-center gap-1 px-4 py-2 bg-slate-150 hover:bg-slate-200 text-slate-700 text-xs font-semibold rounded-xl transition"
            >
              <ArrowLeft className="w-3.5 h-3.5" /> Quay lại
            </button>
            <button
              type="button"
              onClick={() => handleConfirmOrder(selectedMethod)}
              disabled={checkingOut}
              className="flex-1 flex items-center justify-center gap-1.5 px-4 py-2.5 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-xs font-bold rounded-xl transition shadow-sm"
            >
              {checkingOut ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}
              <span>Xác nhận thành công / Hoàn tất</span>
            </button>
          </div>
        </div>
      )}

      {/* ═══ STEP 3: ORDER SUBMIT PROCESSING ════════════════════════ */}
      {step === 3 && (
        <div className="max-w-md mx-auto w-full bg-white border border-slate-200 rounded-2xl shadow-sm p-8 text-center space-y-4">
          <div className="w-12 h-12 rounded-full bg-indigo-50 flex items-center justify-center mx-auto text-indigo-500">
            <Loader2 className="w-6 h-6 animate-spin" />
          </div>
          <h3 className="text-sm font-bold text-slate-800">Đang lưu giữ đơn hàng...</h3>
          <p className="text-xs text-slate-500 leading-relaxed">
            Đang chạy `PlaceOrderUseCase` trên hệ thống Backend, ghi nhận UUID đơn hàng, đóng băng giá bán sản phẩm, trừ kho và làm sạch Redis tạm thời.
          </p>
        </div>
      )}

      {/* ── Payment Method Modal ── */}
      <AnimatePresence>
        {showPaymentModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-white rounded-2xl shadow-xl border border-slate-150 max-w-sm w-full overflow-hidden flex flex-col"
            >
              {/* Header */}
              <div className="px-5 py-4 bg-indigo-50 border-b border-indigo-100 flex items-center justify-between">
                <span className="font-bold text-slate-800 text-sm">Chọn phương thức thanh toán</span>
                <button
                  type="button"
                  onClick={() => setShowPaymentModal(false)}
                  className="p-1.5 hover:bg-indigo-100 rounded-lg text-slate-400 hover:text-slate-600 transition"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Body */}
              <div className="p-6 space-y-4">
                <p className="text-xs text-slate-500">Vui lòng lựa chọn phương thức thanh toán tại quầy POS:</p>
                <div className="grid grid-cols-2 gap-3">
                  {/* Option Cash */}
                  <button
                    type="button"
                    onClick={() => setSelectedMethod('TIỀN MẶT')}
                    className={`flex flex-col items-center justify-center p-4 rounded-xl border-2 transition-all gap-2 ${
                      selectedMethod === 'TIỀN MẶT'
                        ? 'border-indigo-650 bg-indigo-50/50 text-indigo-700'
                        : 'border-slate-200 hover:border-slate-300 text-slate-600 bg-white'
                    }`}
                  >
                    <span className="text-2xl">💵</span>
                    <span className="text-xs font-bold">TIỀN MẶT</span>
                  </button>

                  {/* Option VietQR */}
                  <button
                    type="button"
                    onClick={() => setSelectedMethod('CHUYỂN KHOẢN')}
                    className={`flex flex-col items-center justify-center p-4 rounded-xl border-2 transition-all gap-2 ${
                      selectedMethod === 'CHUYỂN KHOẢN'
                        ? 'border-indigo-650 bg-indigo-50/50 text-indigo-700'
                        : 'border-slate-200 hover:border-slate-300 text-slate-600 bg-white'
                    }`}
                  >
                    <span className="text-2xl">📱</span>
                    <span className="text-xs font-bold">CHUYỂN KHOẢN / QR CODE</span>
                  </button>
                </div>
              </div>

              {/* Footer */}
              <div className="px-5 py-3 border-t border-slate-100 bg-slate-50 flex justify-end gap-2 text-xs">
                <button
                  type="button"
                  onClick={() => setShowPaymentModal(false)}
                  className="px-4 py-2 bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 font-semibold rounded-xl transition"
                >
                  Hủy
                </button>
                <button
                  type="button"
                  onClick={handleModalConfirm}
                  className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white font-semibold rounded-xl transition"
                >
                  Xác nhận
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
