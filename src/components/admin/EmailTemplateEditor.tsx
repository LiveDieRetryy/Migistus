'use client';

import React, { useState, useEffect } from 'react';

interface EmailTemplate {
  id: string;
  name: string;
  subject: string;
  description: string;
  variables: string[];
}

interface TemplateBlock {
  id: string;
  type: 'heading' | 'paragraph' | 'button' | 'image' | 'divider' | 'list';
  content: string;
  style?: Record<string, string>;
}

interface TemplateContent {
  subject: string;
  blocks: TemplateBlock[];
}

export default function EmailTemplateBuilder() {
  const [templates, setTemplates] = useState<EmailTemplate[]>([]);
  const [selectedTemplate, setSelectedTemplate] = useState<EmailTemplate | null>(null);
  const [content, setContent] = useState<TemplateContent>({ subject: '', blocks: [] });
  const [loading, setLoading] = useState(true);
  const [previewMode, setPreviewMode] = useState(false);
  const [showBlockMenu, setShowBlockMenu] = useState(false);

  useEffect(() => {
    fetchTemplates();
  }, []);

  const fetchTemplates = async () => {
    try {
      const response = await fetch('/api/admin/email-templates');
      if (response.ok) {
        const data = await response.json();
        setTemplates(data);
      }
    } catch (error) {
      console.error('Failed to fetch templates:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleSelectTemplate = (template: EmailTemplate) => {
    setSelectedTemplate(template);
    setContent({
      subject: template.subject,
      blocks: [
        {
          id: '1',
          type: 'heading',
          content: template.name,
          style: { color: '#FFD700', fontSize: '24px', textAlign: 'center' },
        },
        {
          id: '2',
          type: 'paragraph',
          content: template.description,
          style: { color: '#d4d4d8', fontSize: '14px' },
        },
      ],
    });
    setPreviewMode(false);
  };

  const addBlock = (type: TemplateBlock['type']) => {
    const newBlock: TemplateBlock = {
      id: Date.now().toString(),
      type,
      content: `Add ${type} content here...`,
      style: {},
    };
    setContent({
      ...content,
      blocks: [...content.blocks, newBlock],
    });
    setShowBlockMenu(false);
  };

  const updateBlock = (id: string, blockContent: string) => {
    setContent({
      ...content,
      blocks: content.blocks.map((block) =>
        block.id === id ? { ...block, content: blockContent } : block
      ),
    });
  };

  const deleteBlock = (id: string) => {
    setContent({
      ...content,
      blocks: content.blocks.filter((block) => block.id !== id),
    });
  };

  const renderBlock = (block: TemplateBlock) => {
    const baseStyle = {
      padding: '15px 0',
      ...block.style,
    };

    switch (block.type) {
      case 'heading':
        return <h2 style={baseStyle}>{block.content}</h2>;
      case 'paragraph':
        return <p style={baseStyle}>{block.content}</p>;
      case 'button':
        return (
          <div style={{ textAlign: 'center', ...baseStyle }}>
            <a
              href="#"
              style={{
                display: 'inline-block',
                background: 'linear-gradient(135deg, #FFD700 0%, #B8860B 100%)',
                color: '#000',
                padding: '10px 20px',
                borderRadius: '6px',
                textDecoration: 'none',
                fontWeight: 'bold',
              }}
            >
              {block.content}
            </a>
          </div>
        );
      case 'divider':
        return <hr style={{ borderColor: '#3f3f46', margin: '20px 0' }} />;
      case 'list':
        return (
          <ul style={{ ...baseStyle, paddingLeft: '20px' }}>
            {block.content.split('\n').map((item, i) => (
              <li key={i}>{item}</li>
            ))}
          </ul>
        );
      default:
        return null;
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-zinc-900 via-zinc-950 to-black p-8">
      {/* Header */}
      <div className="mb-8">
        <h1 className="text-4xl font-bold text-yellow-400 mb-2 font-[Cinzel]">Email Template Builder</h1>
        <p className="text-gray-400">Create beautiful emails with MIGISTUS branding</p>
      </div>

      <div className="grid grid-cols-12 gap-6">
        {/* Sidebar */}
        <div className="col-span-3 space-y-6">
          {/* Template List */}
          <div className="bg-zinc-800/50 border border-zinc-700 rounded-lg p-6">
            <h2 className="text-xl font-bold text-yellow-400 mb-4">Templates</h2>
            <div className="space-y-2 max-h-96 overflow-y-auto">
              {loading ? (
                <div className="text-gray-400 text-sm">Loading...</div>
              ) : (
                templates.map((template) => (
                  <button
                    key={template.id}
                    onClick={() => handleSelectTemplate(template)}
                    className={`w-full text-left p-3 rounded-lg transition text-sm ${
                      selectedTemplate?.id === template.id
                        ? 'bg-yellow-500/20 border border-yellow-500 text-yellow-400'
                        : 'bg-zinc-700/30 border border-zinc-700 text-gray-300 hover:bg-zinc-700/50'
                    }`}
                  >
                    <div className="font-semibold">{template.name}</div>
                    <div className="text-xs text-gray-400 mt-1 line-clamp-2">{template.description}</div>
                  </button>
                ))
              )}
            </div>
          </div>

          {/* Variables */}
          {selectedTemplate && (
            <div className="bg-zinc-800/50 border border-zinc-700 rounded-lg p-6">
              <h3 className="text-sm font-bold text-yellow-400 mb-3">Variables</h3>
              <div className="space-y-2">
                {selectedTemplate.variables.map((variable) => (
                  <div
                    key={variable}
                    className="bg-zinc-900 border border-yellow-500/30 rounded px-3 py-2 text-xs text-yellow-300 font-mono cursor-pointer hover:bg-zinc-800 transition"
                    onClick={() => {
                      navigator.clipboard.writeText(`\${${variable}}`);
                    }}
                  >
                    ${'{' + variable + '}'}
                  </div>
                ))}
              </div>
              <p className="text-xs text-gray-500 mt-3">Click to copy variable</p>
            </div>
          )}
        </div>

        {/* Main Editor */}
        <div className="col-span-9">
          {selectedTemplate ? (
            <div className="space-y-6">
              {/* Controls */}
              <div className="flex gap-3">
                <button
                  onClick={() => setPreviewMode(false)}
                  className={`px-4 py-2 rounded-lg font-semibold transition ${
                    !previewMode
                      ? 'bg-yellow-500 text-black hover:bg-yellow-600'
                      : 'bg-zinc-700 text-gray-300 hover:bg-zinc-600'
                  }`}
                >
                  ✏️ Edit
                </button>
                <button
                  onClick={() => setPreviewMode(true)}
                  className={`px-4 py-2 rounded-lg font-semibold transition ${
                    previewMode
                      ? 'bg-yellow-500 text-black hover:bg-yellow-600'
                      : 'bg-zinc-700 text-gray-300 hover:bg-zinc-600'
                  }`}
                >
                  👁️ Preview
                </button>
                <button className="ml-auto px-4 py-2 bg-green-600 hover:bg-green-700 text-white rounded-lg font-semibold transition">
                  💾 Save
                </button>
              </div>

              {/* Subject */}
              <div className="bg-zinc-800/50 border border-zinc-700 rounded-lg p-6">
                <label className="block text-sm font-semibold text-yellow-400 mb-2">Subject Line</label>
                <input
                  type="text"
                  value={content.subject}
                  onChange={(e) => setContent({ ...content, subject: e.target.value })}
                  className="w-full bg-zinc-900 border border-zinc-600 rounded-lg px-4 py-2 text-white focus:outline-none focus:border-yellow-500"
                  placeholder="Email subject..."
                />
              </div>

              {/* Editor/Preview */}
              {!previewMode ? (
                <div className="space-y-4">
                  {/* Add Block Button */}
                  <div className="relative">
                    <button
                      onClick={() => setShowBlockMenu(!showBlockMenu)}
                      className="w-full bg-yellow-500/20 hover:bg-yellow-500/30 border border-yellow-500/50 text-yellow-400 font-semibold py-2 px-4 rounded-lg transition"
                    >
                      + Add Block
                    </button>
                    {showBlockMenu && (
                      <div className="absolute top-full mt-2 w-full bg-zinc-800 border border-zinc-700 rounded-lg shadow-lg z-10">
                        {[
                          { type: 'heading' as const, label: '📝 Heading' },
                          { type: 'paragraph' as const, label: '📄 Paragraph' },
                          { type: 'button' as const, label: '🔘 Button' },
                          { type: 'list' as const, label: '📋 List' },
                          { type: 'divider' as const, label: '➖ Divider' },
                        ].map(({ type, label }) => (
                          <button
                            key={type}
                            onClick={() => addBlock(type)}
                            className="w-full text-left px-4 py-2 text-gray-300 hover:bg-yellow-500/20 hover:text-yellow-400 transition"
                          >
                            {label}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Blocks Editor */}
                  <div className="space-y-3">
                    {content.blocks.map((block) => (
                      <div
                        key={block.id}
                        className="bg-zinc-800/50 border border-zinc-700 rounded-lg p-4 space-y-3"
                      >
                        <div className="flex justify-between items-center">
                          <span className="text-xs font-semibold text-yellow-400 uppercase">{block.type}</span>
                          <button
                            onClick={() => deleteBlock(block.id)}
                            className="text-red-400 hover:text-red-300 transition text-sm"
                          >
                            ✕ Delete
                          </button>
                        </div>
                        <textarea
                          value={block.content}
                          onChange={(e) => updateBlock(block.id, e.target.value)}
                          className="w-full bg-zinc-900 border border-zinc-600 rounded px-3 py-2 text-white text-sm focus:outline-none focus:border-yellow-500 h-20"
                        />
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="bg-gradient-to-b from-zinc-900 to-black rounded-lg p-8 border border-zinc-700">
                  <div
                    className="max-w-2xl mx-auto bg-white rounded-lg p-6 shadow-lg text-gray-900"
                    style={{
                      fontFamily: 'Segoe UI, Arial, sans-serif',
                      backgroundColor: '#27272a',
                      color: '#e4e4e7',
                    }}
                  >
                    {/* Header */}
                    <div
                      style={{
                        background: 'linear-gradient(135deg, #27272a 0%, #18181b 100%)',
                        padding: '30px',
                        textAlign: 'center',
                        borderBottom: '3px solid #FFD700',
                        marginBottom: '20px',
                      }}
                    >
                      <div style={{ fontSize: '24px', color: '#FFD700', fontWeight: 'bold', marginBottom: '10px' }}>
                        MIGISTUS
                      </div>
                      <h1 style={{ fontSize: '20px', color: '#FFD700', margin: 0 }}>{content.subject}</h1>
                    </div>

                    {/* Content */}
                    <div>
                      {content.blocks.map((block) => (
                        <div key={block.id} style={{ marginBottom: '15px' }}>
                          {renderBlock(block)}
                        </div>
                      ))}
                    </div>

                    {/* Footer */}
                    <div
                      style={{
                        marginTop: '30px',
                        paddingTop: '20px',
                        borderTop: '1px solid #3f3f46',
                        textAlign: 'center',
                        fontSize: '12px',
                        color: '#a1a1aa',
                      }}
                    >
                      © {new Date().getFullYear()} MIGISTUS. All rights reserved.
                    </div>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="bg-zinc-800/50 border border-zinc-700 rounded-lg p-12 text-center">
              <div className="text-yellow-400 text-6xl mb-4">📧</div>
              <h3 className="text-xl font-bold text-gray-300 mb-2">Select a Template</h3>
              <p className="text-gray-400">Choose an email template to begin editing</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
