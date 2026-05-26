import { useState, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { MapPin, CreditCard, Check, QrCode, ShoppingBag, Search, UserCheck, X, Tag } from 'lucide-react';
import { orderService, customerService } from '../../api';
import { useAuthStore } from '../../store/authStore';
import { useCartStore } from '../../store/cartStore';
import type { CartItem, Customer, CustomerType } from '../../types';
import toast from 'react-hot-toast';

// ── VietQR fixed bank credentials ──────────────────────────────
const QR_BANK_ID   = 'MB';
const QR_ACCOUNT   = '0362720865';
const QR_NAME      = 'NGUYEN XUAN LONG';

function buildVietQrUrl(amount: number, orderId: string): string {
  const encodedName = encodeURIComponent(QR_NAME);
  const encodedDesc = encodeURIComponent(`DH${orderId.substring(0, 8).toUpperCase()}`);
  return `https://img.vietqr.io/image/${QR_BANK_ID}-${QR_ACCOUNT}-compact.png?amount=${Math.round(amount)}&addInfo=${encodedDesc}&accountName=${encodedName}`;
}

// ── Customer type label map ─────────────────────────────────────
const CUSTOMER_TYPE_LABEL: Record<CustomerType, string> = {
  NORMAL:   'Thường',
  LOYAL:    'Thân thiết',
  SILVER:   'Bạc',
  GOLD:     'Vàng',
  VIP:      'VIP',
  PLATINUM: 'Bạch kim',
  DIAMOND:  'Kim cương',
};

// ── Customer type badge colour ──────────────────────────────────
const CUSTOMER_TYPE_COLOR: Record<CustomerType, string> = {
  NORMAL:   'bg-slate-100 text-slate-600',
  LOYAL:    'bg-blue-100 text-blue-700',
  SILVER:   'bg-gray-200 text-gray-700',
  GOLD:     'bg-amber-100 text-amber-700',
  VIP:      'bg-purple-100 text-purple-700',
  PLATINUM: 'bg-indigo-100 text-indigo-700',
  DIAMOND:  'bg-cyan-100 text-cyan-700',
};

interface CheckoutFlowProps {
  onComplete: () => void;
  onCancel: () => void;
  /** Optional: bypass cart and check out a single item directly (Buy Now) */
  buyNowItem?: CartItem;
}

type Step = 'shipping' | 'payment' | 'confirmation';

export default function CheckoutFlow({ onComplete, onCancel, buyNowItem }: CheckoutFlowProps) {
  const [currentStep, setCurrentStep] = useState<Step>('shipping');
  const [loading, setLoading] = useState(false);
  const [orderId, setOrderId] = useState<string | null>(null);
  const [vietQrUrl, setVietQrUrl] = useState<string | null>(null);

  const { user, profile } = useAuthStore();
  const cart = useCartStore();
  const [shippingAddress, setShippingAddress] = useState(profile?.address || '');
  const [paymentMethod, setPaymentMethod] = useState<'VIETQR' | 'COD'>('VIETQR');

  // ── CRM customer state ──────────────────────────────────────
  const [customerPhone, setCustomerPhone] = useState('');
  const [customer, setCustomer] = useState<Customer | null>(null);
  const [customerSearching, setCustomerSearching] = useState(false);
  const searchDebounce = useRef<ReturnType<typeof setTimeout> | null>(null);

  // If buyNowItem is supplied, use it alone; otherwise use full cart
  const checkoutItems: CartItem[] = buyNowItem ? [buyNowItem] : cart.items;

  // Base subtotal before discount
  const subtotal = checkoutItems.reduce(
    (sum, i) => sum + i.product.price * i.quantity, 0
  );

  // Apply CRM discount if a customer is found
  const discountPct = customer?.discountPercentage ?? 0;
  const discountAmount = Math.round(subtotal * discountPct / 100);
  const totalAmount = subtotal - discountAmount;

  // ── Phone search handler (debounced) ───────────────────────
  const handlePhoneChange = (value: string) => {
    setCustomerPhone(value);
    setCustomer(null);

    if (searchDebounce.current) clearTimeout(searchDebounce.current);

    const trimmed = value.trim();
    // Trigger search when we have a plausibly complete phone number (≥9 digits)
    if (trimmed.length < 9) return;

    searchDebounce.current = setTimeout(async () => {
      setCustomerSearching(true);
      try {
        const res = await customerService.searchByPhone(trimmed);
        setCustomer(res.data);
      } catch {
        // 404 / not found — no customer, silently clear
        setCustomer(null);
      } finally {
        setCustomerSearching(false);
      }
    }, 500);
  };

  const clearCustomer = () => {
    setCustomer(null);
    setCustomerPhone('');
  };

  const handleShippingSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!shippingAddress.trim()) return;
    setCurrentStep('payment');
  };

  const handlePlaceOrder = async () => {
    if (!user) return;
    setLoading(true);
    try {
      const payload = {
        totalAmount,
        shippingAddress,
        paymentMethod,
        customerId: customer?.id ?? null,
        discountPercentage: discountPct,
        items: checkoutItems.map((i) => ({
          productId: i.product.id,
          quantity: i.quantity,
          price: i.product.price,
          sellerId: i.product.ownerId,
        })),
      };

      const res = await orderService.create(payload);
      const newOrderId = res.data.id ?? `ORD-${Date.now()}`;
      setOrderId(newOrderId);

      if (paymentMethod === 'VIETQR') {
        // Use the discounted totalAmount for QR generation
        setVietQrUrl(buildVietQrUrl(totalAmount, newOrderId));
      }

      // Clear cart only when not buying directly
      if (!buyNowItem) cart.clearCart();
      setCurrentStep('confirmation');
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Failed to place order. Please try again.');
      console.error('[CheckoutFlow]', err);
    } finally {
      setLoading(false);
    }
  };

  const steps: Step[] = ['shipping', 'payment', 'confirmation'];
  const stepIdx = steps.indexOf(currentStep);

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <motion.div
        initial={{ scale: 0.93, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        className="bg-white rounded-2xl shadow-2xl max-w-2xl w-full max-h-[92vh] overflow-y-auto"
      >
        {/* ── Header + Step indicator ─── */}
        <div className="sticky top-0 bg-white border-b border-slate-100 px-6 py-4 z-10">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-xl font-bold text-slate-900">Lập hóa đơn POS</h2>
            {buyNowItem && (
              <span className="text-xs bg-amber-100 text-amber-700 font-semibold px-2.5 py-1 rounded-full flex items-center gap-1">
                <ShoppingBag className="w-3 h-3" /> Lên đơn nhanh
              </span>
            )}
          </div>
          <div className="flex items-center">
            {steps.map((s, i) => (
              <div key={s} className="flex items-center flex-1">
                <div className={`flex items-center justify-center w-7 h-7 rounded-full text-xs font-bold transition-colors ${
                  i < stepIdx ? 'bg-green-500 text-white' :
                  i === stepIdx ? 'bg-indigo-600 text-white' :
                  'bg-slate-200 text-slate-500'
                }`}>
                  {i < stepIdx ? <Check className="w-4 h-4" /> : i + 1}
                </div>
                {i < 2 && <div className={`flex-1 h-0.5 mx-2 transition-colors ${i < stepIdx ? 'bg-green-400' : 'bg-slate-200'}`} />}
              </div>
            ))}
          </div>
        </div>

        <div className="p-6">
          <AnimatePresence mode="wait">

            {/* ── Step 1: Shipping ── */}
            {currentStep === 'shipping' && (
              <motion.div key="shipping" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }}>
                <div className="flex items-center gap-2 mb-5">
                  <MapPin className="w-5 h-5 text-indigo-600" />
                  <h3 className="text-lg font-semibold text-slate-900">Thông tin giao hàng</h3>
                </div>

                <form onSubmit={handleShippingSubmit} className="space-y-4">

                  {/* ── CRM Phone Search ── */}
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1.5">
                      Tìm kiếm khách hàng (SĐT)
                      <span className="ml-1.5 text-xs font-normal text-slate-400">— tuỳ chọn</span>
                    </label>
                    <div className="relative">
                      <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                      <input
                        id="crm-phone-search"
                        type="tel"
                        value={customerPhone}
                        onChange={e => handlePhoneChange(e.target.value)}
                        placeholder="Nhập số điện thoại khách hàng..."
                        className="w-full pl-9 pr-10 py-2.5 border border-slate-300 rounded-xl focus:ring-2 focus:ring-indigo-500 outline-none text-sm"
                        autoComplete="off"
                      />
                      {(customerPhone || customer) && (
                        <button
                          type="button"
                          onClick={clearCustomer}
                          className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 transition"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      )}
                    </div>

                    {/* Customer result card */}
                    <AnimatePresence>
                      {customerSearching && (
                        <motion.div
                          key="searching"
                          initial={{ opacity: 0, y: -4 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0 }}
                          className="mt-2 text-xs text-slate-400 flex items-center gap-1.5"
                        >
                          <span className="inline-block w-3 h-3 border-2 border-indigo-400 border-t-transparent rounded-full animate-spin" />
                          Đang tra cứu khách hàng...
                        </motion.div>
                      )}

                      {customer && !customerSearching && (
                        <motion.div
                          key="customer-card"
                          initial={{ opacity: 0, y: -6 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0 }}
                          className="mt-2 flex items-start gap-3 bg-indigo-50 border border-indigo-200 rounded-xl px-4 py-3"
                        >
                          <UserCheck className="w-5 h-5 text-indigo-600 flex-shrink-0 mt-0.5" />
                          <div className="flex-1 min-w-0">
                            <p className="text-sm font-bold text-slate-900 truncate">
                              Khách hàng: {customer.fullName}
                            </p>
                            <div className="flex flex-wrap items-center gap-2 mt-1">
                              <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold ${CUSTOMER_TYPE_COLOR[customer.customerType]}`}>
                                Hạng {CUSTOMER_TYPE_LABEL[customer.customerType]}
                              </span>
                              {customer.discountPercentage > 0 && (
                                <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full">
                                  <Tag className="w-3 h-3" />
                                  Giảm giá mặc định: {customer.discountPercentage}%
                                </span>
                              )}
                            </div>
                          </div>
                        </motion.div>
                      )}

                      {customerPhone.trim().length >= 9 && !customer && !customerSearching && (
                        <motion.p
                          key="not-found"
                          initial={{ opacity: 0 }}
                          animate={{ opacity: 1 }}
                          exit={{ opacity: 0 }}
                          className="mt-1.5 text-xs text-amber-600"
                        >
                          Không tìm thấy khách hàng — áp dụng giá bán lẻ thông thường.
                        </motion.p>
                      )}
                    </AnimatePresence>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1.5">Địa chỉ giao hàng</label>
                    <textarea
                      required value={shippingAddress}
                      onChange={(e) => setShippingAddress(e.target.value)}
                      rows={3}
                      className="w-full px-4 py-3 border border-slate-300 rounded-xl focus:ring-2 focus:ring-indigo-500 outline-none resize-none text-sm"
                      placeholder="Nhập địa chỉ giao hàng đầy đủ..."
                    />
                  </div>

                  <div className="bg-slate-50 rounded-xl p-4 border border-slate-100">
                    <h4 className="font-semibold text-slate-800 text-sm mb-3">Chi tiết hóa đơn</h4>
                    <div className="space-y-2">
                      {checkoutItems.map((item) => (
                        <div key={item.product.id} className="flex justify-between text-sm">
                          <span className="text-slate-600 truncate mr-2">{item.product.name} × {item.quantity}</span>
                          <span className="font-medium text-slate-900 flex-shrink-0">
                            {(item.product.price * item.quantity).toLocaleString('vi-VN')}đ
                          </span>
                        </div>
                      ))}

                      {/* Discount row — only shown when customer with discount is found */}
                      {discountPct > 0 && (
                        <div className="flex justify-between text-sm text-emerald-700">
                          <span className="font-medium">Chiết khấu KH ({discountPct}%)</span>
                          <span className="font-semibold">- {discountAmount.toLocaleString('vi-VN')}đ</span>
                        </div>
                      )}

                      <div className="pt-2 border-t border-slate-200 flex justify-between font-bold text-slate-900">
                        <span>Tổng cộng</span>
                        <span>{totalAmount.toLocaleString('vi-VN')}đ</span>
                      </div>
                    </div>
                  </div>

                  <div className="flex gap-3 pt-2">
                    <button type="button" onClick={onCancel} className="flex-1 py-3 border border-slate-300 text-slate-700 rounded-xl hover:bg-slate-50 transition font-medium text-sm">Hủy</button>
                    <button type="submit" className="flex-1 py-3 bg-indigo-600 text-white rounded-xl hover:bg-indigo-700 transition font-medium text-sm">Tiếp tục thanh toán →</button>
                  </div>
                </form>
              </motion.div>
            )}

            {/* ── Step 2: Payment ── */}
            {currentStep === 'payment' && (
              <motion.div key="payment" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }}>
                <div className="flex items-center gap-2 mb-5">
                  <CreditCard className="w-5 h-5 text-indigo-600" />
                  <h3 className="text-lg font-semibold text-slate-900">Phương thức thanh toán</h3>
                </div>

                {/* Customer recap on payment step */}
                {customer && (
                  <div className="mb-4 flex items-center gap-2 bg-indigo-50 border border-indigo-200 rounded-xl px-4 py-2.5 text-sm">
                    <UserCheck className="w-4 h-4 text-indigo-600 flex-shrink-0" />
                    <span className="font-semibold text-slate-800">{customer.fullName}</span>
                    <span className={`ml-1 px-2 py-0.5 rounded-full text-[10px] font-bold ${CUSTOMER_TYPE_COLOR[customer.customerType]}`}>
                      {CUSTOMER_TYPE_LABEL[customer.customerType]}
                    </span>
                    {discountPct > 0 && (
                      <span className="ml-auto text-xs font-bold text-emerald-700">
                        Giảm {discountPct}% — Còn: {totalAmount.toLocaleString('vi-VN')}đ
                      </span>
                    )}
                  </div>
                )}

                <div className="space-y-3 mb-6">
                  {([
                    { value: 'VIETQR', label: 'VietQR / Chuyển khoản', sub: 'Quét mã QR — MB Bank 0362720865' },
                    { value: 'COD',    label: 'Thanh toán khi nhận hàng (COD)', sub: 'Trả tiền khi nhận được hàng' },
                  ] as const).map(({ value, label, sub }) => (
                    <label key={value} className={`flex items-center p-4 border-2 rounded-xl cursor-pointer transition-colors ${paymentMethod === value ? 'border-indigo-500 bg-indigo-50' : 'border-slate-200 hover:border-slate-300'}`}>
                      <input type="radio" name="payment" value={value} checked={paymentMethod === value} onChange={() => setPaymentMethod(value)} className="w-4 h-4 text-indigo-600" />
                      <div className="ml-3">
                        <div className="font-medium text-slate-900 text-sm">{label}</div>
                        <div className="text-xs text-slate-500">{sub}</div>
                      </div>
                    </label>
                  ))}
                </div>

                <div className="flex gap-3">
                  <button onClick={() => setCurrentStep('shipping')} className="flex-1 py-3 border border-slate-300 text-slate-700 rounded-xl hover:bg-slate-50 transition font-medium text-sm">Quay lại</button>
                  <button onClick={handlePlaceOrder} disabled={loading} className="flex-1 py-3 bg-indigo-600 text-white rounded-xl hover:bg-indigo-700 disabled:opacity-60 transition font-medium text-sm">
                    {loading ? 'Đang xử lý...' : 'Xuất hóa đơn 🧾'}
                  </button>
                </div>
              </motion.div>
            )}

            {/* ── Step 3: Confirmation ── */}
            {currentStep === 'confirmation' && (
              <motion.div key="confirmation" initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }}>
                {paymentMethod === 'VIETQR' ? (
                  <div className="text-center space-y-5">
                    <div className="flex items-center justify-center gap-2">
                      <QrCode className="w-5 h-5 text-indigo-600" />
                      <h3 className="text-lg font-bold text-slate-900">Màn hình quét mã thanh toán tại quầy</h3>
                    </div>

                    <div className="inline-block bg-white border-2 border-slate-200 rounded-2xl p-5 shadow-sm">
                      {vietQrUrl ? (
                        <img src={vietQrUrl} alt="VietQR Payment" className="w-56 h-56 object-contain mx-auto" />
                      ) : (
                        <div className="w-56 h-56 bg-slate-100 rounded-xl flex items-center justify-center">
                          <QrCode className="w-20 h-20 text-slate-400" />
                        </div>
                      )}
                      <div className="mt-3 space-y-0.5 text-sm text-slate-600">
                        {discountPct > 0 && (
                          <p className="text-xs text-slate-400 line-through">{subtotal.toLocaleString('vi-VN')}đ</p>
                        )}
                        <p className="font-bold text-slate-900 text-base">{totalAmount.toLocaleString('vi-VN')}đ</p>
                        {discountPct > 0 && (
                          <p className="text-xs text-emerald-600 font-semibold">Đã áp dụng chiết khấu {discountPct}%</p>
                        )}
                        <p>MB Bank · {QR_ACCOUNT}</p>
                        <p className="font-medium text-slate-700">{QR_NAME}</p>
                        {orderId && <p className="text-xs text-slate-400 font-mono">Ref: DH{orderId.substring(0, 8).toUpperCase()}</p>}
                      </div>
                    </div>

                    <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 text-sm text-amber-800 text-left">
                      <p className="font-semibold mb-1">Hướng dẫn:</p>
                      <ol className="list-decimal list-inside space-y-0.5 text-xs">
                        <li>Mở ứng dụng ngân hàng hoặc ví điện tử</li>
                        <li>Chọn "Quét QR" và quét mã trên</li>
                        <li>Kiểm tra thông tin và xác nhận</li>
                      </ol>
                    </div>

                    <button onClick={onComplete} className="w-full py-3 bg-indigo-600 text-white rounded-xl hover:bg-indigo-700 transition font-semibold text-sm">
                      Tôi đã thanh toán xong ✔ — Xem hóa đơn
                    </button>
                  </div>
                ) : (
                  <div className="text-center space-y-5">
                    <div className="w-14 h-14 bg-green-100 rounded-full flex items-center justify-center mx-auto">
                      <Check className="w-7 h-7 text-green-600" />
                    </div>
                    <div>
                      <h3 className="text-2xl font-bold text-slate-900 mb-1">Hóa đơn đã được tạo!</h3>
                      <p className="text-slate-500 text-sm">Hàng sẽ được giao đến địa chỉ bạn. Thanh toán khi nhận hàng.</p>
                    </div>
                    {orderId && (
                      <div className="bg-slate-50 rounded-xl p-4 text-left border border-slate-100">
                        <div className="text-xs text-slate-500 mb-0.5">Mã hóa đơn</div>
                        <div className="font-mono text-sm font-semibold text-slate-900">{orderId}</div>
                        {discountPct > 0 && (
                          <div className="mt-2 text-xs text-emerald-600 font-semibold">
                            Chiết khấu KH {discountPct}% đã áp dụng — Tiết kiệm {discountAmount.toLocaleString('vi-VN')}đ
                          </div>
                        )}
                      </div>
                    )}
                    <button onClick={onComplete} className="w-full py-3 bg-indigo-600 text-white rounded-xl hover:bg-indigo-700 transition font-semibold text-sm">
                      Xem danh sách hóa đơn →
                    </button>
                  </div>
                )}
              </motion.div>
            )}

          </AnimatePresence>
        </div>
      </motion.div>
    </div>
  );
}
