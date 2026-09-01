import React, { useState, useEffect } from 'react';
import { PageMetadata } from '../content';

export const PopupApp: React.FC = () => {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [postText, setPostText] = useState('');
  const [selectedChannels, setSelectedChannels] = useState<string[]>(['linkedin', 'twitter']);
  const [pageMeta, setPageMeta] = useState<PageMetadata | null>(null);
  const [scheduledDate, setScheduledDate] = useState('');
  const [success, setSuccess] = useState(false);

  useEffect(() => {
    // 1. Check if there is pendingShare from context menus
    chrome.storage.local.get(['pendingShare'], (res) => {
      if (res.pendingShare) {
        const share = res.pendingShare;
        if (share.selectedText) {
          setPostText(`"${share.selectedText}"\n\nvia ${share.pageUrl}`);
        } else {
          setPostText(`${share.pageTitle}\n\n${share.pageUrl}`);
        }
        setPageMeta({
          title: share.pageTitle,
          description: '',
          url: share.pageUrl,
          image: share.srcUrl,
        });
        chrome.storage.local.remove('pendingShare');
        setLoading(false);
      } else {
        // 2. Query active tab for metadata
        chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
          const tab = tabs[0];
          if (tab?.id) {
            chrome.tabs.sendMessage(tab.id, { action: 'extract_metadata' }, (meta: PageMetadata) => {
              if (meta) {
                setPageMeta(meta);
                setPostText(`${meta.title}\n\n${meta.url}`);
              }
              setLoading(false);
            });
          } else {
            setLoading(false);
          }
        });
      }
    });
  }, []);

  const toggleChannel = (channel: string) => {
    setSelectedChannels((prev) =>
      prev.includes(channel) ? prev.filter((c) => c !== channel) : [...prev, channel]
    );
  };

  const handleSchedule = async () => {
    setSaving(true);
    try {
      // Simulate API call to POST /api/v1/content
      await new Promise((resolve) => setTimeout(resolve, 800));
      setSuccess(true);
      setTimeout(() => {
        window.close();
      }, 1500);
    } catch {
      alert('Failed to schedule post');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div style={{ width: 360, padding: 20, textAlign: 'center', fontFamily: 'system-ui' }}>
        <p>Loading page details...</p>
      </div>
    );
  }

  if (success) {
    return (
      <div style={{ width: 360, padding: 30, textAlign: 'center', fontFamily: 'system-ui' }}>
        <h3 style={{ color: '#10b981', margin: 0 }}>✓ Staged to Voxera Queue!</h3>
        <p style={{ fontSize: 12, color: '#64748b', marginTop: 8 }}>
          Post will publish according to your schedule.
        </p>
      </div>
    );
  }

  return (
    <div style={{ width: 380, padding: 16, fontFamily: 'system-ui, -apple-system, sans-serif' }}>
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <span style={{ fontSize: 16, fontWeight: 800, color: '#4f46e5' }}>VOXERA</span>
          <span style={{ fontSize: 10, background: '#e0e7ff', color: '#4338ca', padding: '2px 6px', borderRadius: 4, fontWeight: 600 }}>
            Curate
          </span>
        </div>
        <span style={{ fontSize: 11, color: '#94a3b8' }}>1-Click Scheduler</span>
      </div>

      {/* Target Channel Selector */}
      <div style={{ marginBottom: 12 }}>
        <label style={{ fontSize: 11, fontWeight: 600, color: '#475569', display: 'block', marginBottom: 6 }}>
          PUBLISH TO CHANNELS:
        </label>
        <div style={{ display: 'flex', gap: 6 }}>
          {['linkedin', 'twitter', 'facebook', 'instagram'].map((channel) => (
            <button
              key={channel}
              type="button"
              onClick={() => toggleChannel(channel)}
              style={{
                fontSize: 11,
                fontWeight: 600,
                textTransform: 'capitalize',
                padding: '4px 10px',
                borderRadius: 6,
                border: selectedChannels.includes(channel) ? '1.5px solid #4f46e5' : '1px solid #cbd5e1',
                background: selectedChannels.includes(channel) ? '#eef2ff' : '#f8fafc',
                color: selectedChannels.includes(channel) ? '#4338ca' : '#64748b',
                cursor: 'pointer',
              }}
            >
              {channel}
            </button>
          ))}
        </div>
      </div>

      {/* Post Textarea */}
      <div style={{ marginBottom: 12 }}>
        <textarea
          rows={5}
          value={postText}
          onChange={(e) => setPostText(e.target.value)}
          placeholder="What would you like to say about this?"
          style={{
            width: '100%',
            boxSizing: 'border-box',
            borderRadius: 8,
            border: '1px solid #cbd5e1',
            padding: 10,
            fontSize: 13,
            fontFamily: 'inherit',
            resize: 'vertical',
          }}
        />
      </div>

      {/* Link Card Preview */}
      {pageMeta && (
        <div
          style={{
            border: '1px solid #e2e8f0',
            borderRadius: 8,
            padding: 8,
            background: '#f8fafc',
            display: 'flex',
            gap: 10,
            marginBottom: 14,
          }}
        >
          {pageMeta.image && (
            <img
              src={pageMeta.image}
              alt=""
              style={{ width: 60, height: 60, objectFit: 'cover', borderRadius: 6 }}
            />
          )}
          <div style={{ overflow: 'hidden', flex: 1 }}>
            <p style={{ margin: 0, fontSize: 12, fontWeight: 700, color: '#1e293b', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
              {pageMeta.title}
            </p>
            <p style={{ margin: '2px 0 0', fontSize: 10, color: '#64748b', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
              {pageMeta.url}
            </p>
          </div>
        </div>
      )}

      {/* Actions */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <input
          type="datetime-local"
          value={scheduledDate}
          onChange={(e) => setScheduledDate(e.target.value)}
          style={{ fontSize: 11, padding: '6px 8px', borderRadius: 6, border: '1px solid #cbd5e1' }}
        />
        <button
          type="button"
          onClick={handleSchedule}
          disabled={saving || !postText.trim() || selectedChannels.length === 0}
          style={{
            background: '#4f46e5',
            color: 'white',
            border: 'none',
            borderRadius: 6,
            padding: '8px 14px',
            fontSize: 12,
            fontWeight: 600,
            cursor: 'pointer',
          }}
        >
          {saving ? 'Scheduling...' : 'Schedule to Queue'}
        </button>
      </div>
    </div>
  );
};
