import { describe, it, expect } from 'vitest';
import {
  extractGpsCoordinates,
  getGoogleMapsUrl,
  formatLocationDisplay,
} from './locationHelper';

describe('locationHelper', () => {
  describe('extractGpsCoordinates', () => {
    it('extracts coordinates from "Vị trí GPS (10.846846, 106.639467)"', () => {
      const coords = extractGpsCoordinates('Vị trí GPS (10.846846, 106.639467)');
      expect(coords).toEqual({ lat: '10.846846', lng: '106.639467' });
    });

    it('extracts coordinates from "GPS: 10.8033, 106.7145"', () => {
      const coords = extractGpsCoordinates('GPS: 10.8033, 106.7145');
      expect(coords).toEqual({ lat: '10.8033', lng: '106.7145' });
    });

    it('extracts coordinates from raw coordinate string "10.846846, 106.639467"', () => {
      const coords = extractGpsCoordinates('10.846846, 106.639467');
      expect(coords).toEqual({ lat: '10.846846', lng: '106.639467' });
    });

    it('returns null for plain text without coordinates', () => {
      expect(extractGpsCoordinates('Hội trường A')).toBeNull();
      expect(extractGpsCoordinates('')).toBeNull();
      expect(extractGpsCoordinates(null)).toBeNull();
    });
  });

  describe('getGoogleMapsUrl', () => {
    it('creates direct coordinates query URL for "Vị trí GPS (10.846846, 106.639467)"', () => {
      const url = getGoogleMapsUrl('Vị trí GPS (10.846846, 106.639467)');
      expect(url).toBe('https://www.google.com/maps/search/?api=1&query=10.846846,106.639467');
    });

    it('resolves UTH campus 1 location', () => {
      const url = getGoogleMapsUrl('Hội trường A - Cơ sở chính');
      expect(url).toContain('V%C3%B5%20Oanh');
    });

    it('resolves UTH campus 2 location', () => {
      const url = getGoogleMapsUrl('Cơ sở 2 - Quận 12 (70 Tô Ký)');
      expect(url).toContain('T%C3%B4%20K%C3%BD');
    });

    it('falls back to default UTH when empty', () => {
      const url = getGoogleMapsUrl('');
      expect(url).toContain('Tr%C6%B0%E1%BB%9Dng%20%C4%90%E1%BA%A1i%20h%E1%BB%8Dc%20Giao%20th%C3%B4ng%20V%E1%BA%ADn%20t%E1%BA%A3i%20TP.HCM');
    });
  });

  describe('formatLocationDisplay', () => {
    it('removes "Vị trí GPS ()" and displays clean coordinates', () => {
      expect(formatLocationDisplay('Vị trí GPS (10.846846, 106.639467)')).toBe(
        'Tọa độ: 10.846846, 106.639467'
      );
    });

    it('removes trailing GPS coordinates from named locations for clean UI', () => {
      expect(
        formatLocationDisplay('Hội trường A - Cơ sở chính (GPS: 10.8033, 106.7145)')
      ).toBe('Hội trường A - Cơ sở chính');
    });

    it('preserves clean location names', () => {
      expect(formatLocationDisplay('Hội trường A - Cơ sở chính UTH')).toBe(
        'Hội trường A - Cơ sở chính UTH'
      );
    });

    it('preserves room numbers in parentheses that are not GPS coordinates', () => {
      expect(formatLocationDisplay('Phòng họp (201, 202)')).toBe('Phòng họp (201, 202)');
      expect(formatLocationDisplay('Hội trường B (101, 102)')).toBe('Hội trường B (101, 102)');
    });

    it('falls back to default for empty string', () => {
      expect(formatLocationDisplay('')).toBe('Khuôn viên UTH');
    });
  });
});
