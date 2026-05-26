import { useState, useEffect } from 'react';
import { User, MessageSquare, Star, Send, Loader2 } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import toast from 'react-hot-toast';
import reviewService from '../api/reviewService';
import StarRating from './StarRating';
import type { Review, CreateReviewRequest } from '../types';

// ============================================================
// ReviewSection — Fetch, display, and submit product reviews
// userId is NEVER sent in request body — backend extracts from JWT
// ============================================================

interface ReviewSectionProps {
  productId: string;
}

export default function ReviewSection({ productId }: ReviewSectionProps) {
  const [reviews, setReviews] = useState<Review[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  // New review form state
  const [newRating, setNewRating] = useState<number>(0);
  const [newComment, setNewComment] = useState('');
  const [showForm, setShowForm] = useState(false);

  useEffect(() => {
    fetchReviews();
  }, [productId]);

  // Hàm tải danh sách review chuẩn
  const fetchReviews = async () => {
    setLoading(true);
    try {
      const response = await reviewService.getByProduct(productId);
      setReviews(response.data || []);
    } catch (err) {
      console.error('[ReviewSection] Failed to load reviews:', err);
      setReviews([]);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newRating === 0) {
      toast.error('Please select a star rating');
      return;
    }
    if (!newComment.trim()) {
      toast.error('Please write a comment');
      return;
    }

    setSubmitting(true);
    try {
      const data: CreateReviewRequest = {
        rating: newRating as 1 | 2 | 3 | 4 | 5,
        comment: newComment.trim(),
      };

      // Gửi review lên Backend (Nhận về chuỗi thông báo thành công)
      await reviewService.create(productId, data);
      
      // ĐỒNG BỘ: Gọi lại hàm nạp dữ liệu từ MySQL để hiển thị danh sách mới nhất
      await fetchReviews();

      // Reset các trường nhập liệu
      setNewRating(0);
      setNewComment('');
      setShowForm(false);
      toast.success('Review submitted! ⭐');
    } catch (err) {
      toast.error('Failed to submit review. You may have already reviewed this product.');
      console.error('[ReviewSection] Submit failed:', err);
    } finally {
      setSubmitting(false);
    }
  };

  // Calculate average rating
  const avgRating =
    reviews.length > 0
      ? reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length
      : 0;

  return (
    <div className="mt-6 border-t border-slate-100 pt-6">
      {/* Section header */}
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <MessageSquare className="w-4 h-4 text-slate-500" />
          <h3 className="font-semibold text-slate-900 text-sm">
            Phản hồi & Chăm sóc KH{reviews.length > 0 && ` (${reviews.length})`}
          </h3>
          {reviews.length > 0 && (
            <div className="flex items-center gap-1 ml-1">
              <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
              <span className="text-xs font-semibold text-amber-600">
                {avgRating.toFixed(1)}
              </span>
            </div>
          )}
        </div>

        <button
          onClick={() => setShowForm((v) => !v)}
          className="text-xs font-medium text-indigo-600 hover:text-indigo-700 transition-colors"
        >
          {showForm ? 'Hủy' : '+ Viết phản hồi'}
        </button>
      </div>

      {/* Review submission form */}
      <AnimatePresence initial={false}>
        {showForm && (
          <motion.form
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.25 }}
            onSubmit={handleSubmit}
            className="overflow-hidden mb-4"
          >
            <div className="bg-slate-50 rounded-xl p-4 space-y-3 border border-slate-100">
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1.5">
                  Mức độ hài lòng
                </label>
                <StarRating value={newRating} onChange={setNewRating} size={24} />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1.5">
                  Nội dung phản hồi
                </label>
                <textarea
                  value={newComment}
                  onChange={(e) => setNewComment(e.target.value)}
                  rows={3}
                  placeholder="Chia sẻ trải nghiệm mua hàng của bạn..."
                  className="input-field resize-none text-sm w-full bg-white border border-slate-200 rounded-xl p-2.5 outline-none focus:ring-2 focus:ring-indigo-500"
                  maxLength={500}
                />
                <p className="text-xs text-slate-400 mt-1 text-right">
                  {newComment.length}/500
                </p>
              </div>
              <motion.button
                whileHover={{ scale: 1.01 }}
                whileTap={{ scale: 0.98 }}
                type="submit"
                disabled={submitting}
                className="btn-primary w-full py-2 text-sm flex items-center justify-center gap-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl transition"
              >
                {submitting ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Send className="w-3.5 h-3.5" />
                )}
                {submitting ? 'Gửi phản hồi...' : 'Gửi phản hồi'}
              </motion.button>
            </div>
          </motion.form>
        )}
      </AnimatePresence>

      {/* Reviews list */}
      {loading ? (
        <div className="space-y-3">
          {[1, 2].map((i) => (
            <div key={i} className="animate-pulse flex gap-3">
              <div className="w-8 h-8 rounded-full bg-slate-200 flex-shrink-0" />
              <div className="flex-1 space-y-2">
                <div className="h-3 bg-slate-200 rounded w-1/3" />
                <div className="h-3 bg-slate-200 rounded w-2/3" />
              </div>
            </div>
          ))}
        </div>
      ) : reviews.length === 0 ? (
        <div className="text-center py-6 bg-slate-50 rounded-xl">
          <Star className="w-8 h-8 text-slate-300 mx-auto mb-2" />
          <p className="text-sm text-slate-500">Chưa có phản hồi. Hãy là người đầu tiên!</p>
        </div>
      ) : (
        <div className="space-y-3 max-h-72 overflow-y-auto pr-1">
          <AnimatePresence>
            {reviews.map((review, index) => (
              <motion.div
                key={review.id || `review-${index}`}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                className="flex gap-3"
              >
                {/* Avatar */}
                <div className="flex-shrink-0">
                  {review.reviewer?.avatarUrl ? (
                    <img
                      src={review.reviewer.avatarUrl}
                      alt={review.reviewer.fullName}
                      className="w-8 h-8 rounded-full object-cover"
                    />
                  ) : (
                    <div className="w-8 h-8 rounded-full bg-indigo-100 flex items-center justify-center">
                      <User className="w-4 h-4 text-indigo-500" />
                    </div>
                  )}
                </div>

                {/* Review content */}
                <div className="flex-1 bg-slate-50 rounded-xl px-3 py-2.5 border border-slate-100">
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-xs font-semibold text-slate-800">
                      {review.reviewer?.fullName || (review.userId ? `User ${review.userId.substring(0, 8)}` : 'Anonymous')}
                    </span>
                    <span className="text-[10px] text-slate-400">
                      {review.createdAt
                        ? new Date(review.createdAt).toLocaleDateString('en-US', {
                            month: 'short',
                            day: 'numeric',
                            year: 'numeric',
                          })
                        : ''}
                    </span>
                  </div>
                  <StarRating value={review.rating} readOnly size={14} />
                  <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">{review.comment}</p>
                </div>
              </motion.div>
            ))}
          </AnimatePresence>
        </div>
      )}
    </div>
  );
}