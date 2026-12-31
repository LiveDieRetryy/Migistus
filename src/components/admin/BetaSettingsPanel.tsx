import { useState, useEffect } from 'react';
import { AlertCircle, Settings } from 'lucide-react';

export default function BetaSettingsPanel() {
  const [betaModeEnabled, setBetaModeEnabled] = useState(true);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchSettings = async () => {
      try {
        const response = await fetch('/api/admin/beta-settings');
        if (response.ok) {
          const data = await response.json();
          setBetaModeEnabled(data.betaModeEnabled);
        }
      } catch (err) {
        console.error('Failed to load beta settings');
      } finally {
        setLoading(false);
      }
    };

    fetchSettings();
  }, []);

  const toggleBetaMode = async () => {
    const enabled = !betaModeEnabled;
    const response = await fetch('/api/admin/beta-settings', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ enabled }),
    });
    const data = await response.json();
    if (!response.ok) {
      alert(data.error || 'Failed to update beta mode');
      return;
    }
    setBetaModeEnabled(enabled);
  };

  if (loading) {
    return (
      <div className="p-6 bg-gray-50 rounded-lg border border-gray-200 animate-pulse">
        <div className="h-4 bg-gray-300 rounded w-1/2 mb-4"></div>
        <div className="h-4 bg-gray-300 rounded w-3/4"></div>
      </div>
    );
  }

  return (
    <div className="bg-gray-50 rounded-lg border border-gray-200 p-6">
      <div className="flex items-start justify-between mb-6">
        <div className="flex items-start gap-3">
          <div className={`mt-1 p-2 rounded-lg ${betaModeEnabled ? 'bg-yellow-100' : 'bg-green-100'}`}>
            <Settings className={betaModeEnabled ? 'w-5 h-5 text-yellow-600' : 'w-5 h-5 text-green-600'} />
          </div>
          <div>
            <h4 className="font-semibold text-gray-900">Beta Access Mode</h4>
            <p className="text-sm text-gray-600 mt-1">
              {betaModeEnabled
                ? 'Password protection is ENABLED - visitors need the configured beta access code'
                : 'Password protection is DISABLED - all users have access'}
            </p>
          </div>
        </div>
        <div className={`px-3 py-1 rounded-full text-xs font-medium ${
          betaModeEnabled
            ? 'bg-yellow-100 text-yellow-800'
            : 'bg-green-100 text-green-800'
        }`}>
          {betaModeEnabled ? 'ENABLED' : 'DISABLED'}
        </div>
      </div>

      <div className="bg-white border border-gray-200 rounded-lg p-4 mb-6">
        <div className="flex items-center gap-2 mb-3">
          <AlertCircle className="w-4 h-4 text-blue-600" />
          <p className="text-sm font-medium text-gray-900">Shared production setting</p>
        </div>
        <p className="text-sm text-gray-600 mb-4">
          This setting is stored in the shared database and applies to the public
          website immediately. Both Kingdom deployments read the same value.
        </p>

        <ol className="space-y-3 ml-5 list-decimal text-sm text-gray-700">
          <li>Toggle the setting below</li>
          <li>Refresh the public website in a clean browser session</li>
          <li>Use the same control to restore the previous state</li>
        </ol>
      </div>

      <div className="space-y-3">
        <button
          onClick={toggleBetaMode}
          className="w-full rounded-lg bg-yellow-500 px-4 py-3 font-semibold text-black hover:bg-yellow-400"
        >
          {betaModeEnabled ? 'Disable public beta protection' : 'Enable public beta protection'}
        </button>
      </div>

      <div className="mt-6 p-4 bg-blue-50 border border-blue-200 rounded-lg">
        <p className="text-sm text-blue-900">
          The beta access code is configured only through the public Vercel
          project's <strong>BETA_PASSWORD</strong> environment variable.
        </p>
      </div>

      <div className="mt-4 p-4 bg-gray-100 rounded-lg">
        <p className="text-xs text-gray-600">
          Changing BETA_PASSWORD requires a public-project redeploy. Kingdom
          never receives or displays the password.
        </p>
      </div>
    </div>
  );
}
