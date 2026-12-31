import { useState, useEffect } from 'react';
import Head from 'next/head';
import DashboardLayout from '@/components/DashboardLayout';
import { useRouter } from 'next/router';

interface SupplierApplication {
  id: string;
  companyName: string;
  contactPerson: string;
  email: string;
  phone: string;
  address: string;
  productCategories: string;
  businessDescription: string;
  website: string;
  yearsInBusiness: string;
  expectedVolume: string;
  details: {
    businessType?: string;
    registrationNumber?: string;
    taxId?: string;
    warehouse?: {
      name?: string;
      address?: string;
      city?: string;
      state?: string;
      postalCode?: string;
      country?: string;
      fulfillmentModel?: string;
      monthlyCapacity?: string;
      averageDispatchDays?: string;
      shippingRegions?: string;
      shippingCarriers?: string;
    };
    termsAccepted?: boolean;
    termsAcceptedAt?: string;
    products?: {
      examples?: string;
      minimumOrderQuantity?: string;
      leadTimeDays?: string;
      priceRange?: string;
    };
    evidence?: {
      fulfillmentProofUrl?: string;
      registrationProofUrl?: string;
      insuranceProofUrl?: string;
      certificationUrls?: string[];
      complianceNotes?: string;
    };
  };
  documentRequests?: Array<{
    id: number;
    title: string;
    description?: string;
    status: string;
    submissions?: Array<{ id: number; originalName: string }>;
  }>;
  supplierProfile?: {
    is_active?: boolean;
    is_verified?: boolean;
    terms_version?: string;
    terms_accepted_at?: string;
    terms_accepted_ip?: string;
    suspension_reason?: string;
  } | null;
  staffConversationId?: number | null;
  status: 'pending' | 'approved' | 'rejected' | 'revision-requested';
  submittedAt: string;
}

interface Supplier {
  id: string;
  name: string;
  email: string;
  supplierCode: string;
  companyName: string;
  status: 'active' | 'pending' | 'suspended';
  joinedDate: string;
  contactPerson: string;
  phone: string;
  address: string;
  productCategories: string[];
  totalProducts: number;
  totalSales: number;
  rating: number;
}

export default function KingdomSuppliers() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [applications, setApplications] = useState<SupplierApplication[]>([]);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [activeTab, setActiveTab] = useState<'applications' | 'suppliers'>('applications');

  useEffect(() => {
    setLoading(false);
    loadSupplierData();
  }, [router]);
  const loadSupplierData = async () => {
    try {
      // Load applications
      const applicationsRes = await fetch('/api/auth/supplier-registration');
      if (applicationsRes.ok) {
        const applicationsData = await applicationsRes.json();
        setApplications(applicationsData.applications || []);
      }

      // Load existing suppliers (from suppliers.json)
      const suppliersRes = await fetch('/api/admin/suppliers');
      if (suppliersRes.ok) {
        const suppliersData = await suppliersRes.json();
        setSuppliers(suppliersData.suppliers || []);
      }
    } catch (error) {
      console.error('Failed to load supplier data:', error);
    }
  };
  const handleApplicationAction = async (
    applicationId: string,
    action: 'approve' | 'reject' | 'request-revision'
  ) => {
    try {
      const reviewNotes = window.prompt(
        action === 'reject'
          ? 'Reason for rejection (also becomes the review record):'
          : action === 'request-revision'
            ? 'List exactly what the supplier needs to revise:'
          : 'Optional approval note:',
        ''
      );
      if (reviewNotes === null) return;
      if (reviewNotes.trim().length < 10) {
        alert('Please provide at least 10 characters for the approval record.');
        return;
      }
      const response = await fetch('/api/admin/process-supplier-application', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ applicationId, action, reviewNotes })
      });

      if (response.status === 202) {
        alert('Approval requested. Retry after the Master Admin approves it.');
        return;
      } else if (response.ok) {
        const data = await response.json();
        
        // Update local state
        setApplications(prev => prev.map(app => 
          app.id === applicationId 
            ? {
                ...app,
                status: action === 'approve'
                  ? 'approved'
                  : action === 'reject'
                    ? 'rejected'
                    : 'revision-requested',
              }
            : app
        ));        if (action === 'approve') {
          alert('Application approved! Supplier login credentials have been sent to the applicant.');
          // Reload supplier data to show the new supplier
          await loadSupplierData();
          // Switch to suppliers tab to show the new active supplier
          setActiveTab('suppliers');
        } else if (action === 'reject') {
          alert('Application rejected successfully. The supplier was notified.');
        } else {
          alert('Revision request sent. The supplier can update and resubmit their application.');
        }
      } else {
        const errorData = await response.json();
        alert(`Error: ${errorData.error}`);
      }
    } catch (error) {
      console.error('Error processing application:', error);
      alert('Failed to process application. Please try again.');
    }
  };
  const toggleSupplierSuspension = async (supplier: Supplier) => {
    const suspending = supplier.status === 'active';
    const reason = suspending
      ? window.prompt('Reason for suspending this supplier:', '')
      : '';
    if (suspending && reason === null) return;
    const response = await fetch('/api/admin/suppliers', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        userId: (supplier as any).userId,
        suspended: suspending,
        reason,
      }),
    });
    const data = await response.json();
    if (!response.ok) {
      alert(data.error || 'Failed to update supplier');
      return;
    }
    await loadSupplierData();
  };
  const requestDocument = async (applicationId: string) => {
    const title = window.prompt('Document title to request from the supplier:');
    if (!title) return;
    const description = window.prompt('Instructions or why this document is required:', '') || '';
    const response = await fetch('/api/admin/supplier-document-requests', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ applicationId, title, description }),
    });
    const data = await response.json();
    if (!response.ok) {
      alert(data.error || 'Failed to request document');
      return;
    }
    alert('Document request sent to the supplier inbox and dashboard.');
    await loadSupplierData();
  };

  const getStatusBadge = (status: string) => {
    const badges = {
      'pending': 'bg-yellow-500/20 text-yellow-300 border-yellow-500/30',
      'approved': 'bg-green-500/20 text-green-300 border-green-500/30',
      'rejected': 'bg-red-500/20 text-red-300 border-red-500/30',
      'revision-requested': 'bg-orange-500/20 text-orange-300 border-orange-500/30',
      'active': 'bg-green-500/20 text-green-300 border-green-500/30',
      'suspended': 'bg-red-500/20 text-red-300 border-red-500/30'
    };
    return badges[status as keyof typeof badges] || badges['pending'];
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-zinc-950 via-zinc-900 to-black flex items-center justify-center">
        <div className="text-yellow-400 text-xl">Loading...</div>
      </div>
    );
  }

  return (
    <DashboardLayout>
      <Head>
        <title>Suppliers Management - Kingdom Admin</title>
      </Head>

      <div className="p-6 space-y-6 bg-gradient-to-br from-zinc-950 via-zinc-900 to-black min-h-screen">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold bg-gradient-to-r from-yellow-400 to-yellow-300 bg-clip-text text-transparent">
              Suppliers Management
            </h1>
            <p className="text-gray-400 mt-2">Manage supplier applications and existing suppliers</p>
          </div>
        </div>

        {/* Tabs */}
        <div className="flex space-x-1 bg-zinc-900/50 p-1 rounded-lg border border-yellow-500/20">
          <button
            onClick={() => setActiveTab('applications')}
            className={`px-4 py-2 rounded-lg font-medium transition-all ${
              activeTab === 'applications'
                ? 'bg-yellow-500 text-black'
                : 'text-gray-400 hover:text-white'
            }`}
          >
            Applications ({applications.filter(app => app.status === 'pending').length})
          </button>
          <button
            onClick={() => setActiveTab('suppliers')}
            className={`px-4 py-2 rounded-lg font-medium transition-all ${
              activeTab === 'suppliers'
                ? 'bg-yellow-500 text-black'
                : 'text-gray-400 hover:text-white'
            }`}
          >
            Active Suppliers ({suppliers.filter(s => s.status === 'active').length})
          </button>
        </div>

        {/* Applications Tab */}
        {activeTab === 'applications' && (
          <div className="bg-zinc-900/50 border border-yellow-500/20 rounded-lg">
            <div className="p-6 border-b border-gray-800">
              <h2 className="text-xl font-bold text-white">Supplier Applications</h2>
            </div>
            <div className="p-6">
              {applications.length === 0 ? (
                <div className="text-center py-8">
                  <p className="text-gray-400">No supplier applications yet.</p>
                </div>
              ) : (
                <div className="space-y-4">
                  {applications.map((application) => (
                    <div key={application.id} className="bg-zinc-800/50 border border-gray-700 rounded-lg p-6">
                      <div className="flex items-start justify-between mb-4">
                        <div>
                          <h3 className="text-lg font-medium text-white mb-1">{application.companyName}</h3>
                          <p className="text-gray-400">Contact: {application.contactPerson}</p>
                        </div>
                        <span className={`px-3 py-1 text-sm rounded-full border ${getStatusBadge(application.status)}`}>
                          {application.status}
                        </span>
                      </div>
                      
                      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 mb-4">
                        <div>
                          <span className="text-gray-400 text-sm">Email:</span>
                          <p className="text-white">{application.email}</p>
                        </div>
                        <div>
                          <span className="text-gray-400 text-sm">Phone:</span>
                          <p className="text-white">{application.phone}</p>
                        </div>
                        <div>
                          <span className="text-gray-400 text-sm">Years in Business:</span>
                          <p className="text-white">{application.yearsInBusiness}</p>
                        </div>
                        <div>
                          <span className="text-gray-400 text-sm">Expected Volume:</span>
                          <p className="text-white">{application.expectedVolume}</p>
                        </div>
                        <div>
                          <span className="text-gray-400 text-sm">Categories:</span>
                          <p className="text-white">
                            {Array.isArray(application.productCategories)
                              ? application.productCategories.join(', ')
                              : application.productCategories}
                          </p>
                        </div>
                        <div>
                          <span className="text-gray-400 text-sm">Submitted:</span>
                          <p className="text-white">{new Date(application.submittedAt).toLocaleDateString()}</p>
                        </div>
                      </div>

                      <div className="mb-4">
                        <span className="text-gray-400 text-sm">Business Description:</span>
                        <p className="text-white mt-1">{application.businessDescription}</p>
                      </div>

                      <div className="mb-4 grid gap-4 rounded-lg border border-zinc-700 bg-black/20 p-4 md:grid-cols-2">
                        <div>
                          <h4 className="font-semibold text-yellow-400">Business & address</h4>
                          <p className="mt-2 text-sm text-zinc-300">{application.address}</p>
                          <p className="mt-1 text-sm text-zinc-400">Type: {application.details?.businessType || 'Not provided'}</p>
                          <p className="text-sm text-zinc-400">Registration: {application.details?.registrationNumber || 'Not provided'}</p>
                          <p className="text-sm text-zinc-400">Tax ID: {application.details?.taxId || 'Not provided'}</p>
                        </div>

                        <div className="mb-4 rounded-lg border border-blue-500/20 bg-blue-500/5 p-4">
                          <div className="flex items-center justify-between gap-3">
                            <h4 className="font-semibold text-blue-300">Document requests</h4>
                            <button
                              type="button"
                              onClick={() => requestDocument(application.id)}
                              className="rounded-lg bg-blue-600 px-3 py-2 text-sm font-semibold text-white hover:bg-blue-500"
                            >
                              Request Document
                            </button>
                          </div>

                          <div className="mb-4 rounded-lg border border-zinc-700 bg-black/20 p-4 text-sm">
                            <h4 className="font-semibold text-yellow-400">Audit & approval state</h4>
                            <div className="mt-2 grid gap-2 md:grid-cols-2">
                              <div className="text-zinc-300">Pre-application acknowledgement: {application.details?.termsAcceptedAt ? 'Accepted' : application.details?.termsAccepted ? 'Accepted' : 'Not recorded'}</div>
                              <div className="text-zinc-300">Acknowledged: {application.details?.termsAcceptedAt ? new Date(application.details.termsAcceptedAt).toLocaleString() : '—'}</div>
                              <div className="text-zinc-300">Staff verified: {application.supplierProfile?.is_verified ? 'Yes' : 'No'}</div>
                              <div className="text-zinc-300">Operational agreement: {application.supplierProfile?.terms_accepted_at ? `Accepted ${application.supplierProfile.terms_version}` : 'Not accepted'}</div>
                              <div className="text-zinc-300">Agreement time: {application.supplierProfile?.terms_accepted_at ? new Date(application.supplierProfile.terms_accepted_at).toLocaleString() : '—'}</div>
                              <div className="text-zinc-300">Acceptance IP: {application.supplierProfile?.terms_accepted_ip || '—'}</div>
                            </div>
                            {application.staffConversationId && (
                              <a
                                href={`${process.env.NEXT_PUBLIC_PUBLIC_APP_URL || ''}/messages?conversation=${application.staffConversationId}&username=MIGISTUS`}
                                className="mt-3 inline-block rounded-lg bg-yellow-500 px-3 py-2 font-semibold text-black hover:bg-yellow-400"
                              >
                                Open Supplier Conversation
                              </a>
                            )}
                          </div>
                          <div className="mt-3 space-y-2">
                            {(application.documentRequests || []).map((request) => (
                              <div key={request.id} className="rounded border border-zinc-700 p-3 text-sm">
                                <div className="flex justify-between gap-3">
                                  <span className="font-medium text-white">{request.title}</span>
                                  <span className="text-zinc-400">{request.status}</span>
                                </div>
                                {request.submissions?.map((submission) => (
                                  <a
                                    key={submission.id}
                                    href={`/api/admin/supplier-documents/${submission.id}`}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="mt-2 block text-blue-400 underline"
                                  >
                                    View {submission.originalName}
                                  </a>
                                ))}
                              </div>
                            ))}
                          </div>
                        </div>
                        <div>
                          <h4 className="font-semibold text-yellow-400">Fulfillment capability</h4>
                          <p className="mt-2 text-sm text-zinc-300">
                            {[application.details?.warehouse?.address, application.details?.warehouse?.city, application.details?.warehouse?.state, application.details?.warehouse?.country].filter(Boolean).join(', ')}
                          </p>
                          <p className="mt-1 text-sm text-zinc-400">
                            {application.details?.warehouse?.fulfillmentModel || 'Model not provided'} · {application.details?.warehouse?.monthlyCapacity || 'Unknown'} units/month
                          </p>
                          <p className="text-sm text-zinc-400">
                            Dispatch: {application.details?.warehouse?.averageDispatchDays || 'Not provided'} days
                          </p>
                          <p className="text-sm text-zinc-400">
                            Regions: {application.details?.warehouse?.shippingRegions || 'Not provided'}
                          </p>
                        </div>
                        <div>
                          <h4 className="font-semibold text-yellow-400">Product readiness</h4>
                          <p className="mt-2 whitespace-pre-wrap text-sm text-zinc-300">
                            {application.details?.products?.examples || 'No sample products provided'}
                          </p>
                          <p className="mt-2 text-sm text-zinc-400">
                            MOQ: {application.details?.products?.minimumOrderQuantity || 'Not provided'} · Lead time: {application.details?.products?.leadTimeDays || 'Not provided'} days
                          </p>
                          <p className="text-sm text-zinc-400">
                            Price range: {application.details?.products?.priceRange || 'Not provided'}
                          </p>
                        </div>
                        <div>
                          <h4 className="font-semibold text-yellow-400">Verification evidence</h4>
                          <div className="mt-2 space-y-2 text-sm">
                            {[
                              ['Fulfillment proof', application.details?.evidence?.fulfillmentProofUrl],
                              ['Registration proof', application.details?.evidence?.registrationProofUrl],
                              ['Insurance proof', application.details?.evidence?.insuranceProofUrl],
                              ...(application.details?.evidence?.certificationUrls || []).map((url) => ['Certification', url]),
                            ].filter((entry) => entry[1]).map(([label, url], index) => (
                              <a
                                key={`${label}-${index}`}
                                href={url}
                                target="_blank"
                                rel="noreferrer"
                                className="block break-all text-blue-400 underline hover:text-blue-300"
                              >
                                {label}
                              </a>
                            ))}
                          </div>
                          {application.details?.evidence?.complianceNotes && (
                            <p className="mt-3 whitespace-pre-wrap text-sm text-zinc-400">
                              {application.details.evidence.complianceNotes}
                            </p>
                          )}
                        </div>
                      </div>

                      {application.status === 'pending' && (
                        <div className="flex gap-3">
                          <button
                            onClick={() => handleApplicationAction(application.id, 'approve')}
                            className="px-4 py-2 bg-green-600 hover:bg-green-700 text-white rounded-lg transition-colors"
                          >
                            Approve
                          </button>
                          <button
                            onClick={() => handleApplicationAction(application.id, 'reject')}
                            className="px-4 py-2 bg-red-600 hover:bg-red-700 text-white rounded-lg transition-colors"
                          >
                            Reject
                          </button>
                          <button
                            onClick={() => handleApplicationAction(application.id, 'request-revision')}
                            className="px-4 py-2 bg-orange-600 hover:bg-orange-700 text-white rounded-lg transition-colors"
                          >
                            Request Revisions
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* Suppliers Tab */}
        {activeTab === 'suppliers' && (
          <div className="bg-zinc-900/50 border border-yellow-500/20 rounded-lg">
            <div className="p-6 border-b border-gray-800">
              <h2 className="text-xl font-bold text-white">Active Suppliers</h2>
            </div>
            <div className="p-6">
              {suppliers.length === 0 ? (
                <div className="text-center py-8">
                  <p className="text-gray-400">No active suppliers yet.</p>
                </div>
              ) : (
                <div className="space-y-4">                  {suppliers.map((supplier) => (
                    <div key={supplier.id} className="bg-zinc-800/50 border border-gray-700 rounded-lg p-6">
                      <div className="flex items-start justify-between mb-4">
                        <div>
                          <h3 className="text-lg font-medium text-white mb-1">{supplier.companyName}</h3>
                          <p className="text-gray-400 mb-2">{supplier.email}</p>
                          <div className="flex items-center space-x-4">
                            <span className="text-gray-400 text-sm">Contact: {supplier.contactPerson}</span>
                          </div>
                          <button
                            type="button"
                            onClick={() => toggleSupplierSuspension(supplier)}
                            className={`mt-4 rounded-lg px-4 py-2 text-sm font-semibold text-white ${
                              supplier.status === 'active'
                                ? 'bg-red-600 hover:bg-red-500'
                                : 'bg-green-600 hover:bg-green-500'
                            }`}
                          >
                            {supplier.status === 'active' ? 'Suspend Supplier' : 'Restore Supplier'}
                          </button>
                        </div>
                        <span className={`px-3 py-1 text-sm rounded-full border ${getStatusBadge(supplier.status)}`}>
                          {supplier.status}
                        </span>
                      </div>
                      
                      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-4">
                        <div>
                          <span className="text-gray-400 text-sm">Joined:</span>
                          <p className="text-white">{new Date(supplier.joinedDate).toLocaleDateString()}</p>
                        </div>
                        <div>
                          <span className="text-gray-400 text-sm">Products:</span>
                          <p className="text-white">{supplier.totalProducts}</p>
                        </div>
                        <div>
                          <span className="text-gray-400 text-sm">Total Sales:</span>
                          <p className="text-white">${supplier.totalSales.toLocaleString()}</p>
                        </div>
                        <div>
                          <span className="text-gray-400 text-sm">Rating:</span>
                          <p className="text-white">{supplier.rating}/5.0</p>
                        </div>
                      </div>
                      
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
                        <div>
                          <span className="text-gray-400">Phone:</span>
                          <p className="text-white">{supplier.phone}</p>
                        </div>
                        <div>
                          <span className="text-gray-400">Categories:</span>
                          <div className="flex flex-wrap gap-1 mt-1">
                            {supplier.productCategories.map((category, index) => (
                              <span key={index} className="bg-zinc-700 text-gray-300 px-2 py-1 rounded text-xs">
                                {category}
                              </span>
                            ))}
                          </div>
                        </div>
                      </div>
                      
                      <div className="mt-4 text-sm">
                        <span className="text-gray-400">Address:</span>
                        <p className="text-white">{supplier.address}</p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}


// Disable footer for Kingdom pages
(KingdomSuppliers as any).showFooter = false;