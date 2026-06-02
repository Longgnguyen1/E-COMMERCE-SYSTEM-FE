// ============================================================
// TypeScript Models — matching Java Spring Boot 3 Backend entities
// ============================================================

export interface UserProfile {
  id: string;
  fullName: string;
  avatarUrl?: string;
  phone?: string;
  address?: string;
  bio?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface Product {
  id: string;
  ownerId: string;
  productCode?: string;
  name: string;
  description: string;
  price: number;
  stockQuantity: number;
  soldQuantity?: number;
  productImageUrl?: string;
  warehouse?: string;
  /** Category UUID — sent to backend on create/update */
  categoryId?: string;
  /** Category display name — populated by backend join */
  categoryName?: string;
  category?: {
    id: string;
    name: string;
    slug?: string;
    parentId?: string | null;
  };
  status: 'AVAILABLE' | 'OUT_OF_STOCK' | 'HIDDEN';
  createdAt?: string;
  updatedAt?: string;
  seller?: UserProfile;
}

export interface Order {
  id: string;
  buyerId: string;
  sellerId: string;
  sellerName?: string;     // Tên hiển thị chi nhánh (fullName hoặc username)
  customerId?: string;     // ID khách hàng CRM
  totalAmount: number;
  status: 'PENDING' | 'PAID' | 'SHIPPED' | 'DELIVERED' | 'CANCELLED';
  shippingAddress: string;
  paymentMethod: string;   // Mở rộng: 'TIỀN MẶT' | 'CHUYỂN KHOẢN' | 'MOMO' | 'COD' | 'VIETQR'
  paymentStatus: 'PENDING' | 'SUCCESS' | 'FAILED';
  payUrl?: string;         // VietQR payment URL from backend
  createdAt?: string;
  updatedAt?: string;
  buyer?: UserProfile;
  seller?: UserProfile;
  items?: OrderItem[];
}

export interface OrderItem {
  id: string;
  orderId: string;
  productId: string;
  quantity: number;
  priceAtPurchase: number;
  createdAt?: string;
  product?: Product;
}

// ─── Chat Models (for Raw WebSocket protocol) ─────────────────
export interface ChatMessage {
  id?: string;
  senderId: string;
  recipientId?: string;
  receiverId?: string;
  content?: string;
  message?: string;
  /** ISO datetime string from server */
  timestamp?: string;
  type: 'CHAT' | 'INIT_CHAT' | 'SYSTEM';
  isRead?: boolean;
  createdAt?: string;
  sender?: UserProfile;
  receiver?: UserProfile;
  // ── Enriched identity metadata (populated by backend) ─────────
  /** Tên hiển thị người gửi (fullName / username / "Trợ lý AI") */
  senderName?: string;
  /** Role người gửi: ROLE_ADMIN | ROLE_BRANCH | ROLE_STAFF | CHATBOT */
  senderRole?: string;
  /** Nhãn chi nhánh: "minh (Chi nhánh chính)" hoặc "minh / long" */
  branchLabel?: string;
}

/**
 * WebSocket outgoing message format.
 * Matches the backend's expected JSON structure.
 */
export interface WsOutgoingMessage {
  senderId: string;
  recipientId?: string;
  content: string;
  type: 'CHAT' | 'INIT_CHAT';
  target?: 'ADMIN' | 'CHATBOT';
  message?: string;
}

/**
 * WebSocket incoming message from backend.
 */
export interface WsIncomingMessage {
  id?: string;
  senderId: string;
  recipientId?: string;
  content: string;
  type: 'CHAT' | 'INIT_CHAT' | 'SYSTEM';
  timestamp?: string;
  createdAt?: string;
  target?: 'ADMIN' | 'CHATBOT';
  message?: string;
  // Enriched metadata
  senderName?: string;
  senderRole?: string;
  branchLabel?: string;
}

export interface CartItem {
  product: Product;
  quantity: number;
}

// ─── Category Models (Hierarchical Tree) ──────────────────────
export interface Category {
  id: string;
  name: string;
  slug: string;
  parentId?: string | null;
  /** Populated client-side after building the tree */
  children?: Category[];
}

// ─── Review Models ─────────────────────────────────────────────
export interface Review {
  id: string;
  productId: string;
  userId: string;
  rating: 1 | 2 | 3 | 4 | 5;
  comment: string;
  createdAt?: string;
  /** Populated by backend join */
  reviewer?: {
    id: string;
    fullName: string;
    avatarUrl?: string;
  };
}

export interface CreateReviewRequest {
  rating: 1 | 2 | 3 | 4 | 5;
  comment: string;
}

// ─── Wishlist Models ───────────────────────────────────────────
export interface WishlistStatus {
  status: 'ADDED' | 'REMOVED';
  productId: string;
}

// ─── OTP / Email Models ────────────────────────────────────────
export interface OtpRequest {
  email: string;
}

export interface ResetPasswordRequest {
  email: string;
  otp: string;
  newPassword: string;
}

// ─── CRM Customer Models ───────────────────────────────────────
export type CustomerType = 'NORMAL' | 'LOYAL' | 'VIP' | 'DIAMOND' | 'SILVER' | 'GOLD' | 'PLATINUM';

export interface Customer {
  id: string;
  fullName: string;
  phone: string;
  customerType: CustomerType;
  totalSpent: number;
  discountPercentage: number;
  notes?: string;
  branchId?: string;
  createdAt?: string;
  updatedAt?: string;
}
