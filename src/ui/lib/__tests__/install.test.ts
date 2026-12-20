import { describe, expect, it } from 'vitest';
import { detectEnvironment } from '../install';

describe('detectEnvironment', () => {
  it('detects iOS Safari', () => {
    const ua =
      'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1';
    expect(detectEnvironment(ua, false)).toEqual({
      platform: 'ios',
      inAppBrowser: null,
      isStandalone: false,
    });
  });

  it('detects iPadOS desktop-mode Safari via maxTouchPoints', () => {
    const ua =
      'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Safari/605.1.15';
    expect(detectEnvironment(ua, false, 5)).toEqual({
      platform: 'ios',
      inAppBrowser: null,
      isStandalone: false,
    });
  });

  it('detects Android Chrome', () => {
    const ua =
      'Mozilla/5.0 (Linux; Android 15; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36';
    expect(detectEnvironment(ua, false)).toEqual({
      platform: 'android',
      inAppBrowser: null,
      isStandalone: false,
    });
  });

  it('detects WhatsApp in-app browser on iOS', () => {
    const ua =
      'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 WhatsApp/2.24.22';
    expect(detectEnvironment(ua, false)).toEqual({
      platform: 'ios',
      inAppBrowser: 'WhatsApp',
      isStandalone: false,
    });
  });

  it('detects WhatsApp in-app browser on Android', () => {
    const ua =
      'Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Mobile Safari/537.36 WhatsApp/2.24.21';
    expect(detectEnvironment(ua, false)).toEqual({
      platform: 'android',
      inAppBrowser: 'WhatsApp',
      isStandalone: false,
    });
  });

  it('detects Instagram WebView', () => {
    const ua =
      'Mozilla/5.0 (iPhone; CPU iPhone OS 17_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/21G80 Instagram 350.0.0.0.1';
    expect(detectEnvironment(ua, false)).toEqual({
      platform: 'ios',
      inAppBrowser: 'Instagram',
      isStandalone: false,
    });
  });

  it('detects Facebook and Messenger WebViews', () => {
    expect(detectEnvironment('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0) FBAN/FBIOS;FBAV/440.0', false).inAppBrowser).toBe(
      'Facebook',
    );
    expect(detectEnvironment('Mozilla/5.0 (Linux; Android 14) FB_IAB/Orca-Android', false).inAppBrowser).toBe(
      'Messenger',
    );
  });

  it('respects standalone PWA mode', () => {
    const ua =
      'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148';
    expect(detectEnvironment(ua, true)).toEqual({
      platform: 'ios',
      inAppBrowser: null,
      isStandalone: true,
    });
  });

  it('detects desktop macOS Chrome', () => {
    const ua =
      'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
    expect(detectEnvironment(ua, false, 0)).toEqual({
      platform: 'desktop',
      inAppBrowser: null,
      isStandalone: false,
    });
  });
});
