import { describe, it, expect } from 'vitest';
import {
  buildZaloPhoneUrl,
  getZaloOpenUrl,
  isValidZaloUrl,
  isZaloQrOnlyUrl,
  normalizeZaloUrl,
} from './zaloLink';

describe('zaloLink', () => {
  it('normalizes Vietnamese phone numbers to https://zalo.me/0...', () => {
    expect(buildZaloPhoneUrl('0901 234 567')).toBe('https://zalo.me/0901234567');
    expect(buildZaloPhoneUrl('+84 901-234-567')).toBe('https://zalo.me/0901234567');
    expect(buildZaloPhoneUrl('84901234567')).toBe('https://zalo.me/0901234567');
    expect(buildZaloPhoneUrl('invalid')).toBeNull();
  });

  it('identifies mobile-only Zalo QR URLs', () => {
    expect(isZaloQrOnlyUrl('https://zaloapp.com/qr/p/abc123xyz')).toBe(true);
    expect(isZaloQrOnlyUrl('https://qr.zalo.me/123456')).toBe(true);
    expect(isZaloQrOnlyUrl('https://zalo.me/0901234567')).toBe(false);
    expect(isZaloQrOnlyUrl('https://zalo.me/myusername')).toBe(false);
  });

  it('prefers https://zalo.me/<phone> on Desktop when zaloUrl is a QR link so Zalo PC opens directly', () => {
    expect(
      getZaloOpenUrl('https://zaloapp.com/qr/p/1a2b3c4d', '0912.345.678', {
        preferDesktop: true,
      })
    ).toBe('https://zalo.me/0912345678');
  });

  it('keeps direct zalo.me URLs on Desktop', () => {
    expect(
      getZaloOpenUrl('https://zalo.me/uthmedia', '0912345678', {
        preferDesktop: true,
      })
    ).toBe('https://zalo.me/uthmedia');
  });

  it('falls back to QR URL on Desktop when phone is missing', () => {
    expect(
      getZaloOpenUrl('https://zaloapp.com/qr/p/1a2b3c4d', null, {
        preferDesktop: true,
      })
    ).toBe('https://zaloapp.com/qr/p/1a2b3c4d');
  });

  it('prefers QR URL on Mobile even when phone is provided', () => {
    expect(
      getZaloOpenUrl('https://zaloapp.com/qr/p/1a2b3c4d', '0912345678', {
        preferDesktop: false,
      })
    ).toBe('https://zaloapp.com/qr/p/1a2b3c4d');
  });

  it('falls back to phone URL when zaloUrl is missing on both Desktop and Mobile', () => {
    expect(getZaloOpenUrl(undefined, '0987654321', { preferDesktop: true })).toBe(
      'https://zalo.me/0987654321'
    );
    expect(getZaloOpenUrl(undefined, '0987654321', { preferDesktop: false })).toBe(
      'https://zalo.me/0987654321'
    );
  });

  it('rejects non-Zalo URLs', () => {
    expect(isValidZaloUrl('https://evil.com/zalo')).toBe(false);
    expect(getZaloOpenUrl('https://evil.com/zalo', null, { preferDesktop: true })).toBeNull();
    expect(normalizeZaloUrl('http://zaloapp.com/qr/p/abc')).toBe('https://zaloapp.com/qr/p/abc');
  });
});
