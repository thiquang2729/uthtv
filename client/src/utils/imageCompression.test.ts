import { afterEach, describe, expect, it, vi } from 'vitest';
import { compressFeedbackImage, compressImageToFile, IMAGE_TARGET_BYTES } from './imageCompression';

function photo(bytes = 2_000_000, type = 'image/jpeg') {
  return new File([new Uint8Array(bytes)], 'timemark.jpg', { type });
}

function mockCanvas(width: number, height: number, size: (edge: number, q: number) => number, webp = true) {
  const image = {
    naturalWidth: width, naturalHeight: height, onload: () => {},
    set src(_: string) { queueMicrotask(() => this.onload()); },
  };
  const pixels = new Uint8ClampedArray(3 * 3 * 4).fill(255);
  const ctx = {
    drawImage: vi.fn(), fillRect: vi.fn(),
    canvas: { width: 3, height: 3 },
    getImageData: () => ({ data: pixels }), putImageData: vi.fn(),
  };
  const canvas = {
    width: 0, height: 0,
    getContext: () => ctx,
    toBlob(cb: (blob: Blob) => void, mime: string, quality: number) {
      const type = !webp && mime === 'image/webp' ? 'image/png' : mime;
      cb(new Blob([new Uint8Array(size(Math.max(this.width, this.height), quality))], { type }));
    },
  };
  vi.stubGlobal('document', { createElement: (element: string) => element === 'img' ? image : canvas });
  return { canvas, ctx, image, pixels };
}
afterEach(() => vi.unstubAllGlobals());

describe('Nén ảnh minh chứng', () => {
  it('giữ ảnh nhỏ nguyên vẹn, không phóng to', async () => {
    const file = photo(115_000);
    const { ctx } = mockCanvas(1080, 720, () => 120_000);
    expect(await compressImageToFile(file)).toBe(file);
    expect(ctx.drawImage).not.toHaveBeenCalled();
  });

  it('giữ tỉ lệ ảnh dọc, lấy mẫu từ bản gốc và tìm chất lượng trong khoảng 100–120 KB', async () => {
    const { canvas, ctx, image } = mockCanvas(3024, 4032, (edge, q) => edge * edge * q * 0.12);
    const file = await compressImageToFile(photo());
    expect(file.size).toBeGreaterThanOrEqual(100_000);
    expect(file.size).toBeLessThanOrEqual(120_000);
    expect(file.type).toBe('image/webp');
    expect(file.name).toBe('timemark.webp');
    expect(canvas.height).toBe(1280);
    expect(canvas.width).toBe(Math.round(canvas.height * 0.75));
    expect(ctx.drawImage.mock.calls.every(args => args[0] === image)).toBe(true);
  });

  it('giảm nhiễu ở vùng phẳng khi vượt mức, giữ nét chữ tương phản', async () => {
    for (const [value, expected] of [[235, 245], [15, 15]]) {
      const { pixels, ctx } = mockCanvas(4032, 3024, () => 150_000);
      pixels.fill(value, 16, 19);
      await compressImageToFile(photo());
      expect(ctx.putImageData).toHaveBeenCalledOnce();
      expect(pixels[16]).toBe(expected);
    }
  });

  it('ưu tiên giữ kích thước chữ nếu ảnh quá nhiễu', async () => {
    const { canvas } = mockCanvas(4032, 3024, (edge, q) => edge * edge * q);
    const file = await compressImageToFile(photo());
    expect(canvas.width).toBe(1280);
    expect(file.size).toBeGreaterThan(IMAGE_TARGET_BYTES);
  });

  it('dùng JPEG khi trình duyệt không hỗ trợ WebP và dùng cùng mục tiêu cho góp ý', async () => {
    const { ctx } = mockCanvas(2560, 1440, (_, q) => 250_000 * q, false);
    const file = await compressFeedbackImage(photo());
    expect(file.type).toBe('image/jpeg');
    expect(ctx.fillRect).toHaveBeenCalled();
    expect(file.size).toBeLessThanOrEqual(120_000);
  });

  it('vẫn thu nhỏ ảnh hồ sơ khi tệp ban đầu đã nhẹ', async () => {
    const { canvas } = mockCanvas(800, 1200, () => 50_000);
    await compressImageToFile(photo(80_000), { maxDimension: 400 });
    expect(canvas.height).toBe(400);
  });

  it('giữ nguyên GIF động', async () => {
    const file = photo(120_000, 'image/gif');
    expect(await compressImageToFile(file)).toBe(file);
  });
});
