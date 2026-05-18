import { useState, useEffect, useRef } from 'react';
import { motion } from 'framer-motion';
import { User, Mail, Phone, MapPin, Save, Plus, Edit2 } from 'lucide-react';
import profileService from '../../api/profileService';
import { useAuthStore } from '../../store/authStore';
import toast from 'react-hot-toast';

// ============================================================
// Profile Page — Avatar upload with "+" icon overlay to MinIO
// ============================================================

export default function ProfilePage() {
  const { user, profile, setProfile } = useAuthStore();
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [formData, setFormData] = useState({
    fullName: '',
    phone: '',
    address: '',
    avatarUrl: '',
  });

  useEffect(() => {
    if (user?.id) {
      loadProfileData();
    }
  }, [user]);

  const loadProfileData = async () => {
    try {
      const response = await profileService.getProfile();
      if (response.data) {
        setFormData({
          fullName: response.data.fullName || user?.username || '',
          phone: response.data.phone || '',
          address: response.data.address || '',
          avatarUrl: response.data.avatarUrl || '',
        });
        setProfile(response.data);
      }
    } catch (err) {
      console.error('Failed to load profile details:', err);
      if (profile) {
        setFormData({
          fullName: profile.fullName || user?.username || '',
          phone: profile.phone || '',
          address: profile.address || '',
          avatarUrl: profile.avatarUrl || '',
        });
      }
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setLoading(true);

    try {
      const response = await profileService.updateProfile({
        fullName: formData.fullName,
        phone: formData.phone,
        address: formData.address,
      });

      setProfile(response.data);
      toast.success('Profile updated successfully!');
    } catch (err: any) {
      toast.error('Failed to update profile');
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  /**
   * Avatar upload handler — sends FormData with 'image' key to MinIO via Spring Boot.
   * Triggered when user selects a file after clicking the "+" overlay.
   */
  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !user) return;

    // Validate file type
    if (!file.type.startsWith('image/')) {
      toast.error('Please select an image file');
      return;
    }

    // Validate file size (max 5MB)
    if (file.size > 5 * 1024 * 1024) {
      toast.error('Image must be less than 5MB');
      return;
    }

    setUploading(true);

    try {
      const response = await profileService.uploadAvatar(file);
      // Backend returns updated profile with new avatarUrl from MinIO
      const newAvatarUrl = response.data.avatarUrl || response.data;

      setFormData((prev) => ({ ...prev, avatarUrl: newAvatarUrl as string }));
      setProfile({ ...(profile || { id: '', fullName: '' }), avatarUrl: newAvatarUrl as string });
      toast.success('Avatar uploaded to MinIO!');
    } catch (err) {
      toast.error('Failed to upload avatar');
      console.error(err);
    } finally {
      setUploading(false);
      // Reset file input so user can upload same file again
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  return (
    <div className="max-w-3xl mx-auto py-8">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="bg-white rounded-3xl overflow-hidden shadow-sm border border-slate-200/60"
      >
        {/* ── Banner ────────────────────────────────────── */}
        <div className="h-48 bg-gradient-to-br from-brand-600 via-brand-500 relative to-brand-400">
          <div
            className="absolute inset-0 bg-white/10"
            style={{
              backgroundImage:
                'radial-gradient(circle at 20px 20px, rgba(255,255,255,0.2) 2px, transparent 0)',
              backgroundSize: '40px 40px',
            }}
          />
        </div>

        <div className="px-8 pb-8 relative">
          <div className="flex flex-col sm:flex-row sm:items-end gap-6 -mt-16 mb-8 relative z-10">
            {/* ── Avatar with "+" overlay ─────────────────── */}
            <div className="relative group self-start">
              {formData.avatarUrl ? (
                <img
                  src={formData.avatarUrl}
                  alt="Profile Avatar"
                  className="w-32 h-32 rounded-2xl object-cover border-4 border-white shadow-md bg-white"
                />
              ) : (
                <div className="w-32 h-32 rounded-2xl bg-slate-100 border-4 border-white shadow-md flex items-center justify-center">
                  <User className="w-16 h-16 text-slate-400" />
                </div>
              )}

              {/* "+" overlay — appears on hover, opens file explorer */}
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={uploading}
                className="absolute inset-0 rounded-2xl bg-black/0 group-hover:bg-black/40 transition-all duration-300 flex items-center justify-center opacity-0 group-hover:opacity-100 cursor-pointer border-4 border-transparent"
              >
                {uploading ? (
                  <div className="w-8 h-8 rounded-full border-3 border-white/40 border-t-white animate-spin" />
                ) : (
                  <div className="w-12 h-12 rounded-full bg-white/90 backdrop-blur flex items-center justify-center shadow-lg transform scale-75 group-hover:scale-100 transition-transform duration-300">
                    <Plus className="w-6 h-6 text-brand-600" />
                  </div>
                )}
              </button>

              {/* Persistent "+" badge at bottom-right corner */}
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={uploading}
                className="absolute -bottom-2 -right-2 w-9 h-9 bg-brand-600 text-white rounded-xl shadow-lg flex items-center justify-center hover:bg-brand-700 transition hover:scale-110 z-20"
              >
                {uploading ? (
                  <div className="w-4 h-4 rounded-full border-2 border-white/40 border-t-white animate-spin" />
                ) : (
                  <Plus className="w-5 h-5" />
                )}
              </button>

              {/* Hidden file input — accepts image formats only */}
              <input
                type="file"
                ref={fileInputRef}
                className="hidden"
                accept="image/png,image/jpeg,image/jpg,image/gif,image/webp"
                onChange={handleAvatarUpload}
              />
            </div>

            <div className="pb-2">
              <h1 className="text-3xl font-bold text-slate-900 tracking-tight">
                {formData.fullName || user?.username}
              </h1>
              <p className="text-slate-500 font-medium flex items-center gap-1.5 mt-1">
                <span className="w-2 h-2 rounded-full bg-green-500 inline-block" /> Online
              </p>
            </div>
          </div>

          {/* ── Profile form ─────────────────────────────── */}
          <form onSubmit={handleSubmit} className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-2">
                <label className="block text-sm font-semibold text-slate-700">
                  <User className="inline w-4 h-4 mr-1.5 text-slate-400" />
                  Full Name
                </label>
                <div className="relative">
                  <input
                    type="text"
                    required
                    value={formData.fullName}
                    onChange={(e) => setFormData({ ...formData, fullName: e.target.value })}
                    className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:ring-2 focus:ring-brand-500 focus:border-transparent outline-none transition-all"
                  />
                  <Edit2 className="w-4 h-4 text-slate-400 absolute right-4 top-3.5 pointer-events-none" />
                </div>
              </div>

              <div className="space-y-2">
                <label className="block text-sm font-semibold text-slate-700">
                  <Mail className="inline w-4 h-4 mr-1.5 text-slate-400" />
                  Email Address
                </label>
                <input
                  type="email"
                  disabled
                  value={user?.email || ''}
                  className="w-full px-4 py-3 border border-slate-200 rounded-xl bg-slate-100/50 text-slate-500 cursor-not-allowed font-medium"
                />
              </div>

              <div className="space-y-2">
                <label className="block text-sm font-semibold text-slate-700">
                  <Phone className="inline w-4 h-4 mr-1.5 text-slate-400" />
                  Phone Number
                </label>
                <input
                  type="tel"
                  value={formData.phone}
                  onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                  className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:ring-2 focus:ring-brand-500 focus:border-transparent outline-none transition-all"
                  placeholder="+84 123 456 789"
                />
              </div>

              <div className="space-y-2">
                <label className="block text-sm font-semibold text-slate-700">
                  <MapPin className="inline w-4 h-4 mr-1.5 text-slate-400" />
                  Address
                </label>
                <input
                  type="text"
                  value={formData.address}
                  onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                  className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:ring-2 focus:ring-brand-500 focus:border-transparent outline-none transition-all"
                  placeholder="Street, City, Country"
                />
              </div>
            </div>

            <div className="pt-6 border-t border-slate-100 flex justify-end">
              <motion.button
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
                type="submit"
                disabled={loading}
                className="flex items-center space-x-2 px-8 py-3 bg-brand-600 text-white rounded-xl hover:bg-brand-700 transition font-semibold disabled:opacity-70 shadow-sm shadow-brand-500/20"
              >
                {loading ? (
                  <div className="w-5 h-5 rounded-full border-2 border-white/30 border-t-white animate-spin" />
                ) : (
                  <>
                    <Save className="w-5 h-5" />
                    <span>Save Changes</span>
                  </>
                )}
              </motion.button>
            </div>
          </form>
        </div>
      </motion.div>
    </div>
  );
}
