export type Platform = 'ios' | 'android' | 'desktop';

export interface EnvironmentInfo {
  platform: Platform;
  inAppBrowser: string | null;
  isStandalone: boolean;
}

export const DISMISS_KEY = 'ct_install_banner_dismissed_v1';

/**
 * Pure environment detection so it can be unit-tested across iOS Safari,
 * Android Chrome, WhatsApp/Instagram/Facebook WebViews, and standalone PWAs.
 */
export function detectEnvironment(ua: string, standalone: boolean, maxTouchPoints = 0): EnvironmentInfo {
  let inAppBrowser: string | null = null;
  if (/WhatsApp/i.test(ua)) inAppBrowser = 'WhatsApp';
  else if (/Instagram/i.test(ua)) inAppBrowser = 'Instagram';
  else if (/FB_IAB|Messenger/i.test(ua)) inAppBrowser = 'Messenger';
  else if (/FBAN|FBAV/i.test(ua)) inAppBrowser = 'Facebook';
  else if (/Line\//i.test(ua)) inAppBrowser = 'Line';

  let platform: Platform = 'desktop';
  if (/iPhone|iPad|iPod/i.test(ua) || (/Macintosh/i.test(ua) && maxTouchPoints > 1)) {
    platform = 'ios';
  } else if (/Android/i.test(ua)) {
    platform = 'android';
  }

  return {
    platform,
    inAppBrowser,
    isStandalone: Boolean(standalone),
  };
}

export function getLiveEnvironment(): EnvironmentInfo {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') {
    return { platform: 'desktop', inAppBrowser: null, isStandalone: false };
  }
  const standalone =
    window.matchMedia?.('(display-mode: standalone)').matches === true ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true;
  return detectEnvironment(navigator.userAgent || '', standalone, navigator.maxTouchPoints || 0);
}

export function getShareUrl(): string {
  if (typeof window === 'undefined') return '';
  return `${window.location.origin}${window.location.pathname}`;
}

export function isBannerDismissed(): boolean {
  try {
    return window.localStorage.getItem(DISMISS_KEY) === '1';
  } catch {
    return false;
  }
}

export function dismissBanner(): void {
  try {
    window.localStorage.setItem(DISMISS_KEY, '1');
  } catch {
    // ignore storage errors in restricted contexts
  }
}
