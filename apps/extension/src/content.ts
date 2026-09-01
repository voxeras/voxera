/**
 * Voxera Content Script
 * Scrapes metadata (OpenGraph tags, title, description, canonical link) from active web page.
 */

export interface PageMetadata {
  title: string;
  description: string;
  url: string;
  image?: string;
  siteName?: string;
}

export function extractPageMetadata(): PageMetadata {
  const getMeta = (propertyOrName: string): string => {
    const el =
      document.querySelector(`meta[property="${propertyOrName}"]`) ||
      document.querySelector(`meta[name="${propertyOrName}"]`);
    return el ? el.getAttribute('content') || '' : '';
  };

  const title =
    getMeta('og:title') ||
    getMeta('twitter:title') ||
    document.title ||
    '';

  const description =
    getMeta('og:description') ||
    getMeta('twitter:description') ||
    getMeta('description') ||
    '';

  const image =
    getMeta('og:image') ||
    getMeta('twitter:image') ||
    '';

  const siteName =
    getMeta('og:site_name') ||
    window.location.hostname;

  const url =
    getMeta('og:url') ||
    document.querySelector('link[rel="canonical"]')?.getAttribute('href') ||
    window.location.href;

  return {
    title: title.trim(),
    description: description.trim(),
    url: url.trim(),
    image: image.trim() || undefined,
    siteName: siteName.trim(),
  };
}

// Listen for metadata requests from popup
chrome.runtime.onMessage?.addListener((request, _sender, sendResponse) => {
  if (request.action === 'extract_metadata') {
    sendResponse(extractPageMetadata());
  }
});
