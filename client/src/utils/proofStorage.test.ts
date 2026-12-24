import { describe, it, expect } from 'vitest';
import {
  isSafeDataImageUrl,
  isSafeHttpUrl,
  isValidProofUrl,
  parseProofUrl,
} from './proofStorage';

describe('proofStorage security & URL parsing (CRIT-02)', () => {
  it('accepts safe http/https URLs and rejects javascript:, vbscript:, file:, and data: schemes', () => {
    expect(isSafeHttpUrl('https://drive.google.com/file/d/abc123/view')).toBe(true);
    expect(isSafeHttpUrl('http://localhost:5173/proof.jpg')).toBe(true);
    expect(isSafeHttpUrl('javascript:alert(document.cookie)')).toBe(false);
    expect(isSafeHttpUrl('JAVASCRIPT:alert(1)')).toBe(false);
    expect(isSafeHttpUrl('data:text/html,<script>alert(1)</script>')).toBe(false);
    expect(isSafeHttpUrl('file:///etc/passwd')).toBe(false);
    expect(isSafeHttpUrl('')).toBe(false);
  });

  it('allows only raster base64 data images and strictly blocks data:image/svg+xml', () => {
    expect(isSafeDataImageUrl('data:image/jpeg;base64,/9j/4AAQSkZJRg==')).toBe(true);
    expect(isSafeDataImageUrl('data:image/png;base64,iVBORw0KGgo=')).toBe(true);
    expect(isSafeDataImageUrl('data:image/webp;base64,UklGRh4=')).toBe(true);
    expect(
      isSafeDataImageUrl('data:image/svg+xml;base64,PHN2ZyBvbmxvYWQ9ImFsZXJ0KDEpIj48L3N2Zz4=')
    ).toBe(false);
    expect(isSafeDataImageUrl('data:image/svg+xml,<svg onload=alert(1)>')).toBe(false);
    expect(isSafeDataImageUrl('data:text/html;base64,PHNjcmlwdD4=')).toBe(false);
  });

  it('parseProofUrl strips dangerous SVG data URLs and javascript: URLs', () => {
    const svgInfo = parseProofUrl(
      'data:image/svg+xml;base64,PHN2ZyBvbmxvYWQ9ImFsZXJ0KDEpIj48L3N2Zz4='
    );
    expect(svgInfo.isDirectImage).toBe(false);
    expect(svgInfo.displayUrl).toBe('');
    expect(svgInfo.originalUrl).toBe('');

    const jsInfo = parseProofUrl('javascript:alert(1)');
    expect(jsInfo.isDirectImage).toBe(false);
    expect(jsInfo.displayUrl).toBe('');
    expect(jsInfo.originalUrl).toBe('');
  });

  it('does not treat remote .svg URLs as direct safe images', () => {
    const remoteSvg = parseProofUrl('https://evil.example.com/payload.svg');
    expect(remoteSvg.isDirectImage).toBe(false);
  });

  it('parses valid raster images, Supabase public URLs, and Google Drive file links', () => {
    const drive = parseProofUrl('https://drive.google.com/file/d/1AbCdEfGhIj/view?usp=sharing');
    expect(drive.isDirectImage).toBe(true);
    expect(drive.fileId).toBe('1AbCdEfGhIj');
    expect(drive.displayUrl).toBe('https://drive.google.com/thumbnail?id=1AbCdEfGhIj&sz=w1600');

    const supa = parseProofUrl(
      'https://xyz.supabase.co/storage/v1/object/public/checkin-proofs/uid/photo.webp'
    );
    expect(supa.isDirectImage).toBe(true);
    expect(supa.displayUrl).toContain('/storage/v1/object/public/');

    expect(isValidProofUrl('data:image/png;base64,iVBORw0KGgo=')).toBe(true);
    expect(isValidProofUrl('https://drive.google.com/drive/folders/12345')).toBe(true);
    expect(isValidProofUrl('data:image/svg+xml;base64,PHN2Zz4=')).toBe(false);
    expect(isValidProofUrl('javascript:void(0)')).toBe(false);
  });
});
