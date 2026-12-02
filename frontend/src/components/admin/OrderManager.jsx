import React, { useState } from 'react';
import { 
  Package, 
  Search, 
  Phone, 
  MessageCircle, 
  MapPin, 
  Calendar, 
  CheckCircle2, 
  Clock, 
  Gift, 
  Scissors,
  CreditCard
} from 'lucide-react';
import { updateOrderStatus } from '../../services/api';

export default function OrderManager({ orders, onOrderUpdated }) {
  const [filterStatus, setFilterStatus] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [updatingId, setUpdatingId] = useState(null);

  const statuses = ['Pending', 'Confirmed', 'In Courier', 'Delivered', 'Cancelled'];

  const filteredOrders = orders.filter((o) => {
    if (filterStatus !== 'all' && o.status !== filterStatus) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const matchId = o.id.toLowerCase().includes(q);
      const matchName = o.customer?.name?.toLowerCase().includes(q);
      const matchPhone = o.customer?.phone?.includes(q);
      const matchTrx = o.paymentDetails?.trxId?.toLowerCase().includes(q);
      if (!matchId && !matchName && !matchPhone && !matchTrx) return false;
    }
    return true;
  });

  const handleStatusChange = async (orderId, newStatus) => {
    setUpdatingId(orderId);
    try {
      await updateOrderStatus(orderId, newStatus);
      if (onOrderUpdated) {
        onOrderUpdated();
      }
    } catch (err) {
      console.error('Failed to update order status:', err);
      alert('Failed to update order status: ' + err.message);
    } finally {
      setUpdatingId(null);
    }
  };

  const getStatusBadge = (status) => {
    switch (status) {
      case 'Delivered':
        return 'bg-emerald-100 text-emerald-800 border-emerald-300';
      case 'In Courier':
        return 'bg-blue-100 text-blue-800 border-blue-300';
      case 'Confirmed':
        return 'bg-amber-100 text-amber-800 border-amber-300';
      case 'Cancelled':
        return 'bg-red-100 text-red-800 border-red-300';
      default:
        return 'bg-yellow-100 text-yellow-800 border-yellow-300';
    }
  };

  return (
    <div className="space-y-4">
      {/* Search & Filter Header */}
      <div className="flex flex-col sm:flex-row gap-3 items-center justify-between bg-white p-4 rounded-2xl border border-brand-border shadow-xs">
        {/* Status Filters */}
        <div className="flex items-center gap-1.5 overflow-x-auto w-full sm:w-auto pb-1 sm:pb-0 scrollbar-thin">
          <button
            onClick={() => setFilterStatus('all')}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all shrink-0 cursor-pointer ${
              filterStatus === 'all'
                ? 'bg-brand-navy text-white'
                : 'bg-brand-offwhite text-brand-charcoal hover:bg-gray-100 border border-brand-border'
            }`}
          >
            All Orders ({orders.length})
          </button>
          {statuses.map((st) => {
            const count = orders.filter(o => o.status === st).length;
            return (
              <button
                key={st}
                onClick={() => setFilterStatus(st)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all shrink-0 cursor-pointer ${
                  filterStatus === st
                    ? 'bg-brand-navy text-white'
                    : 'bg-brand-offwhite text-brand-charcoal hover:bg-gray-100 border border-brand-border'
                }`}
              >
                {st} ({count})
              </button>
            );
          })}
        </div>

        {/* Search Bar */}
        <div className="relative w-full sm:w-64">
          <input
            type="text"
            placeholder="Search by ID, Phone, TrxID..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-8 pr-3 py-1.5 text-xs rounded-xl bg-brand-offwhite border border-brand-border focus:border-brand-navy focus:bg-white focus:outline-none"
          />
          <Search className="w-3.5 h-3.5 text-gray-400 absolute left-2.5 top-2.5 pointer-events-none" />
        </div>
      </div>

      {/* Orders List / Cards */}
      {filteredOrders.length === 0 ? (
        <div className="bg-white rounded-2xl p-10 text-center border border-brand-border text-brand-charcoal-muted text-xs">
          No orders found matching the filter.
        </div>
      ) : (
        <div className="space-y-3">
          {filteredOrders.map((order) => (
            <div 
              key={order.id}
              className="bg-white rounded-2xl border border-brand-border p-4 sm:p-5 shadow-xs hover:border-brand-navy/30 transition-all space-y-3"
            >
              {/* Row 1: ID, Date, Amount & Status Control */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-brand-border">
                <div className="flex items-center gap-3">
                  <span className="font-mono text-sm font-extrabold text-brand-navy bg-brand-offwhite px-2.5 py-1 rounded-lg border border-brand-border">
                    {order.id}
                  </span>
                  <span className="text-xs text-gray-500 flex items-center gap-1">
                    <Calendar className="w-3.5 h-3.5" />
                    {new Date(order.createdAt).toLocaleString('en-US', {
                      month: 'short',
                      day: 'numeric',
                      year: 'numeric',
                      hour: '2-digit',
                      minute: '2-digit'
                    })}
                  </span>
                </div>

                <div className="flex items-center gap-3">
                  <div className="text-right">
                    <span className="text-[10px] text-gray-400 block uppercase font-semibold">Total</span>
                    <span className="font-extrabold text-sm text-brand-navy">৳ {order.total?.toLocaleString()}</span>
                  </div>

                  {/* 1-Click Status Dropdown */}
                  <select
                    disabled={updatingId === order.id}
                    value={order.status}
                    onChange={(e) => handleStatusChange(order.id, e.target.value)}
                    className={`px-3 py-1.5 text-xs font-bold rounded-xl border transition-all cursor-pointer font-sans ${getStatusBadge(order.status)}`}
                  >
                    {statuses.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Row 2: Customer & Delivery Information */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs bg-brand-offwhite p-3 rounded-xl border border-brand-border/60">
                {/* Customer */}
                <div>
                  <span className="text-[10px] text-gray-400 uppercase font-semibold block">Customer Details</span>
                  <p className="font-bold text-brand-navy">{order.customer?.name}</p>
                  <div className="flex items-center gap-2 mt-0.5">
                    <a
                      href={`tel:${order.customer?.phone}`}
                      className="font-mono font-semibold text-brand-terracotta hover:underline flex items-center gap-1"
                    >
                      <Phone className="w-3 h-3" />
                      {order.customer?.phone}
                    </a>
                    <a
                      href={`https://wa.me/88${order.customer?.phone?.replace(/^0/, '')}?text=${encodeURIComponent(`Hello ${order.customer?.name}, this is BoldFrame regarding your order ${order.id}.`)}`}
                      target="_blank"
                      rel="noreferrer"
                      className="p-1 rounded bg-emerald-600 text-white hover:bg-emerald-700 transition-colors"
                      title="Chat on WhatsApp"
                    >
                      <MessageCircle className="w-3 h-3 fill-current" />
                    </a>
                  </div>
                </div>

                {/* Delivery Address */}
                <div>
                  <span className="text-[10px] text-gray-400 uppercase font-semibold block">Shipping Destination</span>
                  <p className="font-semibold text-brand-navy">{order.customer?.district}</p>
                  <p className="text-gray-600 text-[11px] leading-tight">{order.customer?.address}</p>
                </div>

                {/* Payment Method & TrxID */}
                <div>
                  <span className="text-[10px] text-gray-400 uppercase font-semibold block">Payment Info</span>
                  <p className="font-bold text-brand-navy uppercase flex items-center gap-1">
                    <CreditCard className="w-3.5 h-3.5 text-brand-terracotta" />
                    <span>{order.paymentMethod === 'cod' ? 'Cash on Delivery (COD)' : order.paymentMethod?.toUpperCase()}</span>
                  </p>
                  {order.paymentDetails?.trxId && (
                    <div className="mt-1 bg-white p-1.5 rounded-lg border border-pink-200 text-[10px] text-pink-900 font-mono">
                      <span>Sender: {order.paymentDetails.senderNumber}</span><br />
                      <span>TrxID: {order.paymentDetails.trxId}</span>
                    </div>
                  )}
                </div>
              </div>

              {/* Row 3: Special Notes (Height / Gift) */}
              {(order.customer?.heightNote || order.isGift) && (
                <div className="flex flex-wrap gap-2 text-xs">
                  {order.customer?.heightNote && (
                    <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-orange-50 border border-orange-200 text-orange-900 text-[11px]">
                      <Scissors className="w-3.5 h-3.5 text-brand-terracotta" />
                      <span className="font-semibold">Alteration Note:</span>
                      <span>{order.customer.heightNote}</span>
                    </div>
                  )}
                  {order.isGift && (
                    <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-pink-50 border border-pink-200 text-pink-900 text-[11px]">
                      <Gift className="w-3.5 h-3.5 text-pink-600" />
                      <span className="font-semibold">Gift For:</span>
                      <span>{order.giftDetails?.recipientName} ({order.giftDetails?.message})</span>
                    </div>
                  )}
                </div>
              )}

              {/* Row 4: Products Ordered */}
              <div className="space-y-1 pt-1">
                <span className="text-[10px] text-gray-400 uppercase font-semibold block">Ordered Items</span>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                  {order.items?.map((it, idx) => (
                    <div key={idx} className="flex items-center gap-2 bg-brand-offwhite-muted p-2 rounded-xl border border-brand-border/60 text-xs">
                      {it.image && (
                        <img src={it.image} alt="" className="w-8 h-10 object-cover rounded bg-white shrink-0" />
                      )}
                      <div className="min-w-0 flex-1">
                        <p className="font-semibold text-brand-navy truncate">{it.title}</p>
                        <p className="text-[10px] text-gray-500 font-mono">
                          SKU: {it.sku} • Size: <span className="font-bold text-brand-terracotta">{it.size}</span> (x{it.quantity})
                        </p>
                      </div>
                      <span className="font-bold text-brand-navy shrink-0">
                        ৳ {(it.price * it.quantity).toLocaleString()}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

            </div>
          ))}
        </div>
      )}
    </div>
  );
}
