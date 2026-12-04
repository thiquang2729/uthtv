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

export const compressImageToFile = async (
  file: File,
  options: CompressToFileOptions = {}
): Promise<File> => {
  const {
    maxDimension = 1600,
    targetMaxBytes = 350 * 1024, // 350KB mục tiêu để tối ưu băng thông & dung lượng
    initialQuality = 0.82,
    minQuality = 0.5,
  } = options;

  // Giữ nguyên GIF để không mất hiệu ứng động nếu kích thước đã nhỏ
  if (file.type === 'image/gif') {
    return file;
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = document.createElement('img');
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Không thể đọc dữ liệu hình ảnh'));
      el.src = objectUrl;
    });

    let width = img.naturalWidth || img.width;
    let height = img.naturalHeight || img.height;

    if (width > maxDimension || height > maxDimension) {
      const ratio = Math.min(maxDimension / width, maxDimension / height);
      width = Math.max(1, Math.round(width * ratio));
      height = Math.max(1, Math.round(height * ratio));
    }

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;

    const ctx = canvas.getContext('2d');
    if (!ctx) {
      return file;
    }

    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, 0, 0, width, height);

    // Ưu tiên WebP để tối ưu dung lượng tốt nhất, fallback JPEG nếu trình duyệt không hỗ trợ
    let mimeType = 'image/webp';
    let bestBlob = await canvasToBlob(canvas, mimeType, initialQuality);

    if (!bestBlob || bestBlob.type !== 'image/webp') {
      mimeType = 'image/jpeg';
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, width, height);
      ctx.drawImage(img, 0, 0, width, height);
      bestBlob = await canvasToBlob(canvas, mimeType, initialQuality);
    }

    if (!bestBlob) {
      return file;
    }

    // Giảm chất lượng từng bước nếu ảnh vẫn lớn hơn ngưỡng mục tiêu
    let quality = initialQuality;
    while (bestBlob.size > targetMaxBytes && quality > minQuality) {
      quality = Math.max(minQuality, Number((quality - 0.1).toFixed(2)));
      const nextBlob = await canvasToBlob(canvas, mimeType, quality);
      if (nextBlob && nextBlob.size < bestBlob.size) {
        bestBlob = nextBlob;
      } else {
        break;
      }
    }

    // Nếu ảnh gốc đã nhỏ hơn bản nén và không cần thu nhỏ kích thước, giữ nguyên ảnh gốc
    const wasResized = width < (img.naturalWidth || img.width) || height < (img.naturalHeight || img.height);
    if (!wasResized && bestBlob.size >= file.size) {
      return file;
    }

    const ext = mimeType === 'image/webp' ? 'webp' : 'jpg';
    return new File([bestBlob], replaceFileExtension(file.name, ext), {
      type: mimeType,
      lastModified: Date.now(),
    });
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
};

export const compressFeedbackImage = (file: File): Promise<File> => {
  return compressImageToFile(file, {
    maxDimension: 1600,
    targetMaxBytes: 350 * 1024,
    initialQuality: 0.82,
    minQuality: 0.5,
  });
};
