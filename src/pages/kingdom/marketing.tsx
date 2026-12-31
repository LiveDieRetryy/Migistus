import { useState, useEffect } from 'react';
import Head from 'next/head';
import DashboardLayout from '@/components/DashboardLayout';
import { useRouter } from 'next/router';
import EmailTemplateBuilder from '@/components/admin/EmailTemplateBuilder';

interface EmailCampaign {
  id: string;
  subject: string;
  content: string;
  recipients: string;
  name: string;
  status: 'draft' | 'scheduled' | 'sending' | 'completed' | 'sent';
  createdAt: string;
  sentAt?: string;
  scheduledFor?: string;
}

interface MarketingStats {
  optedInUsers: number;
  totalCampaigns: number;
  campaignsSent: number;
  avgOpenRate: number;
}

export default function KingdomMarketing() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'campaigns' | 'templates'>('campaigns');
  const [campaigns, setCampaigns] = useState<EmailCampaign[]>([]);
  const [stats, setStats] = useState<MarketingStats>({
    optedInUsers: 0,
    totalCampaigns: 0,
    campaignsSent: 0,
    avgOpenRate: 0
  });
  const [newCampaign, setNewCampaign] = useState({
    name: '',
    subject: '',
    content: '',
    recipients: 'all',
    channel: 'inbox',
  });
  const [sending, setSending] = useState(false);
  const [confirmed, setConfirmed] = useState(false);
  const [lastDelivery, setLastDelivery] = useState('');
  const [showCreateForm, setShowCreateForm] = useState(false);

  useEffect(() => {
    setLoading(false);
    loadMarketingData();
  }, [router]);

  const loadMarketingData = async () => {
    try {
      // Load user stats
      const usersResponse = await fetch('/api/admin/stats/users');
      const usersData = await usersResponse.json();

      const campaignsResponse = await fetch('/api/marketing/campaigns');
      const campaignsPayload = campaignsResponse.ok ? await campaignsResponse.json() : { campaigns: [] };
      const campaignsData = (campaignsPayload.campaigns || []).map((campaign: any) => ({
        ...campaign,
        id: String(campaign.id),
        recipients: campaign.target_tier || 'All users',
        createdAt: campaign.created_at,
        sentAt: campaign.sent_at,
      }));
      setCampaigns(campaignsData);

      setStats({
        optedInUsers: usersData.optedInMarketing || 0,
        totalCampaigns: campaignsData.length,
        campaignsSent: campaignsData.filter((c: EmailCampaign) => c.status === 'sent' || c.status === 'completed').length,
        avgOpenRate: 0.15 // Mock data
      });
    } catch (error) {
      console.error('Failed to load marketing data:', error);
    }
  };

  const handleCreateCampaign = async () => {
    if (!newCampaign.name || !newCampaign.subject || !newCampaign.content || !confirmed || sending) return;
    setSending(true);
    setLastDelivery('');
    try {
      const previewResponse = await fetch('/api/marketing/campaigns', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: newCampaign.name,
          subject: newCampaign.subject,
          content: newCampaign.content,
          channel: newCampaign.channel,
          targetAudience: { type: newCampaign.recipients === 'all' || newCampaign.recipients === 'marketing_optin' ? newCampaign.recipients : 'specific_tiers', tiers: newCampaign.recipients === 'all' || newCampaign.recipients === 'marketing_optin' ? [] : [newCampaign.recipients] },
          previewOnly: true,
          sendImmediately: true,
        }),
      });
      const previewData = await previewResponse.json();
      if (!previewResponse.ok) throw new Error(previewData.error || 'Failed to preview audience');
      const approved = window.confirm(
        `Send this campaign to ${previewData.preview.recipientCount} users?\nInbox recipients: ${previewData.preview.inboxRecipients}\nEmail recipients: ${previewData.preview.emailRecipients}`
      );
      if (!approved) return;
      const confirmationReason = window.prompt('Reason and intended outcome for this campaign');
      if (!confirmationReason || confirmationReason.trim().length < 10) return;
      const tierAudience = ['Initiate', 'Guild', 'MIGISTUS', 'Supplier'].includes(newCampaign.recipients)
        ? 'specific_tiers'
        : newCampaign.recipients;
      const response = await fetch('/api/marketing/campaigns', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: newCampaign.name,
          subject: newCampaign.subject,
          content: newCampaign.content,
          channel: newCampaign.channel,
          targetAudience: {
            type: tierAudience,
            tiers: tierAudience === 'specific_tiers' ? [newCampaign.recipients] : [],
          },
          sendImmediately: true,
          confirmationReason,
        }),
      });
      const data = await response.json();
      if (response.status === 202) {
        throw new Error('Approval requested. Retry after the Master Admin approves the campaign.');
      }
      if (!response.ok) {
        throw new Error(data.error || 'Campaign failed');
      }
      if (data.delivery) {
        setLastDelivery(
          `Delivered to ${data.delivery.targeted} users: ${data.delivery.inbox} inbox messages, ${data.delivery.emailQueued} opted-in emails queued.`
        );
      }
      setNewCampaign({ name: '', subject: '', content: '', recipients: 'all', channel: 'inbox' });
      setConfirmed(false);
      setShowCreateForm(false);
      await loadMarketingData();
    } catch (error) {
      setLastDelivery(error instanceof Error ? error.message : 'Campaign failed');
    } finally {
      setSending(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-black text-yellow-400 text-2xl">
        Loading royal marketing...
      </div>
    );
  }

  return (
    <DashboardLayout>
      <Head>
        <title>Royal Marketing - The King's Domain</title>
      </Head>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-[#FFD700] mb-2">📧 Royal Marketing</h1>
          <p className="text-zinc-400">Send staff announcements through user inboxes and opted-in email.</p>
        </div>

        {/* Tab Navigation */}
        <div className="flex gap-4 mb-8 border-b border-zinc-700">
          <button
            onClick={() => setActiveTab('campaigns')}
            className={`px-6 py-3 font-semibold transition ${
              activeTab === 'campaigns'
                ? 'text-yellow-400 border-b-2 border-yellow-400'
                : 'text-zinc-400 hover:text-zinc-300'
            }`}
          >
            📬 Campaigns
          </button>
          <button
            onClick={() => setActiveTab('templates')}
            className={`px-6 py-3 font-semibold transition ${
              activeTab === 'templates'
                ? 'text-yellow-400 border-b-2 border-yellow-400'
                : 'text-zinc-400 hover:text-zinc-300'
            }`}
          >
            📧 Email Templates
          </button>
        </div>

        {/* Campaigns Tab */}
        {activeTab === 'campaigns' && (
          <>
        {/* Marketing Stats */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8">
          <div className="bg-zinc-900 border border-yellow-500 rounded-lg p-6">
            <h3 className="text-yellow-400 text-sm font-medium mb-2">Opted-In Users</h3>
            <p className="text-2xl font-bold text-white">{stats.optedInUsers}</p>
          </div>
          <div className="bg-zinc-900 border border-yellow-500 rounded-lg p-6">
            <h3 className="text-yellow-400 text-sm font-medium mb-2">Total Campaigns</h3>
            <p className="text-2xl font-bold text-white">{stats.totalCampaigns}</p>
          </div>
          <div className="bg-zinc-900 border border-yellow-500 rounded-lg p-6">
            <h3 className="text-yellow-400 text-sm font-medium mb-2">Campaigns Sent</h3>
            <p className="text-2xl font-bold text-white">{stats.campaignsSent}</p>
          </div>
          <div className="bg-zinc-900 border border-yellow-500 rounded-lg p-6">
            <h3 className="text-yellow-400 text-sm font-medium mb-2">Avg Open Rate</h3>
            <p className="text-2xl font-bold text-white">{(stats.avgOpenRate * 100).toFixed(1)}%</p>
          </div>
        </div>

        {/* Create Campaign Button */}
        <div className="mb-6">
          <button
            onClick={() => setShowCreateForm(!showCreateForm)}
            className="bg-yellow-600 hover:bg-yellow-700 text-black px-6 py-3 rounded-lg font-medium transition"
          >
            {showCreateForm ? 'Cancel' : '+ Create New Campaign'}
          </button>
        </div>

        {/* Create Campaign Form */}
        {showCreateForm && (
          <div className="bg-zinc-900 border border-yellow-500 rounded-lg p-6 mb-8">
            <h3 className="text-xl font-semibold text-yellow-400 mb-4">Create Email Campaign</h3>
            <div className="space-y-4">
              {lastDelivery && (
                <div className="rounded-lg border border-yellow-500/30 bg-yellow-500/10 p-3 text-sm text-yellow-200">
                  {lastDelivery}
                </div>
              )}
              <div>
                <label className="block text-sm font-medium text-zinc-300 mb-2">Campaign Name</label>
                <input
                  type="text"
                  value={newCampaign.name}
                  onChange={(e) => setNewCampaign({...newCampaign, name: e.target.value})}
                  className="w-full px-3 py-2 border border-zinc-600 rounded-md bg-zinc-800 text-white"
                  placeholder="Internal campaign name"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-zinc-300 mb-2">Subject</label>
                <input
                  type="text"
                  value={newCampaign.subject}
                  onChange={(e) => setNewCampaign({...newCampaign, subject: e.target.value})}
                  className="w-full px-3 py-2 border border-zinc-600 rounded-md bg-zinc-800 text-white"
                  placeholder="Message title or email subject..."
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-zinc-300 mb-2">Content</label>
                <textarea
                  value={newCampaign.content}
                  onChange={(e) => setNewCampaign({...newCampaign, content: e.target.value})}
                  rows={6}
                  className="w-full px-3 py-2 border border-zinc-600 rounded-md bg-zinc-800 text-white"
                  placeholder="Message content. Tokens: {{firstName}}, {{username}}, {{tier}}"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-zinc-300 mb-2">Recipients</label>
                <select
                  value={newCampaign.recipients}
                  onChange={(e) => setNewCampaign({...newCampaign, recipients: e.target.value})}
                  className="w-full px-3 py-2 border border-zinc-600 rounded-md bg-zinc-800 text-white"
                >
                  <option value="all">All Active Users</option>
                  <option value="marketing_optin">Email Opted-In Users</option>
                  <option value="Initiate">Initiate Members</option>
                  <option value="Guild">Guild Members</option>
                  <option value="MIGISTUS">MIGISTUS Members</option>
                  <option value="Supplier">Suppliers</option>
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-zinc-300 mb-2">Delivery Channel</label>
                <select
                  value={newCampaign.channel}
                  onChange={(e) => setNewCampaign({...newCampaign, channel: e.target.value})}
                  className="w-full px-3 py-2 border border-zinc-600 rounded-md bg-zinc-800 text-white"
                >
                  <option value="inbox">In-App Inbox (all targeted users)</option>
                  <option value="email">Email (opted-in users only)</option>
                  <option value="both">Inbox + Opted-In Email</option>
                </select>
              </div>
              <label className="flex items-start gap-3 rounded-lg border border-zinc-700 bg-black/20 p-3 text-sm text-zinc-300">
                <input
                  type="checkbox"
                  checked={confirmed}
                  onChange={(event) => setConfirmed(event.target.checked)}
                  className="mt-0.5 accent-yellow-500"
                />
                I confirmed the audience and channel. In-app messages reach every targeted active user; emails are sent only to marketing opt-ins.
              </label>
              <div className="flex space-x-4">
                <button
                  onClick={handleCreateCampaign}
                  disabled={!confirmed || sending}
                  className="bg-yellow-600 hover:bg-yellow-700 disabled:opacity-50 text-black px-6 py-2 rounded-lg transition"
                >
                  {sending ? 'Sending Campaign...' : 'Send Campaign Now'}
                </button>
                <button
                  onClick={() => setShowCreateForm(false)}
                  className="bg-zinc-700 hover:bg-zinc-600 text-white px-6 py-2 rounded-lg transition"
                >
                  Cancel
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Campaigns List */}
        <div className="bg-zinc-900 border border-yellow-500 rounded-lg overflow-hidden">
          <div className="px-6 py-4 border-b border-zinc-700">
            <h3 className="text-xl font-semibold text-yellow-400">Email Campaigns</h3>
          </div>
          <div className="divide-y divide-zinc-700">
            {campaigns.length === 0 ? (
              <div className="px-6 py-8 text-center text-zinc-400">
                No campaigns created yet. Create your first campaign to reach your subjects!
              </div>
            ) : (
              campaigns.map(campaign => (
                <div key={campaign.id} className="px-6 py-4">
                  <div className="flex items-center justify-between">
                    <div className="flex-1">
                      <h4 className="text-white font-medium">{campaign.subject}</h4>
                      <p className="text-zinc-400 text-sm mt-1">
                        Recipients: {campaign.recipients} • Created: {new Date(campaign.createdAt).toLocaleDateString()}
                      </p>
                      <div className="mt-2">
                        <span className={`inline-flex px-2 py-1 text-xs font-medium rounded-full ${
                          campaign.status === 'sent' 
                            ? 'bg-green-100 text-green-800' 
                            : campaign.status === 'scheduled'
                            ? 'bg-blue-100 text-blue-800'
                            : 'bg-gray-100 text-gray-800'
                        }`}>
                          {campaign.status.charAt(0).toUpperCase() + campaign.status.slice(1)}
                        </span>
                        {campaign.sentAt && (
                          <span className="ml-2 text-xs text-zinc-400">
                            Sent: {new Date(campaign.sentAt).toLocaleString()}
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="flex space-x-2">
                    </div>
                  </div>
                  <div className="mt-3 text-zinc-300 text-sm bg-zinc-800 p-3 rounded border">
                    {campaign.content.substring(0, 200)}
                    {campaign.content.length > 200 && '...'}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
        </>
        )}

        {/* Templates Tab */}
        {activeTab === 'templates' && (
          <EmailTemplateBuilder />
        )}
      </div>
    </DashboardLayout>
  );
}


// Disable footer for Kingdom pages
(KingdomMarketing as any).showFooter = false;