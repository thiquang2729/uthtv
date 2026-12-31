import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const target = 'https://images.example.test';
const path = '/images/proof/20e1b832-1e17-4a7f-a039-9a16b8998568/31191c36-a39a-44f2-8cb8-7223260de7b4.png';
const file = new File(['image'], 'test.png', { type: 'image/png' });
const fetchMock = vi.fn();
const legacyStorage = vi.fn();
vi.mock('../core/supabaseClient', () => ({
  supabase: {
    auth: { getSession: async () => ({ data: { session: { access_token: 'access' } } }) },
    storage: { from: legacyStorage },
  },
  isSupabaseConfigured: true,
  getStoredSessionToken: () => 'session',
}));
vi.mock('./imageCompression', () => ({ compressImageToFile: async (input: File) => input }));

beforeEach(() => {
  vi.resetModules();
  vi.stubEnv('VITE_R2_WORKER_URL', target);
  vi.stubGlobal('fetch', fetchMock);
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.resetAllMocks();
});

describe('R2 image adapter', () => {
  it('uploads a proof and opens the private file with both session headers', async () => {
    const { uploadProofFile } = await import('./proofStorage');
    const { readR2Image, imageLink } = await import('./r2Images');
    fetchMock.mockResolvedValueOnce(Response.json({ path })).mockResolvedValueOnce(new Response(file));
    const proof = await uploadProofFile(file);
    expect(proof.url).toBe(target + path);
    expect(proof.isBase64).toBe(false);
    expect(imageLink(proof.url)).toBe('/?uth-image=' + encodeURIComponent(proof.url));
    expect((await readR2Image(proof.url)).type).toBe('image/png');
    for (const [url, options] of fetchMock.mock.calls) {
      expect(new URL(url).origin).toBe(target);
      expect(options.headers.Authorization).toBe('Bearer access');
      expect(options.headers['x-uth-session']).toBe('session');
      expect(options.redirect).toBe('error');
    }
  });

  it('does not fall back to Supabase or Base64 on an R2 failure', async () => {
    const { uploadProofFile } = await import('./proofStorage');
    fetchMock.mockResolvedValueOnce(new Response(null, { status: 502 }));
    await expect(uploadProofFile(file)).rejects.toThrow('502');
    expect(legacyStorage).not.toHaveBeenCalled();
  });

  it('never sends credentials to untrusted image URLs', async () => {
    const { readR2Image, imageLink } = await import('./r2Images');
    for (const url of ['https://drive.google.com/file/d/123', target + '.other.test' + path, target + path + '?redirect=1', 'data:image/png;base64,AAAA']) {
      await expect(readR2Image(url)).rejects.toThrow();
      expect(imageLink(url)).toBe(url);
    }
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('cleans up uploaded feedback after partial failure', async () => {
    const { feedbackRepository } = await import('../models/repositories/feedbackRepository');
    const firstPath = path.replace('/proof/', '/feedback/');
    fetchMock.mockResolvedValueOnce(Response.json({ path: firstPath }))
      .mockResolvedValueOnce(new Response(null, { status: 413 }))
      .mockResolvedValueOnce(new Response(null, { status: 204 }));
    await expect(feedbackRepository.uploadImages('me', [file, file])).rejects.toThrow('413');
    expect(fetchMock).toHaveBeenLastCalledWith(target + firstPath, expect.objectContaining({ method: 'DELETE' }));
    expect(legacyStorage).not.toHaveBeenCalled();
  });

  it('keeps existing storage behavior until R2 is configured', async () => {
    vi.stubEnv('VITE_R2_WORKER_URL', '');
    const { r2Enabled, isR2Image } = await import('./r2Images');
    expect(r2Enabled).toBe(false);
    expect(isR2Image(target + path)).toBe(false);
  });
});
