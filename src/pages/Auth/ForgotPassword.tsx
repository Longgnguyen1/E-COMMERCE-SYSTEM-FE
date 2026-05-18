import { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ShoppingBag, Mail, KeyRound, Lock, ArrowLeft, CheckCircle, ShieldCheck, RefreshCw, Eye, EyeOff } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import authService from '../../api/authService';
import toast from 'react-hot-toast';

// ============================================================
// Forgot Password — Enhanced 3-step OTP flow
// Step 1: Enter email → backend sends OTP via Gmail SMTP (Redis TTL)
// Step 2: Enter 6-digit OTP code in individual boxes + countdown resend
// Step 3: Enter new password → reset → success screen
// ============================================================

type Step = 'email' | 'otp' | 'reset' | 'success';

// ── Individual 6-box OTP Input ────────────────────────────────
interface OtpInputProps {
  value: string;
  onChange: (val: string) => void;
  shake: boolean;
}

function OtpBoxInput({ value, onChange, shake }: OtpInputProps) {
  const digits = value.padEnd(6, '').split('');
  const inputRefs = useRef<(HTMLInputElement | null)[]>([]);

  const handleChange = (index: number, char: string) => {
    const d = char.replace(/\D/g, '').slice(-1);
    if (!d) return;
    const next = digits.map((v, i) => (i === index ? d : v)).join('').trimEnd();
    onChange(next.slice(0, 6));
    // Auto-focus next box
    if (index < 5) inputRefs.current[index + 1]?.focus();
  };

  const handleKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace') {
      e.preventDefault();
      const next = digits.map((v, i) => (i === index ? '' : v)).join('').trimEnd();
      onChange(next.slice(0, index) || next);
      if (index > 0) inputRefs.current[index - 1]?.focus();
    }
  };

  const handlePaste = (e: React.ClipboardEvent) => {
    e.preventDefault();
    const pasted = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6);
    onChange(pasted);
    inputRefs.current[Math.min(pasted.length, 5)]?.focus();
  };

  return (
    <motion.div
      animate={shake ? { x: [-8, 8, -6, 6, -4, 4, 0] } : { x: 0 }}
      transition={{ duration: 0.4 }}
      className="flex gap-2.5 justify-center"
    >
      {Array.from({ length: 6 }).map((_, i) => (
        <input
          key={i}
          ref={(el) => { inputRefs.current[i] = el; }}
          type="text"
          inputMode="numeric"
          maxLength={1}
          value={digits[i] || ''}
          onChange={(e) => handleChange(i, e.target.value)}
          onKeyDown={(e) => handleKeyDown(i, e)}
          onPaste={handlePaste}
          onFocus={(e) => e.target.select()}
          className={`w-11 h-13 text-center text-xl font-bold rounded-xl border-2 transition-all duration-150 focus:outline-none bg-white ${
            digits[i]
              ? 'border-indigo-500 text-indigo-700 shadow-sm shadow-indigo-100'
              : 'border-slate-200 text-slate-800 focus:border-indigo-400'
          }`}
          style={{ height: '3.25rem' }}
        />
      ))}
    </motion.div>
  );
}

// ── Countdown Hook ────────────────────────────────────────────
function useCountdown(initial: number) {
  const [seconds, setSeconds] = useState(initial);
  const [running, setRunning] = useState(false);

  useEffect(() => {
    if (!running) return;
    if (seconds <= 0) { setRunning(false); return; }
    const t = setTimeout(() => setSeconds((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [seconds, running]);

  const start = () => { setSeconds(initial); setRunning(true); };

  return { seconds, canResend: seconds <= 0 && !running, start };
}

// ── Main Component ────────────────────────────────────────────
export default function ForgotPassword() {
  const [step, setStep] = useState<Step>('email');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [email, setEmail] = useState('');
  const [otp, setOtp] = useState('');
  const [otpShake, setOtpShake] = useState(false);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  const { seconds, canResend, start: startCountdown } = useCountdown(60);
  const navigate = useNavigate();

  const steps: Step[] = ['email', 'otp', 'reset'];

  // Step 1: Request OTP
  const handleSendOtp = async (e?: React.FormEvent) => {
    e?.preventDefault();
    setError('');
    setLoading(true);
    try {
      await authService.forgotPassword({ email });
      toast.success('OTP sent to your email! Check your inbox.');
      setStep('otp');
      startCountdown();
    } catch (err: any) {
      setError(
        err.response?.data?.message ||
        err.response?.data?.error ||
        'Failed to send OTP. Please check your email.'
      );
    } finally {
      setLoading(false);
    }
  };

  // Step 2: Verify OTP
  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (otp.length < 6) {
      setError('Please enter the full 6-digit code.');
      setOtpShake(true);
      setTimeout(() => setOtpShake(false), 500);
      return;
    }
    setError('');
    setLoading(true);
    try {
      await authService.verifyOtp({ email, otp });
      toast.success('OTP verified! 🎉');
      setStep('reset');
    } catch (err: any) {
      setError(
        err.response?.data?.message ||
        err.response?.data?.error ||
        'Invalid OTP code. Please try again.'
      );
      setOtpShake(true);
      setTimeout(() => setOtpShake(false), 500);
    } finally {
      setLoading(false);
    }
  };

  // Step 3: Reset Password
  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (newPassword !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    if (newPassword.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }
    setLoading(true);
    try {
      await authService.resetPassword({ email, otp, newPassword });
      toast.success('Password reset successfully! 🎉');
      setStep('success');
    } catch (err: any) {
      setError(
        err.response?.data?.message ||
        err.response?.data?.error ||
        'Failed to reset password.'
      );
    } finally {
      setLoading(false);
    }
  };

  // Shared error block
  const ErrorBlock = () =>
    error ? (
      <motion.div
        initial={{ opacity: 0, y: -4 }}
        animate={{ opacity: 1, y: 0 }}
        className="flex items-start gap-2.5 p-3.5 bg-red-50 border border-red-100 rounded-xl"
      >
        <div className="w-1.5 h-1.5 rounded-full bg-red-500 mt-1.5 flex-shrink-0" />
        <p className="text-sm text-red-700">{error}</p>
      </motion.div>
    ) : null;

  return (
    <div className="min-h-screen flex items-center justify-center px-6 py-12 bg-surface-50">
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35 }}
        className="w-full max-w-md"
      >
        {/* Logo */}
        <div className="flex items-center gap-2 mb-10">
          <div className="w-9 h-9 bg-brand-600 rounded-xl flex items-center justify-center">
            <ShoppingBag className="w-4 h-4 text-white" />
          </div>
          <span className="text-lg font-bold text-slate-900">MarketHub</span>
        </div>

        {/* Step indicators */}
        {step !== 'success' && (
          <div className="flex items-center gap-2 mb-8">
            {steps.map((s, i) => {
              const stepIdx = steps.indexOf(step);
              const isDone = stepIdx > i;
              const isActive = step === s;
              return (
                <div key={s} className="flex items-center gap-2 flex-1">
                  <motion.div
                    animate={{ scale: isActive ? 1.1 : 1 }}
                    className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold transition-all ${
                      isActive
                        ? 'bg-indigo-600 text-white shadow-md shadow-indigo-200'
                        : isDone
                        ? 'bg-emerald-500 text-white'
                        : 'bg-slate-200 text-slate-500'
                    }`}
                  >
                    {isDone ? <CheckCircle className="w-4 h-4" /> : i + 1}
                  </motion.div>
                  {i < 2 && (
                    <div
                      className={`flex-1 h-0.5 rounded transition-colors duration-500 ${
                        isDone ? 'bg-emerald-500' : 'bg-slate-200'
                      }`}
                    />
                  )}
                </div>
              );
            })}
          </div>
        )}

        <div className="card p-8 shadow-soft">
          <AnimatePresence mode="wait">

            {/* ── Step 1: Email ──────────────────────────── */}
            {step === 'email' && (
              <motion.div
                key="email"
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -20 }}
                transition={{ duration: 0.2 }}
              >
                <div className="mb-6">
                  <div className="w-12 h-12 bg-indigo-50 rounded-2xl flex items-center justify-center mb-4">
                    <Mail className="w-6 h-6 text-indigo-500" />
                  </div>
                  <h1 className="text-2xl font-bold text-slate-900 mb-1">Forgot password?</h1>
                  <p className="text-slate-500 text-sm">
                    Enter your email and we'll send you a 6-digit OTP code.
                  </p>
                </div>
                <form onSubmit={handleSendOtp} className="space-y-5">
                  <ErrorBlock />
                  <div className="space-y-1.5">
                    <label className="block text-sm font-medium text-slate-700">Email Address</label>
                    <div className="relative">
                      <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
                      <input
                        id="forgot-email"
                        type="email"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        className="input-field pl-10"
                        placeholder="you@example.com"
                      />
                    </div>
                  </div>
                  <motion.button
                    type="submit"
                    whileHover={{ scale: 1.01 }}
                    whileTap={{ scale: 0.99 }}
                    disabled={loading}
                    className="btn-primary w-full py-3 text-sm"
                  >
                    {loading ? (
                      <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                    ) : (
                      'Send OTP Code'
                    )}
                  </motion.button>
                </form>
              </motion.div>
            )}

            {/* ── Step 2: OTP boxes + countdown ─────────── */}
            {step === 'otp' && (
              <motion.div
                key="otp"
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -20 }}
                transition={{ duration: 0.2 }}
              >
                <div className="mb-6">
                  <div className="w-12 h-12 bg-indigo-50 rounded-2xl flex items-center justify-center mb-4">
                    <KeyRound className="w-6 h-6 text-indigo-500" />
                  </div>
                  <h1 className="text-2xl font-bold text-slate-900 mb-1">Enter OTP</h1>
                  <p className="text-slate-500 text-sm">
                    We sent a 6-digit code to{' '}
                    <span className="font-semibold text-slate-700">{email}</span>
                  </p>
                </div>
                <form onSubmit={handleVerifyOtp} className="space-y-5">
                  <ErrorBlock />

                  {/* 6-box OTP input */}
                  <OtpBoxInput value={otp} onChange={setOtp} shake={otpShake} />

                  <motion.button
                    type="submit"
                    whileHover={{ scale: 1.01 }}
                    whileTap={{ scale: 0.99 }}
                    disabled={loading || otp.length < 6}
                    className="btn-primary w-full py-3 text-sm"
                  >
                    {loading ? (
                      <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                    ) : (
                      'Verify Code'
                    )}
                  </motion.button>

                  {/* Countdown resend */}
                  <div className="text-center">
                    {canResend ? (
                      <button
                        type="button"
                        onClick={() => { setOtp(''); handleSendOtp(); }}
                        className="inline-flex items-center gap-1.5 text-sm text-indigo-600 hover:text-indigo-700 font-medium transition-colors"
                      >
                        <RefreshCw className="w-3.5 h-3.5" />
                        Resend OTP
                      </button>
                    ) : (
                      <p className="text-sm text-slate-400">
                        Resend in{' '}
                        <span className="font-semibold text-slate-600 tabular-nums">
                          0:{String(seconds).padStart(2, '0')}
                        </span>
                      </p>
                    )}
                  </div>
                </form>
              </motion.div>
            )}

            {/* ── Step 3: New password ───────────────────── */}
            {step === 'reset' && (
              <motion.div
                key="reset"
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -20 }}
                transition={{ duration: 0.2 }}
              >
                <div className="mb-6">
                  <div className="w-12 h-12 bg-indigo-50 rounded-2xl flex items-center justify-center mb-4">
                    <Lock className="w-6 h-6 text-indigo-500" />
                  </div>
                  <h1 className="text-2xl font-bold text-slate-900 mb-1">New Password</h1>
                  <p className="text-slate-500 text-sm">Choose a strong password for your account.</p>
                </div>
                <form onSubmit={handleResetPassword} className="space-y-5">
                  <ErrorBlock />
                  <div className="space-y-1.5">
                    <label className="block text-sm font-medium text-slate-700">New Password</label>
                    <div className="relative">
                      <input
                        id="new-password"
                        type={showPass ? 'text' : 'password'}
                        required
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        className="input-field pr-10"
                        placeholder="••••••••"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPass((v) => !v)}
                        className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                      >
                        {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>
                  <div className="space-y-1.5">
                    <label className="block text-sm font-medium text-slate-700">Confirm Password</label>
                    <div className="relative">
                      <input
                        id="confirm-password"
                        type={showConfirm ? 'text' : 'password'}
                        required
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        className="input-field pr-10"
                        placeholder="••••••••"
                      />
                      <button
                        type="button"
                        onClick={() => setShowConfirm((v) => !v)}
                        className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                      >
                        {showConfirm ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>
                  {/* Password match indicator */}
                  {confirmPassword && (
                    <p className={`text-xs flex items-center gap-1.5 ${newPassword === confirmPassword ? 'text-emerald-600' : 'text-red-500'}`}>
                      <CheckCircle className="w-3.5 h-3.5" />
                      {newPassword === confirmPassword ? 'Passwords match' : 'Passwords do not match'}
                    </p>
                  )}
                  <motion.button
                    type="submit"
                    whileHover={{ scale: 1.01 }}
                    whileTap={{ scale: 0.99 }}
                    disabled={loading}
                    className="btn-primary w-full py-3 text-sm"
                  >
                    {loading ? (
                      <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                    ) : (
                      'Reset Password'
                    )}
                  </motion.button>
                </form>
              </motion.div>
            )}

            {/* ── Step 4: Success ────────────────────────── */}
            {step === 'success' && (
              <motion.div
                key="success"
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ type: 'spring', stiffness: 300, damping: 25 }}
                className="text-center py-4"
              >
                <motion.div
                  initial={{ scale: 0 }}
                  animate={{ scale: 1 }}
                  transition={{ type: 'spring', stiffness: 400, damping: 20, delay: 0.1 }}
                  className="w-16 h-16 bg-emerald-100 rounded-full flex items-center justify-center mx-auto mb-4"
                >
                  <ShieldCheck className="w-8 h-8 text-emerald-600" />
                </motion.div>
                <h2 className="text-2xl font-bold text-slate-900 mb-2">Password Reset!</h2>
                <p className="text-slate-500 text-sm mb-6">
                  Your password has been reset. You can now log in with your new password.
                </p>
                <motion.button
                  whileHover={{ scale: 1.01 }}
                  whileTap={{ scale: 0.99 }}
                  onClick={() => navigate('/login')}
                  className="btn-primary w-full py-3 text-sm"
                >
                  Back to Login
                </motion.button>
              </motion.div>
            )}

          </AnimatePresence>
        </div>

        <Link
          to="/login"
          className="mt-6 flex items-center justify-center gap-2 text-sm text-slate-500 hover:text-slate-700 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Sign in
        </Link>
      </motion.div>
    </div>
  );
}
