import React, { useState, useEffect } from 'react';
import { PageMetadata } from '../content';

type SocialAccount = {
  id?: string;
  _id?: string;
  provider?: string;
  displayName?: string;
  username?: string;
  accountName?: string;
};

function accountId(account: SocialAccount) {
  return String(account.id || account._id || '');
}

function accountLabel(account: SocialAccount) {
  const name = account.displayName || account.username || account.accountName || account.provider || 'Account';
  return account.provider ? `${name} (${account.provider})` : name;
}

export const PopupApp: React.FC = () => {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [postText, setPostText] = useState('');
  const [accounts, setAccounts] = useState<SocialAccount[]>([]);
  const [selectedAccountIds, setSelectedAccountIds] = useState<string[]>([]);
  const [pageMeta, setPageMeta] = useState<PageMetadata | null>(null);
  const [scheduledDate, setScheduledDate] = useState('');
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [authHint, setAuthHint] = useState<string | null>(null);

  useEffect(() => {
    chrome.storage.local.get(['pendingShare', 'accessToken', 'apiBase'], (res) => {
      const accessToken = res.accessToken as string | undefined;
      const apiBase = res.apiBase as string | undefined;

      const finishMeta = () => {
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
          return;
        }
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
      };

      if (!accessToken || !apiBase) {
        setAuthHint('Sign in on the desk first.');
        finishMeta();
        return;
      }

      fetch(`${apiBase.replace(/\/$/, '')}/api/v1/social/accounts`, {
        headers: { Authorization: `Bearer ${accessToken}` },
      })
        .then(async (response) => {
          if (!response.ok) throw new Error('Accounts could not load.');
          const body = await response.json();
          const list = Array.isArray(body?.data) ? body.data : Array.isArray(body) ? body : [];
          const usable = list.filter((account: SocialAccount) => accountId(account) && account.provider !== 'whatsapp');
          setAccounts(usable);
          setSelectedAccountIds(usable.slice(0, 1).map(accountId).filter(Boolean));
        })
        .catch(() => {
          setAuthHint('Sign in on the desk first.');
        })
        .finally(finishMeta);
    });
  }, []);

  const toggleAccount = (id: string) => {
    setSelectedAccountIds((prev) =>
      prev.includes(id) ? prev.filter((value) => value !== id) : [...prev, id]
    );
  };

  const handleSchedule = async () => {
    setSaving(true);
    setError(null);
    try {
      const stored = await chrome.storage.local.get(['accessToken', 'apiBase']);
      const accessToken = stored.accessToken as string | undefined;
      const apiBase = (stored.apiBase as string | undefined)?.replace(/\/$/, '');
      if (!accessToken || !apiBase) {
        setError('Sign in on the desk first.');
        return;
      }
      if (selectedAccountIds.length === 0) {
        setError('Pick at least one connected account.');
        return;
      }

      const contentResponse = await fetch(`${apiBase}/api/v1/content`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          title: postText.slice(0, 80) || pageMeta?.title || 'Extension draft',
          contentType: 'post',
          notes: postText,
          metadata: {
            text: postText,
            source: 'extension',
            url: pageMeta?.url,
          },
        }),
      });
      if (!contentResponse.ok) {
        const body = await contentResponse.json().catch(() => ({}));
        throw new Error(body?.error?.message || body?.message || 'The desk did not accept that draft.');
      }
      const contentBody = await contentResponse.json();
      const content = contentBody?.data || contentBody;
      const contentId = String(content.id || content._id || '');
      if (!contentId) throw new Error('The desk did not return a content id.');

      for (const socialProviderAccountId of selectedAccountIds) {
        const publicationResponse = await fetch(`${apiBase}/api/v1/content/${contentId}/publications`, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${accessToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            contentItemId: contentId,
            socialProviderAccountId,
            content: { text: postText },
            mediaAssetIds: [],
            providerOptions: {},
          }),
        });
        if (!publicationResponse.ok) {
          const body = await publicationResponse.json().catch(() => ({}));
          throw new Error(body?.error?.message || body?.message || 'A publication could not be created.');
        }
        const publicationBody = await publicationResponse.json();
        const publication = publicationBody?.data || publicationBody;
        const publicationId = String(publication.id || publication._id || '');
        if (!publicationId) throw new Error('A publication id was missing.');

        if (scheduledDate) {
          const scheduledAt = new Date(scheduledDate).toISOString();
          const scheduleResponse = await fetch(`${apiBase}/api/v1/publications/${publicationId}/schedule`, {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${accessToken}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({ scheduledAt }),
          });
          if (!scheduleResponse.ok) {
            const body = await scheduleResponse.json().catch(() => ({}));
            throw new Error(body?.error?.message || body?.message || 'That schedule was not accepted.');
          }
        }
      }

      setSuccess(true);
    } catch (err: any) {
      setError(err?.message || 'The desk did not accept that draft.');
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
        <h3 style={{ color: '#10b981', margin: 0 }}>Staged to Voxera</h3>
        <p style={{ fontSize: 12, color: '#64748b', marginTop: 8 }}>
          {scheduledDate ? 'Publications were scheduled on the selected accounts.' : 'Draft publications were created on the selected accounts.'}
        </p>
      </div>
    );
  }

  return (
    <div style={{ width: 380, padding: 16, fontFamily: 'system-ui, -apple-system, sans-serif' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <span style={{ fontSize: 16, fontWeight: 800, color: '#4f46e5' }}>VOXERA</span>
          <span style={{ fontSize: 10, background: '#e0e7ff', color: '#4338ca', padding: '2px 6px', borderRadius: 4, fontWeight: 600 }}>
            Curate
          </span>
        </div>
        <span style={{ fontSize: 11, color: '#94a3b8' }}>1-Click Scheduler</span>
      </div>

      <div style={{ marginBottom: 12 }}>
        <label style={{ fontSize: 11, fontWeight: 600, color: '#475569', display: 'block', marginBottom: 6 }}>
          PUBLISH TO ACCOUNTS:
        </label>
        {authHint ? (
          <p style={{ fontSize: 12, color: '#be123c', margin: 0 }}>{authHint}</p>
        ) : accounts.length === 0 ? (
          <p style={{ fontSize: 12, color: '#64748b', margin: 0 }}>Connect an account on the desk first.</p>
        ) : (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            {accounts.map((account) => {
              const id = accountId(account);
              const selected = selectedAccountIds.includes(id);
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => toggleAccount(id)}
                  style={{
                    fontSize: 11,
                    fontWeight: 600,
                    padding: '4px 10px',
                    borderRadius: 6,
                    border: selected ? '1.5px solid #4f46e5' : '1px solid #cbd5e1',
                    background: selected ? '#eef2ff' : '#f8fafc',
                    color: selected ? '#4338ca' : '#64748b',
                    cursor: 'pointer',
                  }}
                >
                  {accountLabel(account)}
                </button>
              );
            })}
          </div>
        )}
      </div>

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

      {error ? (
        <p style={{ fontSize: 12, color: '#be123c', marginBottom: 12 }}>{error}</p>
      ) : null}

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
          disabled={saving || !postText.trim() || selectedAccountIds.length === 0 || Boolean(authHint)}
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
          {saving ? 'Saving...' : scheduledDate ? 'Schedule publications' : 'Create publications'}
        </button>
      </div>
    </div>
  );
};
