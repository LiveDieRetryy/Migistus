import { useState, useEffect } from 'react';
import { AlertCircle, CheckCircle2, Copy, Settings } from 'lucide-react';

export default function BetaSettingsPanel() {
  const [betaModeEnabled, setBetaModeEnabled] = useState(true);
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState(false);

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

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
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
                ? 'Password protection is ENABLED - users need password MIG2027'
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
          <p className="text-sm font-medium text-gray-900">How to Change Beta Mode</p>
        </div>
        <p className="text-sm text-gray-600 mb-4">
          Beta mode requires environment variable configuration and redeployment. Follow these steps:
        </p>

        <ol className="space-y-3 ml-5 list-decimal text-sm text-gray-700">
          <li>Update your environment configuration</li>
          <li>Add or modify the environment variable</li>
          <li>Redeploy your application</li>
        </ol>
      </div>

      <div className="space-y-3">
        <div className="text-sm font-medium text-gray-900">Environment Variable to Set:</div>

        <div className="bg-white border border-gray-200 rounded-lg p-4 font-mono text-xs">
          <div className="flex items-center justify-between">
            <span>
              <span className="text-blue-600">NEXT_PUBLIC_BETA_MODE_ENABLED</span>
              <span className="text-gray-500">=</span>
              <span className="text-green-600">{betaModeEnabled ? 'true' : 'false'}</span>
            </span>
            <button
              onClick={() => copyToClipboard(`NEXT_PUBLIC_BETA_MODE_ENABLED=${betaModeEnabled ? 'true' : 'false'}`)}
              className="ml-2 p-1 hover:bg-gray-100 rounded transition-colors"
              title="Copy to clipboard"
            >
              {copied ? (
                <CheckCircle2 className="w-4 h-4 text-green-600" />
              ) : (
                <Copy className="w-4 h-4 text-gray-400" />
              )}
            </button>
          </div>
        </div>

        <div className="pt-2">
          <p className="text-xs text-gray-500 mb-2">To toggle beta mode, change the value to:</p>
          <div className="bg-white border border-gray-200 rounded-lg p-4 font-mono text-xs">
            <div className="flex items-center justify-between">
              <span>
                <span className="text-blue-600">NEXT_PUBLIC_BETA_MODE_ENABLED</span>
                <span className="text-gray-500">=</span>
                <span className="text-green-600">{betaModeEnabled ? 'false' : 'true'}</span>
              </span>
              <button
                onClick={() => copyToClipboard(`NEXT_PUBLIC_BETA_MODE_ENABLED=${betaModeEnabled ? 'false' : 'true'}`)}
                className="ml-2 p-1 hover:bg-gray-100 rounded transition-colors"
                title="Copy to clipboard"
              >
                {copied ? (
                  <CheckCircle2 className="w-4 h-4 text-green-600" />
                ) : (
                  <Copy className="w-4 h-4 text-gray-400" />
                )}
              </button>
            </div>
          </div>
        </div>
      </div>

      <div className="mt-6 p-4 bg-blue-50 border border-blue-200 rounded-lg">
        <p className="text-sm text-blue-900">
          <strong>Current Password:</strong> MIG2027 (change via BETA_PASSWORD environment variable)
        </p>
      </div>

      <div className="mt-4 p-4 bg-gray-100 rounded-lg">
        <p className="text-xs text-gray-600">
          After updating the environment variable, redeploy your application for changes to take effect.
        </p>
      </div>
    </div>
  );
}
