import { useState, useEffect } from 'react';
import Head from 'next/head';
import { useRouter } from 'next/router';
import Link from 'next/link';
import LiveProductEditor from '@/components/admin/LiveProductEditor';
import SupplierAgreementModal from '@/components/supplier/SupplierAgreementModal';
import SupplierOnboardingModal from '@/components/supplier/SupplierOnboardingModal';

interface SupplierStats {
  totalProducts: number;
  activeDrops: number;
  totalSales: number;
  pendingOrders: number;
  rating: number;
  monthlyRevenue: number;
}

export default function SupplierDashboard() {
  const router = useRouter();  const [loading, setLoading] = useState(true);
  const [supplierName, setSupplierName] = useState('');
  const [stats, setStats] = useState<SupplierStats>({
    totalProducts: 0,
    activeDrops: 0,
    totalSales: 0,
    pendingOrders: 0,
    rating: 0,
    monthlyRevenue: 0
  });
  const [showProductEditor, setShowProductEditor] = useState(false);
  const [statsError, setStatsError] = useState('');
  const [products, setProducts] = useState<any[]>([]);
  const [orders, setOrders] = useState<any[]>([]);
  const [payouts, setPayouts] = useState<any[]>([]);
  const [approvalStatus, setApprovalStatus] = useState<'approved' | 'pending-review' | 'pending' | 'rejected' | 'revision-requested' | 'suspended'>('pending-review');
  const [suspensionReason, setSuspensionReason] = useState('');
  const [applicationReviewNotes, setApplicationReviewNotes] = useState('');
  const [unreadMessages, setUnreadMessages] = useState(0);
  const [operationalAccess, setOperationalAccess] = useState(false);
  const [termsVersion, setTermsVersion] = useState('2026-01-01');
  const [showOnboarding, setShowOnboarding] = useState(false);
  const [onboardingChecklist, setOnboardingChecklist] = useState<Array<{ id: string; label: string; complete: boolean }>>([]);
  const [documentRequests, setDocumentRequests] = useState<any[]>([]);
  const [scorecard, setScorecard] = useState<any>(null);
  const [fulfillmentDrafts, setFulfillmentDrafts] = useState<Record<number, { status: string; trackingNumber: string }>>({});
  const [updatingOrderId, setUpdatingOrderId] = useState<number | null>(null);
  const [fulfillmentMessage, setFulfillmentMessage] = useState('');

  useEffect(() => {
    if (typeof window === "undefined") return;

    const validateSupplier = async () => {
      const response = await fetch('/api/auth/session', {
        credentials: 'include',
        cache: 'no-store',
      });
      if (!response.ok) {
        router.replace("/supplier-login");
        return;
      }

      const session = await response.json();
      if (session.user?.tier !== 'Supplier') {
        router.replace("/supplier-login");
        return;
      }

      const name = localStorage.getItem("supplierName") || "";
      setSupplierName(name);
      setLoading(false);
      loadSupplierStats();
    };

    validateSupplier();
  }, [router]);  const loadSupplierStats = async () => {
    try {
      setStatsError('');
      // Load real supplier data from products API
      const response = await fetch('/api/supplier/products', {
        credentials: 'include',
      });
      if (response.ok) {
        const data = await response.json();
        const allProducts = data.products || [];
        setProducts(allProducts);
        setApprovalStatus(data.approvalStatus === 'approved' ? 'approved' : 'pending-review');
        
        const totals = data.totals || {};
        
        setStats({
          totalProducts: totals.totalProducts || 0,
          activeDrops: totals.activeDrops || 0,
          totalSales: totals.totalPledges || 0,
          pendingOrders: totals.pendingReview || 0,
          rating: 4.8, // Could be calculated from reviews
          monthlyRevenue: Number(totals.estimatedRevenue || 0)
        });
      } else {
        throw new Error('Failed to load supplier stats');
      }
      const profileResponse = await fetch('/api/supplier/profile', { credentials: 'include' });
      if (profileResponse.ok) {
        const profileData = await profileResponse.json();
        setApprovalStatus(profileData.approvalStatus || 'pending-review');
        setApplicationReviewNotes(profileData.reviewNotes || '');
        setSuspensionReason(profileData.suspensionReason || '');
        setOperationalAccess(Boolean(profileData.operationalAccess));
        setTermsVersion(profileData.termsVersion || '2026-01-01');
        setShowOnboarding(!profileData.onboardingSeenAt);
        setOnboardingChecklist(profileData.checklist || []);
      }

      const orderResponse = await fetch('/api/supplier/orders', { credentials: 'include' });
      if (orderResponse.ok) {
        const orderData = await orderResponse.json();
        setOrders(orderData.orders || []);
        setPayouts(orderData.payouts || []);
      }
      const messageResponse = await fetch('/api/messages/conversations', { credentials: 'include' });
      if (messageResponse.ok) {
        const messageData = await messageResponse.json();
        setUnreadMessages((messageData.conversations || []).reduce(
          (total: number, conversation: any) => total + Number(conversation.unreadCount || 0),
          0
        ));
      }
      const documentResponse = await fetch('/api/supplier/documents', { credentials: 'include' });
      if (documentResponse.ok) {
        const documentData = await documentResponse.json();
        setDocumentRequests(documentData.requests || []);
      }
      const scorecardResponse = await fetch('/api/supplier/scorecard', { credentials: 'include' });
      if (scorecardResponse.ok) {
        setScorecard((await scorecardResponse.json()).scorecard || null);
      }
    } catch (error) {
      console.error('Failed to load supplier stats:', error);
      setStatsError('Unable to load supplier statistics. Please try again.');
    }
  };
  const handleLogout = () => {
    if (typeof window !== "undefined") {
      localStorage.removeItem("userSession");
      localStorage.removeItem("isSignedIn");
      localStorage.removeItem("supplierId");
      localStorage.removeItem("supplierName");
    }
    router.push("/supplier-login");
  };

  const handleProductSubmit = async (productData: any) => {
    try {
      // Add supplier-specific data to the product
      const supplierProductData = {
        ...productData,
        status: 'pending-review',
        submittedBy: 'supplier',
        details: {
          ...(productData.details || {}),
          supplier: {
            name: supplierName,
          },
        }
      };

      const response = await fetch('/api/products/create', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(supplierProductData)
      });

      if (response.ok) {
        setShowProductEditor(false);
        alert('Product submitted for review successfully! Our team will review it shortly.');
        // Optionally reload stats to show updated product count
        loadSupplierStats();
      } else {
        alert('Failed to submit product. Please try again.');
      }
    } catch (error) {
      console.error('Failed to submit product:', error);
      alert('Failed to submit product. Please try again.');
    }
  };

  const handleProductCancel = () => {
    setShowProductEditor(false);
  };

  const updateFulfillment = async (order: any) => {
    const draft = fulfillmentDrafts[order.id] || {
      status: order.status,
      trackingNumber: order.tracking_number || '',
    };
    setUpdatingOrderId(order.id);
    setFulfillmentMessage('');
    const response = await fetch('/api/supplier/orders', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ orderId: order.id, ...draft }),
    });
    const data = await response.json();
    setUpdatingOrderId(null);
    if (!response.ok) {
      setFulfillmentMessage(data.error || 'Unable to update fulfillment.');
      return;
    }
    setFulfillmentMessage(`${order.order_number} updated to ${data.order.status}.`);
    await loadSupplierStats();
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-zinc-950 via-zinc-900 to-black flex items-center justify-center">
        <div className="text-yellow-400 text-xl">Loading...</div>
      </div>
    );
  }

  return (
    <>
      <Head>
        <title>Supplier Dashboard - MIGISTUS</title>
      </Head>

      <div className="min-h-screen bg-gradient-to-br from-zinc-950 via-zinc-900 to-black">
        {showOnboarding && approvalStatus !== 'rejected' && !operationalAccess && (
          <SupplierOnboardingModal
            checklist={onboardingChecklist}
            unreadMessages={unreadMessages}
            onDismiss={() => setShowOnboarding(false)}
          />
        )}
        {approvalStatus === 'approved' && !operationalAccess && (
          <SupplierAgreementModal
            termsVersion={termsVersion}
            onAccepted={() => {
              setOperationalAccess(true);
              loadSupplierStats();
            }}
            onError={setStatsError}
          />
        )}
        {/* Header */}
        <header className="bg-zinc-900/50 border-b border-yellow-500/20 p-4">
          <div className="max-w-7xl mx-auto flex items-center justify-between">
            <div className="flex items-center gap-4">
              <h1 className="text-2xl font-bold bg-gradient-to-r from-yellow-400 to-yellow-300 bg-clip-text text-transparent">
                MIGISTUS Supplier Portal
              </h1>
              <span className="text-gray-400">|</span>
              <span className="text-white">Welcome, {supplierName}</span>
            </div>
            <div className="flex items-center gap-4">
              <Link href="/suppliers" className="text-yellow-400 hover:text-yellow-300 transition-colors">
                Supplier Info
              </Link>
              <button
                onClick={handleLogout}
                className="px-4 py-2 bg-red-600 hover:bg-red-700 text-white rounded-lg transition-colors"
              >
                Logout
              </button>
            </div>
          </div>
        </header>

        <div className="max-w-7xl mx-auto p-6">
          {statsError && (
            <div className="mb-6 rounded-lg border border-red-500/30 bg-red-500/10 px-4 py-3 text-red-300">
              {statsError}
            </div>
          )}
          {/* Welcome Section */}
          <div className="mb-8">
            <h2 className="text-3xl font-bold text-white mb-2">Dashboard Overview</h2>
            <p className="text-gray-400">Manage your products, track sales, and monitor performance</p>
          </div>

          {/* Stats Grid */}
          {scorecard && (
            <div className="mb-6 grid gap-4 rounded-xl border border-yellow-500/20 bg-yellow-500/5 p-5 md:grid-cols-4">
              <div><p className="text-sm text-zinc-400">Supplier Score</p><p className="text-3xl font-bold text-yellow-400">{scorecard.score}/100 <span className="text-base">({scorecard.grade})</span></p></div>
              <div><p className="text-sm text-zinc-400">Fulfillment Rate</p><p className="text-2xl font-bold text-white">{Math.round(Number(scorecard.fulfillmentRate || 0) * 100)}%</p></div>
              <div><p className="text-sm text-zinc-400">Paid Revenue</p><p className="text-2xl font-bold text-green-400">${Number(scorecard.paid_revenue || 0).toFixed(2)}</p></div>
              <div><p className="text-sm text-zinc-400">Attention Items</p><p className="text-2xl font-bold text-orange-300">{Number(scorecard.document_alerts || 0) + Number(scorecard.pending_refunds || 0)}</p></div>
            </div>
          )}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mb-8">
            <div className="bg-zinc-900/50 border border-green-500/20 rounded-lg p-6">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 bg-gradient-to-r from-green-400 to-green-600 rounded-lg flex items-center justify-center">
                  <span className="text-white font-bold text-xl">📦</span>
                </div>
                <div>
                  <p className="text-gray-400 text-sm">Total Products</p>
                  <p className="text-2xl font-bold text-white">{stats.totalProducts}</p>
                </div>
              </div>
            </div>

            <div className="bg-zinc-900/50 border border-yellow-500/20 rounded-lg p-6">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 bg-gradient-to-r from-yellow-400 to-yellow-600 rounded-lg flex items-center justify-center">
                  <span className="text-black font-bold text-xl">🔥</span>
                </div>

                <div>
                  <p className="text-gray-400 text-sm">Active Drops</p>
                  <p className="text-2xl font-bold text-white">{stats.activeDrops}</p>
                </div>
              </div>
            </div>

            <div className="bg-zinc-900/50 border border-blue-500/20 rounded-lg p-6">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 bg-gradient-to-r from-blue-400 to-blue-600 rounded-lg flex items-center justify-center">
                  <span className="text-white font-bold text-xl">💰</span>
                </div>
                <div>
                  <p className="text-gray-400 text-sm">Total Sales</p>
                  <p className="text-2xl font-bold text-white">${stats.totalSales.toLocaleString()}</p>
                </div>
              </div>
            </div>

            <div className="bg-zinc-900/50 border border-purple-500/20 rounded-lg p-6">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 bg-gradient-to-r from-purple-400 to-purple-600 rounded-lg flex items-center justify-center">
                  <span className="text-white font-bold text-xl">📋</span>
                </div>
                <div>
                  <p className="text-gray-400 text-sm">Pending Orders</p>
                  <p className="text-2xl font-bold text-white">{stats.pendingOrders}</p>
                </div>
              </div>
            </div>

            <div className="bg-zinc-900/50 border border-orange-500/20 rounded-lg p-6">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 bg-gradient-to-r from-orange-400 to-orange-600 rounded-lg flex items-center justify-center">
                  <span className="text-white font-bold text-xl">⭐</span>
                </div>
                <div>
                  <p className="text-gray-400 text-sm">Rating</p>
                  <p className="text-2xl font-bold text-white">{stats.rating}/5.0</p>
                </div>
              </div>
            </div>

            <div className="bg-zinc-900/50 border border-teal-500/20 rounded-lg p-6">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 bg-gradient-to-r from-teal-400 to-teal-600 rounded-lg flex items-center justify-center">
                  <span className="text-white font-bold text-xl">📈</span>
                </div>
                <div>
                  <p className="text-gray-400 text-sm">Monthly Revenue</p>
                  <p className="text-2xl font-bold text-white">${stats.monthlyRevenue.toLocaleString()}</p>
                </div>
              </div>
            </div>
          </div>

          {documentRequests.length > 0 && (
            <div className="mb-8 rounded-lg border border-blue-500/20 bg-zinc-900/50 p-6">
              <h3 className="text-xl font-bold text-white">Requested Documents</h3>
              <p className="mt-1 text-sm text-zinc-400">Documents are stored privately and only MIGISTUS reviewers can download them.</p>
              <div className="mt-4 space-y-3">
                {documentRequests.map((request) => (
                  <div key={request.id} className="rounded-lg border border-zinc-700 bg-zinc-800/50 p-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <div className="font-semibold text-white">{request.title}</div>
                        <div className="mt-1 text-sm text-zinc-400">{request.description}</div>
                      </div>
                      <label className="cursor-pointer rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-500">
                        Upload Document
                        <input type="file" accept=".pdf,image/jpeg,image/png,image/webp" className="hidden" onChange={async (event) => {
                          const file = event.target.files?.[0];
                          if (!file) return;
                          const body = new FormData();
                          body.append('requestId', String(request.id));
                          body.append('document', file);
                          const upload = await fetch('/api/supplier/documents', { method: 'POST', body });
                          const data = await upload.json();
                          if (upload.ok) loadSupplierStats();
                          else setStatsError(data.error || 'Document upload failed');
                          event.target.value = '';
                        }} />
                      </label>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="mb-8 rounded-lg border border-green-500/20 bg-zinc-900/50 p-6">
            <div className="flex items-center justify-between gap-4">
              <div>
                <h3 className="text-xl font-bold text-white">Supplier Payouts</h3>
                <p className="mt-1 text-sm text-zinc-400">Automatically released 7 days after each customer delivery when no dispute or hold applies.</p>
              </div>
              <div className="text-right">
                <div className="text-xs text-zinc-500">Pending / held</div>
                <div className="font-bold text-green-400">
                  ${payouts.filter((payout) => payout.status !== 'completed').reduce((sum, payout) => sum + Number(payout.net_amount || payout.amount || 0), 0).toFixed(2)}
                </div>
              </div>
            </div>
            <div className="mt-4 space-y-3">
              {payouts.length === 0 ? <p className="text-zinc-500">No payout records yet.</p> : payouts.slice(0, 10).map((payout) => (
                <div key={payout.id} className="grid gap-3 rounded-lg bg-zinc-800/50 p-4 sm:grid-cols-[1fr_auto]">
                  <div>
                    <div className="font-semibold text-white">{payout.order_number || `Order ${payout.order_id}`} · {payout.product_name || 'Product item'}</div>
                    <div className="text-xs text-zinc-500">Customer/order item #{payout.order_item_id || '—'} · Qty {payout.quantity || '—'}</div>
                    <div className="text-xs text-zinc-500">Gross ${Number(payout.gross_amount || 0).toFixed(2)} · Fee ${Number(payout.platform_fee || 0).toFixed(2)}</div>
                    {payout.hold_reason && <div className="mt-1 text-xs text-red-300">{payout.hold_reason}</div>}
                  </div>
                  <div className="text-right">
                    <div className="font-bold text-green-400">${Number(payout.net_amount || payout.amount || 0).toFixed(2)}</div>
                    <div className="text-xs capitalize text-zinc-400">{payout.status}</div>
                    {payout.eligible_at && <div className="text-[11px] text-zinc-500">{payout.status === 'completed' ? 'Paid' : 'Eligible'} {new Date(payout.eligible_at).toLocaleDateString()}</div>}
                    {payout.external_transfer_id && <div className="max-w-[220px] truncate text-[11px] text-zinc-600">{payout.external_transfer_id}</div>}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Quick Actions */}
          {approvalStatus !== 'approved' && (
            <div className="mt-6 rounded-lg border border-yellow-500/30 bg-yellow-500/10 p-5">
              <h3 className={`font-semibold ${approvalStatus === 'rejected' ? 'text-red-300' : 'text-yellow-300'}`}>
                {approvalStatus === 'rejected'
                  ? 'Your application was not approved'
                  : approvalStatus === 'suspended'
                    ? 'Your supplier account is suspended'
                  : approvalStatus === 'revision-requested'
                    ? 'MIGISTUS requested application revisions'
                    : 'Your application is under MIGISTUS review'}
              </h3>
              <p className="mt-2 text-sm text-zinc-300">
                {approvalStatus === 'suspended'
                  ? suspensionReason || 'Contact MIGISTUS staff through your inbox for suspension details.'
                  : 'Your supplier profile is not public, and product submission remains locked until MIGISTUS staff approves you.'}
              </p>
              {applicationReviewNotes && (
                <div className="mt-3 rounded-lg border border-zinc-700 bg-black/20 p-3 text-sm text-zinc-200">
                  <strong className="block text-zinc-400">MIGISTUS review notes</strong>
                  <span className="mt-1 block whitespace-pre-wrap">{applicationReviewNotes}</span>
                </div>
              )}
              <Link href="/supplier-settings" className="mt-4 inline-block rounded-lg bg-yellow-500 px-4 py-2 font-semibold text-black hover:bg-yellow-400">
                {approvalStatus === 'revision-requested' ? 'Update Requested Information' : 'Complete Private Profile'}
              </Link>
              {approvalStatus === 'revision-requested' && (
                <button
                  type="button"
                  className="ml-3 mt-4 inline-block rounded-lg bg-green-600 px-4 py-2 font-semibold text-white hover:bg-green-500"
                  onClick={async () => {
                    const response = await fetch('/api/supplier/profile', {
                      method: 'POST',
                      headers: { 'Content-Type': 'application/json' },
                      body: JSON.stringify({ action: 'resubmit' }),
                    });
                    if (response.ok) loadSupplierStats();
                    else {
                      const data = await response.json();
                      setStatsError(data.error || 'Failed to resubmit application');
                    }
                  }}
                >
                  Resubmit for Review
                </button>
              )}
            </div>
          )}
          <div className="bg-zinc-900/50 border border-yellow-500/20 rounded-lg p-6">
            <h3 className="text-xl font-bold text-white mb-4">Quick Actions</h3>
            <div className="mb-4 flex flex-wrap gap-3">
              <Link href="/messages" className="relative rounded-lg border border-blue-500/30 bg-blue-500/10 px-4 py-2 font-semibold text-blue-300 hover:bg-blue-500/20">
                Supplier Inbox
                {unreadMessages > 0 && (
                  <span className="ml-2 rounded-full bg-red-500 px-2 py-0.5 text-xs text-white">{unreadMessages}</span>
                )}
              </Link>
              <Link href="/supplier-guide" className="rounded-lg border border-yellow-500/30 bg-yellow-500/10 px-4 py-2 font-semibold text-yellow-300 hover:bg-yellow-500/20">
                Supplier Launch Guide
              </Link>
              <Link href="/profile-insights" className="rounded-lg border border-purple-500/30 bg-purple-500/10 px-4 py-2 font-semibold text-purple-300 hover:bg-purple-500/20">
                Profile Insights
              </Link>
              <Link href="/api/supplier/manifest" className="rounded-lg border border-green-500/30 bg-green-500/10 px-4 py-2 font-semibold text-green-300 hover:bg-green-500/20">
                Download Shipping Manifest
              </Link>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              <button 
                onClick={() => setShowProductEditor(true)}
                disabled={!operationalAccess}
                className="p-4 bg-gradient-to-r from-green-600 to-green-700 hover:from-green-500 hover:to-green-600 disabled:cursor-not-allowed disabled:from-zinc-700 disabled:to-zinc-700 disabled:opacity-60 text-white rounded-lg transition-all transform hover:scale-105 disabled:scale-100"
              >
                <div className="text-2xl mb-2">�️</div>
                <div className="font-medium">
                  {operationalAccess
                    ? 'Add Product For Review'
                    : approvalStatus === 'approved'
                      ? 'Accept Supplier Agreement First'
                      : 'Available After MIGISTUS Approval'}
                </div>
              </button>              <button className="p-4 bg-gradient-to-r from-blue-600 to-blue-700 hover:from-blue-500 hover:to-blue-600 text-white rounded-lg transition-all transform hover:scale-105">
                <Link href="/supplier-portal" className="block">
                  <div className="text-2xl mb-2">📦</div>
                  <div className="font-medium">My Products & Tracking</div>
                </Link>
              </button>
              <button className="p-4 bg-gradient-to-r from-purple-600 to-purple-700 hover:from-purple-500 hover:to-purple-600 text-white rounded-lg transition-all transform hover:scale-105">
                <Link href="/profile-insights" className="block">
                  <div className="text-2xl mb-2">📊</div>
                  <div className="font-medium">View Analytics</div>
                </Link>
              </button>              <button className="p-4 bg-gradient-to-r from-orange-600 to-orange-700 hover:from-orange-500 hover:to-orange-600 text-white rounded-lg transition-all transform hover:scale-105">
                <Link href="/supplier-settings" className="block">
                  <div className="text-2xl mb-2">⚙️</div>
                  <div className="font-medium">Settings</div>
                </Link>
              </button>
              <button className="p-4 bg-gradient-to-r from-pink-600 to-pink-700 hover:from-pink-500 hover:to-pink-600 text-white rounded-lg transition-all transform hover:scale-105">
                <Link href="/supplier-social-dashboard" className="block">
                  <div className="text-2xl mb-2">👥</div>
                  <div className="font-medium">Social Dashboard</div>
                </Link>
              </button>
            </div>
          </div>

          {/* Recent Activity */}
          <div className="mt-8 bg-zinc-900/50 border border-yellow-500/20 rounded-lg p-6">
            <h3 className="text-xl font-bold text-white mb-4">Product Performance</h3>
            <div className="space-y-3">
              {products.length === 0 ? (
                <p className="text-gray-400">Submit your first product to begin tracking demand.</p>
              ) : products.map((product) => (
                <div key={product.id} className="rounded-lg border border-zinc-700 bg-zinc-800/50 p-4">
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <div className="font-semibold text-white">{product.name}</div>
                      <div className="mt-1 text-xs uppercase tracking-wide text-yellow-400">
                        {product.stage} · {product.status}
                      </div>

                      {product.review_notes && (
                        <div className="mt-2 text-sm text-zinc-300">Admin feedback: {product.review_notes}</div>
                      )}
                      {product.reviewed_at && (
                        <div className="mt-1 text-xs text-zinc-500">
                          Reviewed {new Date(product.reviewed_at).toLocaleString()}
                        </div>
                      )}
                      {product.timeline?.length > 0 && (
                        <div className="mt-2 text-xs text-zinc-500">
                          Last stage: {product.timeline[0].to_stage || product.timeline[0].stage}
                        </div>
                      )}
                    </div>
                    <div className="text-right text-sm text-zinc-400">
                      <div>{product.metrics?.weightedVotes || 0} weighted votes</div>
                      <div>{product.metrics?.totalPledges || 0} pledges</div>
                      <div>${Number(product.metrics?.estimatedRevenue || 0).toLocaleString()} est. revenue</div>
                      <div className="font-semibold text-yellow-300">${Number(product.metrics?.currentUnitPrice || 0).toFixed(2)} current guild price</div>
                    </div>

                    <section className="mt-8 rounded-lg border border-yellow-500/20 bg-zinc-900/50 p-6">
                      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
                        <div>
                          <h3 className="text-xl font-bold text-white">Fulfillment Queue</h3>
                          <p className="mt-1 text-sm text-zinc-400">Update each order in sequence: processing, shipped, then delivered.</p>
                        </div>
                        {fulfillmentMessage && <p role="status" className="text-sm text-yellow-300">{fulfillmentMessage}</p>}
                      </div>
                      {orders.length === 0 ? (
                        <p className="mt-5 text-gray-400">No paid supplier orders yet.</p>
                      ) : (
                        <div className="mt-5 space-y-4">
                          {orders.slice(0, 10).map((order) => {
                            const draft = fulfillmentDrafts[order.id] || {
                              status: order.status,
                              trackingNumber: order.tracking_number || '',
                            };
                            const nextStatuses = order.status === 'pending'
                              ? ['processing']
                              : order.status === 'processing'
                                ? ['processing', 'shipped']
                                : order.status === 'shipped'
                                  ? ['shipped', 'delivered']
                                  : [order.status];
                            return (
                              <div key={order.id} className="grid gap-4 rounded-xl border border-zinc-700 bg-zinc-800/50 p-4 lg:grid-cols-[1fr_1.3fr]">
                                <div>
                                  <div className="font-mono font-semibold text-yellow-300">{order.order_number}</div>
                                  <div className="mt-2 text-sm text-zinc-300">{order.items?.reduce((sum: number, item: any) => sum + Number(item.quantity || 0), 0)} units · {order.shipping_address?.city || 'Unknown city'}, {order.shipping_address?.state || ''}</div>
                                  <div className="mt-2 text-xs text-zinc-400">Final ${Number(order.final_amount || order.total_amount || 0).toFixed(2)} · <span className="capitalize">{order.escrow_status || 'reserved'} funds</span></div>
                                </div>
                                <div className="grid gap-2 sm:grid-cols-[150px_1fr_auto]">
                                  <select aria-label={`Status for ${order.order_number}`} value={draft.status} disabled={order.status === 'delivered'} onChange={(event) => setFulfillmentDrafts((current) => ({ ...current, [order.id]: { ...draft, status: event.target.value } }))} className="rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-2 text-sm capitalize">
                                    {nextStatuses.map((status) => <option key={status} value={status}>{status}</option>)}
                                  </select>
                                  <input aria-label={`Tracking number for ${order.order_number}`} value={draft.trackingNumber} disabled={order.status === 'delivered'} onChange={(event) => setFulfillmentDrafts((current) => ({ ...current, [order.id]: { ...draft, trackingNumber: event.target.value } }))} placeholder="Tracking number required for shipment" className="min-w-0 rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-2 text-sm" />
                                  <button disabled={order.status === 'delivered' || updatingOrderId === order.id} onClick={() => updateFulfillment(order)} className="rounded-lg bg-yellow-500 px-4 py-2 text-sm font-bold text-black disabled:cursor-not-allowed disabled:opacity-40">
                                    {updatingOrderId === order.id ? 'Saving...' : 'Update'}
                                  </button>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </section>
                  </div>
                  {product.colors?.length > 0 && (
                    <div className="mt-3 flex flex-wrap gap-2">
                      {product.colors.map((color: any) => (
                        <span key={color.id} className="inline-flex items-center gap-2 rounded-full border border-zinc-600 px-3 py-1 text-xs text-zinc-300">
                          <span className="h-3 w-3 rounded-full" style={{ backgroundColor: color.hex_color }} />
                          {color.name}: {color.vote_weight || 0}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Live Product Editor Modal */}
        {showProductEditor && (
          <div className="fixed inset-0 z-50 bg-black bg-opacity-50 flex items-center justify-center p-4">
            <div className="w-full h-full max-w-none bg-zinc-900 rounded-lg overflow-hidden">
              <div className="h-full flex flex-col">
                <div className="p-4 border-b border-zinc-700 flex items-center justify-between">
                  <h2 className="text-xl font-bold text-yellow-400">Submit Product for Review</h2>
                  <button
                    onClick={handleProductCancel}
                    className="text-gray-400 hover:text-white text-2xl"
                  >
                    ×
                  </button>
                </div>
                <div className="flex-1 overflow-hidden">
                  <LiveProductEditor
                    isEditing={false}
                    onSave={handleProductSubmit}
                    onCancel={handleProductCancel}
                  />
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </>
  );
}
