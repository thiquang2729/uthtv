export const compressImage = (
  file: File,
  maxWidth: number,
  quality: number
): Promise<string> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();

    reader.onload = (e) => {
      const img = document.createElement('img');

      img.onload = () => {
        const canvas = document.createElement('canvas');
        let width = img.width;
        let height = img.height;

        if (width > maxWidth) {
          height = (height * maxWidth) / width;
          width = maxWidth;
        }

        canvas.width = width;
        canvas.height = height;

        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Failed to get canvas context'));
          return;
        }

        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);

        const compressed = canvas.toDataURL('image/jpeg', quality);
        resolve(compressed);
      };

      img.onerror = () => {
        reject(new Error('Failed to load image'));
      };

      img.src = e.target?.result as string;
    };

    reader.onerror = () => {
      reject(new Error('Failed to read file'));
    };

    reader.readAsDataURL(file);
  });
};

export const compressAvatar = (file: File): Promise<string> => {
  return compressImage(file, 300, 0.7);
};

export const compressQRCode = (file: File): Promise<string> => {
  return compressImage(file, 400, 0.7);
};

export const compressIfTooLarge = async (
  base64Images: string[],
  maxSizeMB: number = 10
): Promise<string[]> => {
  const totalSize = base64Images.reduce((sum, img) => {
    return sum + (img.length * 0.75) / (1024 * 1024);
  }, 0);

  if (totalSize > maxSizeMB) {
    const recompressed: string[] = [];

    for (const imgData of base64Images) {
      await new Promise<void>((resolve) => {
        const img = document.createElement('img');
        img.onload = () => {
          try {
            const canvas = document.createElement('canvas');
            canvas.width = img.width;
            canvas.height = img.height;

            const ctx = canvas.getContext('2d');
            if (ctx) {
              ctx.fillStyle = '#ffffff';
              ctx.fillRect(0, 0, canvas.width, canvas.height);
              ctx.drawImage(img, 0, 0);
              recompressed.push(canvas.toDataURL('image/jpeg', 0.5));
            } else {
              recompressed.push(imgData);
            }
          } catch {
            recompressed.push(imgData);
          }
          resolve();
        };
        img.onerror = () => {
          recompressed.push(imgData);
          resolve();
        };
        img.src = imgData;
      });
    }

    return recompressed;
  }

  return base64Images;
};

interface CompressToFileOptions {
  maxDimension?: number;
  targetMaxBytes?: number;
  initialQuality?: number;
  minQuality?: number;
}

function canvasToBlob(
  canvas: HTMLCanvasElement,
  mimeType: string,
  quality: number
): Promise<Blob | null> {
  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), mimeType, quality);
  });
}

function replaceFileExtension(fileName: string, newExt: string): string {
  const cleanName = fileName.replace(/\.[^/.]+$/, '') || 'image';
  return `${cleanName}.${newExt}`;
}

// Dùng KB thập phân để khớp với dung lượng hiển thị trên kho ảnh.
export const IMAGE_TARGET_BYTES = 120_000;
const TIMEMARK_LONG_EDGE = 1280;

// Chỉ giảm nhiễu ở vùng ít tương phản. Giữ nguyên nét chữ và các cạnh rõ.
function reduceFlatAreaNoise(ctx: CanvasRenderingContext2D) {
  const { width, height } = ctx.canvas;
  const frame = ctx.getImageData(0, 0, width, height);
  const pixels = frame.data;
  const source = pixels.slice();
  const stride = width * 4;
  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      const i = y * stride + x * 4;
      if (source[i + 3] !== 255) continue;
      // Bỏ qua cả điểm ảnh nếu một kênh màu có cạnh tương phản.
      let contrast = 0;
      for (let c = i; c < i + 3; c++) {
        const v = source[c];
        contrast = Math.max(contrast, Math.abs(v - source[c - 4]), Math.abs(v - source[c + 4]),
          Math.abs(v - source[c - stride]), Math.abs(v - source[c + stride]));
      }
      if (contrast >= 36) continue;
      for (let c = i; c < i + 3; c++) {
        pixels[c] = (4 * source[c] + source[c - 4] + source[c + 4] +
          source[c - stride] + source[c + stride]) / 8;
      }
    }
  }
  ctx.putImageData(frame, 0, 0);
}

export const compressImageToFile = async (
  file: File,
  options: CompressToFileOptions = {}
): Promise<File> => {
  const {
    maxDimension = TIMEMARK_LONG_EDGE,
    targetMaxBytes = IMAGE_TARGET_BYTES,
    initialQuality = 0.92,
    minQuality = 0.48,
  } = options;

  // Canvas làm mất các khung hình động của GIF.
  if (file.type === 'image/gif') return file;

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = document.createElement('img');
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Không thể đọc dữ liệu hình ảnh.'));
      el.src = objectUrl;
    });

    const originalEdge = Math.max(img.naturalWidth, img.naturalHeight);
    const supported = /^image\/(jpeg|png|webp)$/.test(file.type);
    const isThumbnail = maxDimension < TIMEMARK_LONG_EDGE && originalEdge > maxDimension;
    if (supported && !isThumbnail && file.size <= targetMaxBytes) return file;

    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Thiết bị không hỗ trợ nén ảnh.');

    let edge = Math.min(originalEdge, maxDimension);
    const floor = Math.min(edge, TIMEMARK_LONG_EDGE);
    let mime = 'image/webp';
    const draw = () => {
      const ratio = edge / originalEdge;
      canvas.width = Math.max(1, Math.round(img.naturalWidth * ratio));
      canvas.height = Math.max(1, Math.round(img.naturalHeight * ratio));
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      if (mime === 'image/jpeg') {
        ctx.fillStyle = '#fff';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
      }
      // Luôn lấy mẫu từ bản gốc để tránh nhòe chữ do thu nhỏ nhiều lần.
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    };
    const encode = async (quality: number) => {
      let blob = await canvasToBlob(canvas, mime, quality);
      if (mime === 'image/webp' && blob?.type !== mime) {
        mime = 'image/jpeg';
        draw();
        blob = await canvasToBlob(canvas, mime, quality);
      }
      if (!blob || blob.type !== mime) throw new Error('Không thể nén ảnh. Hãy thử ảnh JPG hoặc PNG.');
      return blob;
    };

    draw();
    let best = await encode(initialQuality);
    if (best.size > targetMaxBytes) {
      // Giữ độ phân giải cao nhất có thể cho chữ nhỏ trên ảnh Timemark.
      let low = Math.min(initialQuality, Math.max(0.68, minQuality));
      let high = initialQuality;
      best = await encode(low);
      while (best.size > targetMaxBytes && edge > floor) {
        // Ước lượng theo diện tích, giảm ít nhất 8% mỗi lần để giới hạn số lần mã hóa.
        const scale = Math.min(0.92, Math.sqrt(0.93 * targetMaxBytes / best.size));
        edge = Math.max(floor, Math.floor(edge * scale));
        draw();
        best = await encode(low);
      }
      // Ảnh nhiều nhiễu có thể vẫn nặng. Giữ kích thước chữ và thử giảm chất lượng
      // thêm trong giới hạn cho phép thay vì tiếp tục thu nhỏ ảnh Timemark.
      if (best.size > targetMaxBytes && low > minQuality) {
        high = low;
        low = minQuality;
        const candidate = await encode(low);
        if (candidate.size < best.size) best = candidate;
      }
      if (best.size > targetMaxBytes && !isThumbnail) {
        reduceFlatAreaNoise(ctx);
        const filtered = await encode(low);
        if (filtered.size < best.size) best = filtered;
      }
      // Nếu còn dư dung lượng, tăng chất lượng trong khoảng cho phép.
      if (best.size <= targetMaxBytes) {
        for (let pass = 0; pass < 4 && best.size < 0.94 * targetMaxBytes && high - low >= 0.01; pass++) {
          if (pass === 3 && best.size >= targetMaxBytes * 5 / 6) break;
          const q = (high + low) / 2;
          const candidate = await encode(q);
          if (candidate.size <= targetMaxBytes) {
            best = candidate;
            low = q;
          } else {
            high = q;
          }
        }
      }
    }

    // Giữ bản nhỏ hơn, trừ khi cần tạo ảnh thu nhỏ cho hồ sơ.
    if (supported && !isThumbnail && best.size >= file.size) return file;
    return new File([best], replaceFileExtension(file.name, best.type === 'image/webp' ? 'webp' : 'jpg'), {
      type: best.type,
      lastModified: file.lastModified,
    });
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
};

export const compressFeedbackImage = (file: File): Promise<File> => compressImageToFile(file);
