export interface UserProfile {
  id: string;
  fullName: string;
  avatarUrl?: string;
  phone?: string;
  address?: string;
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
  supplier?: string;
  status: 'AVAILABLE' | 'OUT_OF_STOCK' | 'HIDDEN';
  createdAt?: string;
  updatedAt?: string;
  seller?: UserProfile;
}

export interface Order {
  id: string;
  buyerId: string;
  sellerId: string;
  totalAmount: number;
  status: 'PENDING' | 'PAID' | 'SHIPPED' | 'DELIVERED' | 'CANCELLED';
  shippingAddress: string;
  paymentMethod: 'MOMO' | 'COD' | 'VIETQR';
  paymentStatus: 'PENDING' | 'SUCCESS' | 'FAILED';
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

export interface ChatMessage {
  id: string;
  senderId: string;
  receiverId: string;
  message: string;
  isRead: boolean;
  createdAt?: string;
  sender?: UserProfile;
  receiver?: UserProfile;
}

export interface CartItem {
  product: Product;
  quantity: number;
}
