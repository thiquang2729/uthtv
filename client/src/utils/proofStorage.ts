import { supabase, isSupabaseConfigured } from '../core/supabaseClient';
import { compressImageToFile } from './imageCompression';

export interface ProofUrlInfo {
  isDirectImage: boolean;
  isDriveFolder: boolean;
  displayUrl: string;
  originalUrl: string;
  fileId?: string;
}

const SAFE_RASTER_DATA_IMAGE_REGEX = /^data:image\/(jpeg|jpg|png|webp|gif|bmp);base64,[a-z0-9+/=\s]+$/i;
const SAFE_HTTP_URL_REGEX = /^https?:\/\//i;

/**
 * Kiểm tra URL ngoài có sử dụng giao thức http/https an toàn hay không (chặn javascript:, vbscript:, data:...).
 */
export function isSafeHttpUrl(url?: string | null): boolean {
  const clean = (url || '').trim();
  if (!clean || !SAFE_HTTP_URL_REGEX.test(clean)) return false;
  try {
    const parsed = new URL(clean);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

/**
 * Chỉ chấp nhận Data URL ảnh raster an toàn (chặn tuyệt đối data:image/svg+xml để tránh Stored XSS).
 */
export function isSafeDataImageUrl(url?: string | null): boolean {
  const clean = (url || '').trim();
  return SAFE_RASTER_DATA_IMAGE_REGEX.test(clean);
}

/**
 * Xác thực đường dẫn minh chứng hợp lệ và an toàn (chấp nhận http(s) URL hoặc ảnh raster base64).
 */
export function isValidProofUrl(url?: string | null): boolean {
  const clean = (url || '').trim();
  if (!clean) return false;
  return isSafeHttpUrl(clean) || isSafeDataImageUrl(clean);
}

/**
 * Phân tích và chuyển đổi URL minh chứng thành URL xem ảnh trực tiếp (nếu có thể)
 */
export function parseProofUrl(url?: string | null): ProofUrlInfo {
  const clean = (url || '').trim();
  if (!clean) {
    return {
      isDirectImage: false,
      isDriveFolder: false,
      displayUrl: '',
      originalUrl: '',
    };
  }

  // 1. Data URL ảnh raster an toàn (từ chối data:image/svg+xml và mọi data: khác)
  if (clean.toLowerCase().startsWith('data:')) {
    if (isSafeDataImageUrl(clean)) {
      return {
        isDirectImage: true,
        isDriveFolder: false,
        displayUrl: clean,
        originalUrl: clean,
      };
    }
    return {
      isDirectImage: false,
      isDriveFolder: false,
      displayUrl: '',
      originalUrl: '',
    };
  }

  // Từ chối mọi scheme không phải http/https (ví dụ javascript:, file:, blob:...)
  if (!isSafeHttpUrl(clean)) {
    return {
      isDirectImage: false,
      isDriveFolder: false,
      displayUrl: '',
      originalUrl: '',
    };
  }

  // 2. Direct raster image extensions (loại trừ .svg) hoặc Supabase storage public URL
  const isImageExtension = /\.(jpg|jpeg|png|webp|gif|bmp)(\?.*)?$/i.test(clean);
  const isSupabaseStorage = clean.includes('/storage/v1/object/public/') && !/\.svg(\?.*)?$/i.test(clean);

  if (isImageExtension || isSupabaseStorage) {
    return {
      isDirectImage: true,
      isDriveFolder: false,
      displayUrl: clean,
      originalUrl: clean,
    };
  }

  // 3. Google Drive file link (chỉ khớp trên tên miền Google Drive / Docs)
  const isGoogleDriveHost = /^https?:\/\/(?:drive|docs)\.google\.com\//i.test(clean);
  const driveFileMatch = isGoogleDriveHost
    ? clean.match(/\/file\/d\/([a-zA-Z0-9_-]+)/i) || clean.match(/[?&]id=([a-zA-Z0-9_-]+)/i)
    : null;

  if (driveFileMatch && driveFileMatch[1]) {
    const fileId = driveFileMatch[1];
    // lh3.googleusercontent.com hoặc thumbnail id là URL hiển thị trực tiếp ảnh trong thẻ <img>
    const directUrl = `https://drive.google.com/thumbnail?id=${fileId}&sz=w1600`;
    return {
      isDirectImage: true,
      isDriveFolder: false,
      displayUrl: directUrl,
      originalUrl: clean,
      fileId,
    };
  }

  // 4. Google Drive folder link
  const isDriveFolder = clean.includes('/drive/folders/') || clean.includes('/drive/u/');

  return {
    isDirectImage: false,
    isDriveFolder,
    displayUrl: clean,
    originalUrl: clean,
  };
}

export function fileToDataUrl(file: File | Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = (err) => reject(err);
    reader.readAsDataURL(file);
  });
}

/**
 * Tải ảnh minh chứng lên Supabase Storage với tự động nén tối ưu.
 * Nếu Supabase chưa cấu hình hoặc không có bucket, tự động fallback sang Data URL an toàn.
 */
export async function uploadProofFile(
  file: File,
  userId: string = 'general',
  subfolder: string = 'checkins'
): Promise<{ url: string; isBase64: boolean; fileName: string; sizeBytes: number }> {
  // 1. Nén ảnh trước khi tải lên (tối đa 1600px, dung lượng ~350KB)
  let optimizedFile: File;
  try {
    optimizedFile = await compressImageToFile(file, {
      maxDimension: 1600,
      targetMaxBytes: 350 * 1024,
      initialQuality: 0.82,
      minQuality: 0.5,
    });
  } catch (err) {
    console.warn('Không thể nén ảnh minh chứng, sử dụng ảnh gốc:', err);
    optimizedFile = file;
  }

  // 2. Nếu Supabase đã cấu hình, thử đẩy lên Supabase Storage
  if (isSupabaseConfigured && supabase) {
    const ext = optimizedFile.name.split('.').pop()?.toLowerCase() || 'webp';
    const timestamp = Date.now();
    const randomPart = Math.random().toString(36).slice(2, 8);
    const fileName = `${subfolder}_${timestamp}_${randomPart}.${ext}`;
    const filePath = `${userId}/${fileName}`;

    // Thử tải lên bucket "checkin-proofs", fallback sang "feedback-images" nếu bucket chưa tạo
    const bucketsToTry = ['checkin-proofs', 'feedback-images'];

    for (const bucketName of bucketsToTry) {
      try {
        const { error: uploadError } = await supabase.storage
          .from(bucketName)
          .upload(filePath, optimizedFile, {
            cacheControl: '31536000',
            upsert: false,
            contentType: optimizedFile.type || 'image/webp',
          });

        if (!uploadError) {
          const { data: urlData } = supabase.storage
            .from(bucketName)
            .getPublicUrl(filePath);

          if (urlData?.publicUrl) {
            return {
              url: urlData.publicUrl,
              isBase64: false,
              fileName: optimizedFile.name,
              sizeBytes: optimizedFile.size,
            };
          }
        }
      } catch (err) {
        console.warn(`Thử upload bucket ${bucketName} thất bại:`, err);
      }
    }
  }

  // 3. Fallback an toàn tuyệt đối: Chuyển sang Data URL Base64
  const dataUrl = await fileToDataUrl(optimizedFile);
  return {
    url: dataUrl,
    isBase64: true,
    fileName: optimizedFile.name,
    sizeBytes: optimizedFile.size,
  };
}
