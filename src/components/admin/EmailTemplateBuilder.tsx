'use client';

import React, { useState, useEffect } from 'react';

interface EmailTemplate {
  id: string;
  name: string;
  subject: string;
  description: string;
  variables: string[];
}

export default function EmailTemplateBuilder() {
  const [templates, setTemplates] = useState<EmailTemplate[]>([]);
  const [selectedTemplate, setSelectedTemplate] = useState<EmailTemplate | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchTemplates();
  }, []);

  const fetchTemplates = async () => {
    try {
      const response = await fetch('/api/admin/email-templates');
      if (response.ok) {
        const data = await response.json();
        setTemplates(data);
        if (data.length > 0) {
          setSelectedTemplate(data[0]);
        }
      }
    } catch (error) {
      console.error('Failed to fetch templates:', error);
    } finally {
      setLoading(false);
    }
  };

  const getTemplatePreviewContent = (template: EmailTemplate | null) => {
    if (!template) return '';

    // Add rich preview sections based on template type
    const previewSections: Record<string, string> = {
      welcome: `
        <div style="background: linear-gradient(135deg, rgba(255, 215, 0, 0.08) 0%, rgba(184, 134, 11, 0.04) 100%); border-left: 4px solid #FFD700; border-radius: 8px; padding: 25px; margin: 25px 0; border: 1px solid rgba(255, 215, 0, 0.2);">
          <h3 style="font-family: 'Cinzel', serif; color: #FFD700; font-size: 16px; margin: 0 0 20px 0; text-transform: uppercase; letter-spacing: 1px;">Your Benefits</h3>
          <ul style="margin: 0; padding-left: 0; list-style: none; color: #d4d4d8;"><li style="margin-bottom: 12px; padding-left: 25px; position: relative;"><span style="position: absolute; left: 0; color: #FFD700;">✦</span><strong>Vote on Products</strong> - Shape what gets created</li><li style="margin-bottom: 12px; padding-left: 25px; position: relative;"><span style="position: absolute; left: 0; color: #FFD700;">✦</span><strong>Exclusive Drops</strong> - Access limited releases first</li></ul>
        </div>
      `,
      emailVerification: `
        <div style="background: linear-gradient(135deg, #FFD700 0%, #B8860B 100%); border-radius: 12px; padding: 35px; margin: 35px 0; text-align: center; box-shadow: 0 15px 40px rgba(255, 215, 0, 0.2);">
          <div style="font-size: 12px; color: rgba(0, 0, 0, 0.7); margin-bottom: 15px; font-family: 'Cinzel', serif; letter-spacing: 2px; text-transform: uppercase;">VERIFICATION CODE</div>
          <div style="font-size: 48px; font-weight: 700; color: #000; letter-spacing: 8px; font-family: 'Courier New', monospace;">123456</div>
        </div>
      `,
      passwordReset: `
        <div style="background: rgba(255, 215, 0, 0.05); border: 1px solid rgba(255, 215, 0, 0.15); border-radius: 8px; padding: 20px; margin: 25px 0;">
          <h3 style="font-family: 'Cinzel', serif; color: #FFD700; font-size: 14px; margin: 0 0 15px 0; text-transform: uppercase;">Strong Password Tips</h3>
          <ul style="margin: 0; padding-left: 20px; color: #d4d4d8;"><li style="font-size: 14px;">Use at least 12 characters</li><li style="font-size: 14px;">Mix uppercase, lowercase, numbers, and symbols</li></ul>
        </div>
      `,
      orderConfirmation: `
        <div style="background: linear-gradient(135deg, rgba(255, 215, 0, 0.08) 0%, rgba(184, 134, 11, 0.04) 100%); border: 1px solid rgba(255, 215, 0, 0.2); border-radius: 12px; padding: 30px; margin: 25px 0;">
          <div style="margin-bottom: 20px;"><div style="font-family: 'Cinzel', serif; font-size: 12px; color: #FFD700; letter-spacing: 1px; text-transform: uppercase; margin-bottom: 8px;">ORDER NUMBER</div><div style="font-size: 20px; font-weight: 700; color: #FFD700;">ORDER-12345</div></div>
          <div style="margin-bottom: 20px;"><div style="font-family: 'Cinzel', serif; font-size: 12px; color: #FFD700; text-transform: uppercase; margin-bottom: 8px;">ORDER TOTAL</div><div style="font-size: 20px; font-weight: 700; color: #FFD700;">$299.99</div></div>
          <div style="font-size: 14px; color: #d4d4d8;">📦 <strong>Processing</strong> - Your order is being prepared (1-2 hours)</div>
        </div>
      `,
      dropNotification: `
        <div style="background: linear-gradient(135deg, rgba(255, 215, 0, 0.1) 0%, rgba(184, 134, 11, 0.05) 100%); border: 2px solid #FFD700; border-radius: 12px; padding: 35px; margin: 30px 0; text-align: center;">
          <div style="font-family: 'Cinzel', serif; font-size: 28px; color: #FFD700; margin-bottom: 15px; font-weight: 700;">EXCLUSIVE PRODUCT</div>
          <div style="font-size: 13px; color: #FFD700; letter-spacing: 2px; text-transform: uppercase;">Available Now • Members Only</div>
          <div style="margin-top: 15px; color: #d4d4d8;"><strong>⏱️ Limited Availability</strong><br/>Ends in 24 hours</div>
        </div>
      `,
      supplierWelcome: `
        <div style="background: rgba(255, 215, 0, 0.08); border: 1px solid rgba(255, 215, 0, 0.2); border-radius: 8px; padding: 22px; margin: 25px 0;">
          <strong style="color: #FFD700;">Account approved</strong>
          <p style="color: #d4d4d8; margin: 12px 0 0;">Supplier ID: SUP-1042 (reference only). Sign in with the email and password selected during registration; MIGISTUS does not send passwords.</p>
        </div>
        <ol style="color: #d4d4d8; line-height: 1.7;">
          <li>Open the pinned MIGISTUS onboarding conversation.</li>
          <li>Review the Supplier Launch Guide.</li>
          <li>Accept the current Supplier Agreement.</li>
          <li>Submit your first product for approval.</li>
        </ol>
      `,
      supplierApplicationReceived: `
        <div style="background: linear-gradient(135deg, #FFD700 0%, #B8860B 100%); border-radius: 12px; padding: 30px; margin: 25px 0; text-align: center;">
          <div style="font-size: 12px; color: rgba(0,0,0,.7); letter-spacing: 2px;">VERIFICATION CODE</div>
          <div style="font-size: 42px; color: #000; font-weight: 700; letter-spacing: 7px; margin-top: 10px;">123456</div>
        </div>
        <ol style="color: #d4d4d8; line-height: 1.7;">
          <li>Verify your email.</li>
          <li>Sign in to the supplier portal.</li>
          <li>Complete the profile and onboarding checklist.</li>
          <li>Respond in your pinned MIGISTUS inbox with requested documents.</li>
        </ol>
      `,
      supplierApplicationDecision: `
        <div style="background: rgba(255, 215, 0, 0.08); border: 1px solid rgba(255, 215, 0, 0.2); border-radius: 8px; padding: 22px; margin: 25px 0;">
          <strong style="color: #FFD700;">MIGISTUS review notes</strong>
          <p style="color: #d4d4d8; white-space: pre-wrap;">Please provide the requested fulfillment and compliance documents, then reply in your supplier inbox.</p>
        </div>
      `,
      messageNotification: `
        <div style="background: linear-gradient(135deg, rgba(255, 215, 0, 0.08) 0%, rgba(184, 134, 11, 0.04) 100%); border-left: 4px solid #FFD700; border-radius: 8px; padding: 25px; margin: 25px 0; border: 1px solid rgba(255, 215, 0, 0.2);">
          <div style="font-family: 'Cinzel', serif; font-size: 12px; color: #FFD700; letter-spacing: 1px; text-transform: uppercase; margin-bottom: 10px;">MESSAGE FROM SENDER</div>
          <p style="font-size: 15px; color: #d4d4d8; margin: 0; line-height: 1.6; font-style: italic;">"This is a sample message preview from the sender showing what the email content looks like."</p>
        </div>
      `,
    };

    return previewSections[template.id] || '';
  };

  const getLuxuryPreview = (template: EmailTemplate | null): string => {
    if (!template) return '';

    const logoUrl = `${typeof window !== 'undefined' ? window.location.origin : ''}/images/migistus_logo.png`;
    const previewContent = getTemplatePreviewContent(template);
    const varHTML = template.variables.map(v => `<div style="padding: 8px; background: rgba(255, 215, 0, 0.05); border-radius: 4px; border: 1px solid rgba(255, 215, 0, 0.1);"><code style="color: #FFD700; font-size: 12px;">{${v}}}</code></div>`).join('');

    return `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <style>
          @import url('https://fonts.googleapis.com/css2?family=Cinzel:wght@400;600;700&family=Lora:wght@400;500;600&display=swap');
        </style>
      </head>
      <body style="margin: 0; padding: 20px; background: #0a0a0f; font-family: 'Lora', serif;">
        <table cellpadding="0" cellspacing="0" border="0" width="100%" style="background: #0a0a0f;">
          <tr>
            <td align="center">
              <table cellpadding="0" cellspacing="0" border="0" width="600" style="background: linear-gradient(135deg, #1a1a1f 0%, #15151a 100%); border-radius: 16px; overflow: hidden; box-shadow: 0 20px 60px rgba(255, 215, 0, 0.1); border: 1px solid rgba(255, 215, 0, 0.2);">
                <tr>
                  <td style="background: linear-gradient(135deg, rgba(255, 215, 0, 0.1) 0%, rgba(184, 134, 11, 0.05) 100%); border-bottom: 2px solid #FFD700; padding: 50px 40px; text-align: center;">
                    <div style="margin-bottom: 25px;">
                      <img src="${logoUrl}" alt="MIGISTUS Logo" style="height: 120px; width: auto; display: block; margin: 0 auto; filter: drop-shadow(0 0 15px rgba(255, 215, 0, 0.3));">
                    </div>
                    <h1 style="font-family: 'Cinzel', serif; font-size: 32px; color: #FFD700; margin: 25px 0 0 0; font-weight: 700; letter-spacing: 2px; text-shadow: 0 2px 4px rgba(0,0,0,0.5), 0 0 15px rgba(255, 215, 0, 0.3); text-transform: uppercase; line-height: 1.4;">
                      ${template.subject}
                    </h1>
                  </td>
                </tr>
                <tr>
                  <td style="padding: 50px 40px; color: #e4e4e7; background: rgba(0, 0, 0, 0.3);">
                    <h2 style="font-family: 'Cinzel', serif; color: #FFD700; font-size: 22px; margin: 0 0 25px 0; font-weight: 600;">
                      ${template.name}
                    </h2>
                    <p style="font-size: 16px; line-height: 1.8; color: #d4d4d8; margin: 0 0 25px 0;">
                      ${template.description}
                    </p>
                    ${previewContent}
                    <div style="background: linear-gradient(135deg, rgba(255, 215, 0, 0.08) 0%, rgba(184, 134, 11, 0.04) 100%); border-left: 4px solid #FFD700; border-radius: 8px; padding: 25px; margin: 25px 0; border: 1px solid rgba(255, 215, 0, 0.2);">
                      <h3 style="font-family: 'Cinzel', serif; color: #FFD700; font-size: 14px; margin: 0 0 15px 0; text-transform: uppercase; letter-spacing: 1px;">
                        Available Variables
                      </h3>
                      <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 10px;">
                        ${varHTML}
                      </div>
                    </div>
                    <table cellpadding="0" cellspacing="0" border="0" width="100%" style="margin: 35px 0;">
                      <tr>
                        <td align="center">
                          <a href="#" style="display: inline-block; background: linear-gradient(135deg, #FFD700 0%, #B8860B 100%); color: #000; text-decoration: none; padding: 16px 50px; border-radius: 8px; font-family: 'Cinzel', serif; font-size: 15px; font-weight: 600; letter-spacing: 1px; box-shadow: 0 10px 30px rgba(255, 215, 0, 0.3);">
                            CLICK HERE
                          </a>
                        </td>
                      </tr>
                    </table>
                  </td>
                </tr>
                <tr>
                  <td style="background: linear-gradient(135deg, rgba(0, 0, 0, 0.6) 0%, rgba(255, 215, 0, 0.05) 100%); border-top: 2px solid rgba(255, 215, 0, 0.2); padding: 40px; text-align: center;">
                    <p style="font-family: 'Lora', serif; color: #a1a1aa; font-size: 13px; margin: 0 0 15px 0;">
                      Discover the future of community-driven commerce with MIGISTUS.<br/>
                      <span style="color: #71717a; font-size: 12px;">Where community power meets smart shopping.</span>
                    </p>
                    <p style="color: #71717a; font-size: 11px; margin: 15px 0 5px 0;">
                      <strong style="color: #FFD700;">© ${new Date().getFullYear()} MIGISTUS</strong> • All Rights Reserved
                    </p>
                  </td>
                </tr>
              </table>
            </td>
          </tr>
        </table>
      </body>
      </html>
    `;
  };

  if (loading) {
    return (
      <div className="bg-zinc-900 border border-yellow-500 rounded-lg p-8 text-center">
        <div className="text-yellow-400 text-2xl">Loading email templates...</div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-yellow-400 mb-2">Email Templates Library</h2>
        <p className="text-zinc-400">Luxury MIGISTUS email templates with premium branding</p>
      </div>

      <div className="grid grid-cols-12 gap-6">
        <div className="col-span-3">
          <div className="bg-zinc-900 border border-yellow-500 rounded-lg p-6">
            <h3 className="text-lg font-bold text-yellow-400 mb-4">Templates</h3>
            <div className="space-y-2 max-h-96 overflow-y-auto">
              {templates.map((template) => (
                <button
                  key={template.id}
                  onClick={() => setSelectedTemplate(template)}
                  className={`w-full text-left p-3 rounded-lg transition text-sm ${
                    selectedTemplate?.id === template.id
                      ? 'bg-yellow-500/20 border border-yellow-500 text-yellow-400'
                      : 'bg-zinc-800 border border-zinc-700 text-gray-300 hover:bg-zinc-700'
                  }`}
                >
                  <div className="font-semibold">{template.name}</div>
                  <div className="text-xs text-gray-400 mt-1 line-clamp-2">{template.description}</div>
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="col-span-9">
          {selectedTemplate ? (
            <div className="space-y-6">
              <div className="bg-zinc-900 border border-yellow-500 rounded-lg p-6">
                <h2 className="text-xl font-bold text-yellow-400 mb-2">{selectedTemplate.name}</h2>
                <p className="text-gray-300 text-sm">{selectedTemplate.description}</p>
              </div>

              <div className="bg-gradient-to-b from-zinc-900 to-black rounded-lg overflow-hidden border border-yellow-500/30 shadow-xl">
                <div className="bg-gradient-to-r from-yellow-500/10 to-yellow-600/5 px-6 py-3 border-b border-yellow-500/30">
                  <p className="text-sm text-yellow-400 font-semibold">📧 Luxury Email Preview</p>
                </div>
                <iframe
                  srcDoc={getLuxuryPreview(selectedTemplate)}
                  className="w-full border-0"
                  style={{ height: '900px' }}
                  title="Email Preview"
                />
              </div>

              <div className="bg-zinc-900 border border-yellow-500/30 rounded-lg p-6">
                <h3 className="text-sm font-bold text-yellow-400 mb-3 uppercase">Subject Line</h3>
                <div className="bg-black border border-yellow-500/20 rounded px-4 py-3 text-yellow-400 font-mono text-sm break-words">
                  {selectedTemplate.subject}
                </div>
              </div>
            </div>
          ) : (
            <div className="bg-zinc-900 border border-yellow-500 rounded-lg p-12 text-center">
              <div className="text-yellow-400 text-6xl mb-4">📧</div>
              <h3 className="text-xl font-bold text-gray-300 mb-2">No Templates Available</h3>
              <p className="text-gray-400">Select a template from the list to view</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
