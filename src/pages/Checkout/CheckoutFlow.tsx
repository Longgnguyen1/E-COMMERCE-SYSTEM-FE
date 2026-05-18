import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { MapPin, CreditCard, Check, QrCode } from 'lucide-react';
import { orderService } from '../../api';
import { useAuthStore } from '../../store/authStore';
import { useCartStore } from '../../store/cartStore';

interface CheckoutFlowProps {
  onComplete: () => void;
  onCancel: () => void;
}

type Step = 'shipping' | 'payment' | 'confirmation';

export default function CheckoutFlow({ onComplete, onCancel }: CheckoutFlowProps) {
  const [currentStep, setCurrentStep] = useState<Step>('shipping');
  const [loading, setLoading] = useState(false);
  const [orderId, setOrderId] = useState<string | null>(null);
  const [payUrl, setPayUrl] = useState<string | null>(null);
  const { user, profile } = useAuthStore();
  const { items, getTotalAmount, clearCart } = useCartStore();
  const [shippingAddress, setShippingAddress] = useState(profile?.address || '');
  const [paymentMethod, setPaymentMethod] = useState<'MOMO' | 'COD'>('MOMO');

  const totalAmount = getTotalAmount();

  const handleShippingSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setCurrentStep('payment');
  };

  const handlePaymentSubmit = async () => {
    if (!user) return;

    setLoading(true);

    try {
      const orderPayload = {
        totalAmount,
        shippingAddress,
        paymentMethod,
        items: items.map(item => ({
          productId: item.product.id,
          quantity: item.quantity,
          price: item.product.price,
          sellerId: item.product.ownerId,
        }))
      };

      const response = await orderService.create(orderPayload);
      
      setOrderId(response.data.id || 'ORDER-' + Math.floor(Math.random() * 10000));
      
      // Setup the payUrl for VietQR if returned
      if (response.data.payUrl) {
        setPayUrl(response.data.payUrl);
      }

      setCurrentStep('confirmation');
      clearCart();
    } catch (error) {
      console.error('Error creating order:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleMoMoPayment = async () => {
    await new Promise((resolve) => setTimeout(resolve, 2000));

    if (orderId) {
      // In a real app, backend would use webhook from MoMo/VietQR.
      // Doing a dummy confirmation:
      onComplete();
    }
  };

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <motion.div
        initial={{ scale: 0.9, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        className="bg-white rounded-2xl shadow-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto"
      >
        <div className="sticky top-0 bg-white border-b border-slate-200 px-6 py-4">
          <h2 className="text-2xl font-bold text-slate-900">Checkout</h2>
          <div className="flex items-center space-x-4 mt-4">
            {['shipping', 'payment', 'confirmation'].map((step, index) => (
              <div key={step} className="flex items-center flex-1">
                <div
                  className={`flex items-center justify-center w-8 h-8 rounded-full ${
                    currentStep === step
                      ? 'bg-indigo-600 text-white'
                      : index < ['shipping', 'payment', 'confirmation'].indexOf(currentStep)
                      ? 'bg-green-600 text-white'
                      : 'bg-slate-200 text-slate-600'
                  }`}
                >
                  {index < ['shipping', 'payment', 'confirmation'].indexOf(currentStep) ? (
                    <Check className="w-5 h-5" />
                  ) : (
                    index + 1
                  )}
                </div>
                {index < 2 && (
                  <div
                    className={`flex-1 h-1 mx-2 ${
                      index < ['shipping', 'payment', 'confirmation'].indexOf(currentStep)
                        ? 'bg-green-600'
                        : 'bg-slate-200'
                    }`}
                  />
                )}
              </div>
            ))}
          </div>
        </div>

        <div className="p-6">
          <AnimatePresence mode="wait">
            {currentStep === 'shipping' && (
              <motion.div
                key="shipping"
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -20 }}
              >
                <div className="flex items-center space-x-3 mb-6">
                  <MapPin className="w-6 h-6 text-indigo-600" />
                  <h3 className="text-xl font-semibold text-slate-900">Shipping Address</h3>
                </div>

                <form onSubmit={handleShippingSubmit} className="space-y-4">
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-2">
                      Delivery Address
                    </label>
                    <textarea
                      required
                      value={shippingAddress}
                      onChange={(e) => setShippingAddress(e.target.value)}
                      rows={4}
                      className="w-full px-4 py-3 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none resize-none"
                      placeholder="Enter your full delivery address..."
                    />
                  </div>

                  <div className="bg-slate-50 rounded-lg p-4">
                    <h4 className="font-medium text-slate-900 mb-3">Order Summary</h4>
                    <div className="space-y-2">
                      {items.map((item) => (
                        <div key={item.product.id} className="flex justify-between text-sm">
                          <span className="text-slate-600">
                            {item.product.name} x {item.quantity}
                          </span>
                          <span className="font-medium text-slate-900">
                            ${(item.product.price * item.quantity).toFixed(2)}
                          </span>
                        </div>
                      ))}
                      <div className="pt-2 border-t border-slate-200 flex justify-between">
                        <span className="font-semibold text-slate-900">Total</span>
                        <span className="font-bold text-lg text-slate-900">
                          ${totalAmount.toFixed(2)}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex space-x-3 pt-4">
                    <button
                      type="button"
                      onClick={onCancel}
                      className="flex-1 px-4 py-3 border border-slate-300 text-slate-700 rounded-lg hover:bg-slate-50 transition-colors font-medium"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      className="flex-1 px-4 py-3 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition-colors font-medium"
                    >
                      Continue to Payment
                    </button>
                  </div>
                </form>
              </motion.div>
            )}

            {currentStep === 'payment' && (
              <motion.div
                key="payment"
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -20 }}
              >
                <div className="flex items-center space-x-3 mb-6">
                  <CreditCard className="w-6 h-6 text-indigo-600" />
                  <h3 className="text-xl font-semibold text-slate-900">Payment Method</h3>
                </div>

                <div className="space-y-4">
                  <div className="space-y-3">
                    <label className="flex items-center p-4 border-2 border-slate-200 rounded-lg cursor-pointer hover:border-indigo-300 transition-colors">
                      <input
                        type="radio"
                        name="payment"
                        value="MOMO"
                        checked={paymentMethod === 'MOMO'}
                        onChange={() => setPaymentMethod('MOMO')}
                        className="w-4 h-4 text-indigo-600"
                      />
                      <div className="ml-3 flex-1">
                        <div className="font-medium text-slate-900">VietQR / Banking</div>
                        <div className="text-sm text-slate-600">Scan QR Code to pay</div>
                      </div>
                    </label>

                    <label className="flex items-center p-4 border-2 border-slate-200 rounded-lg cursor-pointer hover:border-indigo-300 transition-colors">
                      <input
                        type="radio"
                        name="payment"
                        value="COD"
                        checked={paymentMethod === 'COD'}
                        onChange={() => setPaymentMethod('COD')}
                        className="w-4 h-4 text-indigo-600"
                      />
                      <div className="ml-3 flex-1">
                        <div className="font-medium text-slate-900">Cash on Delivery</div>
                        <div className="text-sm text-slate-600">Pay when you receive</div>
                      </div>
                    </label>
                  </div>

                  <div className="flex space-x-3 pt-4">
                    <button
                      onClick={() => setCurrentStep('shipping')}
                      className="flex-1 px-4 py-3 border border-slate-300 text-slate-700 rounded-lg hover:bg-slate-50 transition-colors font-medium"
                    >
                      Back
                    </button>
                    <button
                      onClick={handlePaymentSubmit}
                      disabled={loading}
                      className="flex-1 px-4 py-3 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition-colors font-medium disabled:opacity-50"
                    >
                      {loading ? 'Processing...' : 'Place Order'}
                    </button>
                  </div>
                </div>
              </motion.div>
            )}

            {currentStep === 'confirmation' && (
              <motion.div
                key="confirmation"
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.9 }}
              >
                {paymentMethod === 'MOMO' ? (
                  <div className="text-center space-y-6">
                    <div className="flex items-center space-x-3 justify-center mb-6">
                      <QrCode className="w-6 h-6 text-indigo-600" />
                      <h3 className="text-xl font-semibold text-slate-900">VietQR Payment</h3>
                    </div>

                    <div className="bg-white border-2 border-slate-200 rounded-xl p-8 inline-block">
                      {payUrl ? (
                        <div className="w-64 h-64 bg-slate-50 border border-slate-200 rounded-lg flex items-center justify-center overflow-hidden">
                          <img src={payUrl} alt="VietQR Pay URL" className="w-full h-full object-contain" />
                        </div>
                      ) : (
                        <div className="w-64 h-64 bg-gradient-to-br from-purple-100 to-indigo-100 rounded-lg flex items-center justify-center">
                          <QrCode className="w-32 h-32 text-indigo-600" />
                        </div>
                      )}
                      <p className="mt-4 text-sm text-slate-600">Scan with Banking App / MoMo to pay</p>
                      <p className="text-2xl font-bold text-slate-900 mt-2">
                        ${totalAmount.toFixed(2)}
                      </p>
                    </div>

                    <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4">
                      <p className="text-sm text-yellow-800">
                        Waiting for payment confirmation...
                      </p>
                    </div>

                    <button
                      onClick={handleMoMoPayment}
                      className="w-full px-4 py-3 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition-colors font-medium"
                    >
                      I've Completed Payment
                    </button>
                  </div>
                ) : (
                  <div className="text-center space-y-6">
                    <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto">
                      <Check className="w-8 h-8 text-green-600" />
                    </div>
                    <div>
                      <h3 className="text-2xl font-bold text-slate-900 mb-2">Order Placed!</h3>
                      <p className="text-slate-600">
                        Your order has been successfully placed. Pay when you receive your items.
                      </p>
                    </div>

                    <div className="bg-slate-50 rounded-lg p-4 text-left">
                      <div className="text-sm text-slate-600 mb-1">Order ID</div>
                      <div className="font-mono text-sm font-medium text-slate-900">{orderId}</div>
                    </div>

                    <button
                      onClick={onComplete}
                      className="w-full px-4 py-3 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition-colors font-medium"
                    >
                      View My Orders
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
