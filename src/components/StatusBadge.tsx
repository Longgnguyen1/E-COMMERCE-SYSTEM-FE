interface StatusBadgeProps {
  status: 'PENDING' | 'PAID' | 'SHIPPED' | 'DELIVERED' | 'CANCELLED' | 'AVAILABLE' | 'OUT_OF_STOCK' | 'SUCCESS' | 'FAILED' | 'HIDDEN';
}

const statusConfig = {
  PENDING: { bg: 'bg-yellow-100', text: 'text-yellow-800', label: 'Pending' },
  PAID: { bg: 'bg-blue-100', text: 'text-blue-800', label: 'Paid' },
  SHIPPED: { bg: 'bg-indigo-100', text: 'text-indigo-800', label: 'Shipped' },
  DELIVERED: { bg: 'bg-green-100', text: 'text-green-800', label: 'Delivered' },
  CANCELLED: { bg: 'bg-red-100', text: 'text-red-800', label: 'Cancelled' },
  AVAILABLE: { bg: 'bg-green-100', text: 'text-green-800', label: 'Available' },
  OUT_OF_STOCK: { bg: 'bg-gray-100', text: 'text-gray-800', label: 'Out of Stock' },
  SUCCESS: { bg: 'bg-green-100', text: 'text-green-800', label: 'Success' },
  FAILED: { bg: 'bg-red-100', text: 'text-red-800', label: 'Failed' },
  HIDDEN: { bg: 'bg-slate-100', text: 'text-slate-800', label: 'Hidden' },
};

export default function StatusBadge({ status }: StatusBadgeProps) {
  const config = statusConfig[status];

  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${config.bg} ${config.text}`}>
      {config.label}
    </span>
  );
}
