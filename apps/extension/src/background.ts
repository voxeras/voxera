/**
 * Voxera Background Service Worker (Manifest V3)
 * Manages context menus, badge counters, and web content extraction listeners.
 */

chrome.runtime.onInstalled.addListener(() => {
  // Context Menu 1: Share entire page
  chrome.contextMenus.create({
    id: 'voxera_share_page',
    title: 'Share page to Voxera',
    contexts: ['page'],
  });

  // Context Menu 2: Share selected text as quote
  chrome.contextMenus.create({
    id: 'voxera_share_quote',
    title: 'Share quote to Voxera ("%s")',
    contexts: ['selection'],
  });

  // Context Menu 3: Share image
  chrome.contextMenus.create({
    id: 'voxera_share_image',
    title: 'Schedule this image on Voxera',
    contexts: ['image'],
  });
});

chrome.contextMenus.onClicked.addListener((info, tab) => {
  if (info.menuItemId === 'voxera_share_page' || info.menuItemId === 'voxera_share_quote' || info.menuItemId === 'voxera_share_image') {
    const payload = {
      pageUrl: tab?.url || '',
      pageTitle: tab?.title || '',
      selectedText: info.selectionText || '',
      srcUrl: info.srcUrl || '',
    };

    // Store in extension local storage to prefill popup composer
    chrome.storage.local.set({ pendingShare: payload }, () => {
      if (tab?.id) {
        chrome.action.openPopup?.();
      }
    });
  }
});

// Update badge count
export function updateApprovalBadge(count: number) {
  if (count > 0) {
    chrome.action.setBadgeText({ text: count.toString() });
    chrome.action.setBadgeBackgroundColor({ color: '#6366f1' });
  } else {
    chrome.action.setBadgeText({ text: '' });
  }
}
