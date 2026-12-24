import { describe, it, expect } from 'vitest';
import {
  buildZaloPhoneUrl,
  extractZaloPhone,
  getZaloOpenUrl,
  isValidZaloUrl,
  normalizeZaloUrl,
} from './zaloLink';

describe('zaloLink', () => {
  it('extracts and normalizes Vietnamese Zalo phone numbers', () => {
    expect(extractZaloPhone('0901 234 567')).toBe('0901234567');
    expect(extractZaloPhone('+84 901-234-567')).toBe('0901234567');
    expect(extractZaloPhone('84901234567')).toBe('0901234567');
    expect(extractZaloPhone('https://zalo.me/0901234567')).toBe('0901234567');
    expect(extractZaloPhone('zalo.me/+84901234567')).toBe('0901234567');
    expect(extractZaloPhone('invalid')).toBe('');
  });

  it('builds https://zalo.me/<sdt> from phone numbers', () => {
    expect(buildZaloPhoneUrl('0901 234 567')).toBe('https://zalo.me/0901234567');
    expect(buildZaloPhoneUrl('+84 901-234-567')).toBe('https://zalo.me/0901234567');
    expect(buildZaloPhoneUrl('84901234567')).toBe('https://zalo.me/0901234567');
    expect(normalizeZaloUrl('0901.234.567')).toBe('https://zalo.me/0901234567');
    expect(buildZaloPhoneUrl('invalid')).toBeNull();
  });

  it('rejects old QR links, usernames, and non-Zalo URLs', () => {
    expect(extractZaloPhone('https://zaloapp.com/qr/p/abc123xyz')).toBe('');
    expect(extractZaloPhone('https://qr.zalo.me/123456')).toBe('');
    expect(extractZaloPhone('https://zalo.me/myusername')).toBe('');
    expect(extractZaloPhone('https://evil.com/0901234567')).toBe('');

    expect(isValidZaloUrl('https://zaloapp.com/qr/p/abc123xyz')).toBe(false);
    expect(isValidZaloUrl('https://qr.zalo.me/123456')).toBe(false);
    expect(isValidZaloUrl('https://zalo.me/myusername')).toBe(false);
    expect(isValidZaloUrl('https://evil.com/zalo')).toBe(false);
    expect(isValidZaloUrl('0901234567')).toBe(true);
    expect(isValidZaloUrl('https://zalo.me/0901234567')).toBe(true);
  });

  it('opens Zalo only when zaloUrl contains a valid Zalo phone number', () => {
    expect(getZaloOpenUrl('https://zalo.me/0912345678')).toBe('https://zalo.me/0912345678');
    expect(getZaloOpenUrl('0912.345.678')).toBe('https://zalo.me/0912345678');
    expect(getZaloOpenUrl('https://zaloapp.com/qr/p/1a2b3c4d')).toBeNull();
    expect(getZaloOpenUrl('')).toBeNull();
    expect(getZaloOpenUrl(undefined)).toBeNull();
  });
});
