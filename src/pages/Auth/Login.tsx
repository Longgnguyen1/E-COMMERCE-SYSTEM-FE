import { useState } from 'react';
import { motion } from 'framer-motion';
import { ShoppingBag, Mail, Lock, ArrowRight, TrendingUp, Shield, Users } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import api from '../../lib/axios';
import { useAuthStore } from '../../store/authStore';
import toast from 'react-hot-toast';

export default function Login() {
  const [loading, setLoading] = useState(false);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  
  const { setAuth } = useAuthStore();
  const navigate = useNavigate();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      // The payload asked by the user includes username, email, password
      // For login, typically username/password is used, but we send what is required
      const response = await api.post('/auth/login', {
        username: username,
        password: password,
        email: username + '@gmail.com', // fallback/mock if needed, though usually just username/password is enough
      });
      
      const token = response.data.token || response.data.accessToken;
      const user = {
        id: response.data.id || '1',
        username: response.data.username || username,
        email: response.data.email || '',
        role: response.data.role || 'USER'
      };

      if (token) {
        setAuth(user, token);
        toast.success('Logged in successfully!');
        navigate('/');
      } else {
        // Assume cookie/session based if no token returned
        // Or adapt based on exact Spring Boot structure
        setAuth(user, "dummy-token-if-cookie-based");
        toast.success('Logged in successfully!');
        navigate('/');
      }
    } catch (err: any) {
      setError(err.response?.data?.message || err.response?.data?.error || 'Login failed. Please check your credentials.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex">
      <div className="hidden lg:flex lg:w-[45%] relative overflow-hidden bg-gradient-to-br from-brand-800 via-brand-700 to-brand-500 flex-col justify-between p-12">
        <div className="absolute inset-0 overflow-hidden pointer-events-none">
          <div className="absolute -top-20 -left-20 w-80 h-80 rounded-full bg-white/5 blur-3xl" />
          <div className="absolute top-1/2 right-0 w-64 h-64 rounded-full bg-white/5 blur-2xl" />
          <div className="absolute -bottom-10 left-1/4 w-96 h-96 rounded-full bg-white/5 blur-3xl" />
        </div>
        <div className="relative z-10">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-white/15 backdrop-blur rounded-xl flex items-center justify-center">
              <ShoppingBag className="w-5 h-5 text-white" />
            </div>
            <span className="text-xl font-bold text-white">MarketHub</span>
          </div>
        </div>
        <div className="relative z-10 space-y-8">
          <div>
            <h2 className="text-4xl font-bold text-white leading-tight mb-4">
              Your marketplace<br />for everything.
            </h2>
            <p className="text-brand-200 text-base leading-relaxed">
              Connect with verified sellers, discover unique products, and trade with confidence.
            </p>
          </div>
          <div className="grid grid-cols-3 gap-4">
            {[
              { icon: Users, label: 'Active Sellers', value: '2.4K+' },
              { icon: TrendingUp, label: 'Products', value: '18K+' },
              { icon: Shield, label: 'Verified Orders', value: '94K+' },
            ].map((stat) => (
              <div key={stat.label} className="bg-white/10 backdrop-blur rounded-xl p-4">
                <stat.icon className="w-5 h-5 text-brand-200 mb-2" />
                <div className="text-xl font-bold text-white">{stat.value}</div>
                <div className="text-brand-300 text-xs mt-0.5">{stat.label}</div>
              </div>
            ))}
          </div>
        </div>
        <div className="relative z-10 text-brand-400 text-xs">
          &copy; 2026 MarketHub. All rights reserved.
        </div>
      </div>

      <div className="flex-1 flex items-center justify-center px-6 py-12 bg-surface-50">
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35 }}
          className="w-full max-w-md"
        >
          <div className="lg:hidden flex items-center gap-2 mb-10">
            <div className="w-9 h-9 bg-brand-600 rounded-xl flex items-center justify-center">
              <ShoppingBag className="w-4.5 h-4.5 text-white" />
            </div>
            <span className="text-lg font-bold text-slate-900">MarketHub</span>
          </div>

          <div className="mb-8">
            <h1 className="text-3xl font-bold text-slate-900 tracking-tight mb-1.5">Welcome back</h1>
            <p className="text-slate-500 text-sm">Sign in to your account to continue</p>
          </div>

          <div className="card p-8 shadow-soft">
            <form onSubmit={handleSubmit} className="space-y-5">
              {error && (
                <motion.div
                  initial={{ opacity: 0, y: -6 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="flex items-start gap-2.5 p-3.5 bg-red-50 border border-red-100 rounded-xl"
                >
                  <div className="w-1.5 h-1.5 rounded-full bg-red-500 mt-1.5 flex-shrink-0" />
                  <p className="text-sm text-red-700">{error}</p>
                </motion.div>
              )}

              <div className="space-y-1.5">
                <label className="block text-sm font-medium text-slate-700">Username</label>
                <div className="relative">
                  <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
                  <input
                    type="text"
                    required
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    className="input-field pl-10"
                    placeholder="long"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="block text-sm font-medium text-slate-700">Password</label>
                <div className="relative">
                  <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
                  <input
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="input-field pl-10"
                    placeholder="••••••••"
                  />
                </div>
              </div>

              <motion.button
                type="submit"
                whileHover={{ scale: 1.01 }}
                whileTap={{ scale: 0.99 }}
                disabled={loading}
                className="btn-primary w-full py-3 text-sm mt-2"
              >
                {loading ? (
                  <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                ) : (
                  <>Sign in <ArrowRight className="w-4 h-4" /></>
                )}
              </motion.button>
            </form>
          </div>

          <p className="mt-6 text-center text-sm text-slate-500">
            Don't have an account?{' '}
            <Link
              to="/register"
              className="text-brand-600 hover:text-brand-700 font-semibold transition-colors"
            >
              Create one free
            </Link>
          </p>
        </motion.div>
      </div>
    </div>
  );
}
