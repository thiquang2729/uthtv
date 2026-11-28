import { feedbackRepository } from '../models/repositories/feedbackRepository';
import { AppError } from '../core/errors';
import { compressFeedbackImage } from '../utils/imageCompression';
import type { FeedbackCategory, FeedbackStatus, UserFeedback } from '../models/entities';

export const FEEDBACK_MAX_IMAGES = 3;
export const FEEDBACK_MAX_RAW_IMAGE_SIZE_BYTES = 15 * 1024 * 1024; // 15MB ảnh gốc trước khi nén
export const FEEDBACK_MAX_IMAGE_SIZE_BYTES = 5 * 1024 * 1024; // 5MB giới hạn bucket sau khi nén
export const FEEDBACK_ALLOWED_MIME_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
];

export const FEEDBACK_CATEGORY_META: Record<
  FeedbackCategory,
  {
    label: string;
    description: string;
    badgeVariant: 'error' | 'warning' | 'purple';
  }
> = {
  BUG: {
    label: 'Báo lỗi',
    description: 'Thông báo sự cố, lỗi hiển thị hoặc thao tác không hoạt động',
    badgeVariant: 'error',
  },
  SUGGESTION: {
    label: 'Góp ý',
    description: 'Đề xuất cải thiện quy trình hoặc tối ưu thao tác hiện có',
    badgeVariant: 'warning',
  },
  FEATURE: {
    label: 'Thêm tính năng',
    description: 'Đề xuất tính năng mới muốn bổ sung vào hệ thống',
    badgeVariant: 'purple',
  },
};

export const FEEDBACK_STATUS_META: Record<
  FeedbackStatus,
  {
    label: string;
    badgeVariant: 'warning' | 'success';
  }
> = {
  RECEIVED: {
    label: 'Đã tiếp nhận',
    badgeVariant: 'warning',
  },
  RESOLVED: {
    label: 'Đã xử lý',
    badgeVariant: 'success',
  },
};

export const feedbackController = {
  validateImageFile: (file: File): string | null => {
    if (!FEEDBACK_ALLOWED_MIME_TYPES.includes(file.type)) {
      return `Định dạng ảnh "${file.name}" không hợp lệ (chỉ hỗ trợ JPG, PNG, WEBP, GIF).`;
    }
    if (file.size > FEEDBACK_MAX_RAW_IMAGE_SIZE_BYTES) {
      return `Ảnh "${file.name}" vượt quá dung lượng tối đa 15MB.`;
    }
    return null;
  },

  submitFeedback: async (params: {
    userId: string;
    category: FeedbackCategory;
    title: string;
    content: string;
    files?: File[];
  }): Promise<UserFeedback> => {
    const cleanTitle = (params.title || '').trim();
    const cleanContent = (params.content || '').trim();
    const files = params.files || [];

    if (!cleanTitle) {
      throw new AppError('Vui lòng nhập tiêu đề feedback!', 'EMPTY_TITLE', 400);
    }
    if (cleanTitle.length > 200) {
      throw new AppError('Tiêu đề tối đa 200 ký tự!', 'TITLE_TOO_LONG', 400);
    }
    if (!cleanContent) {
      throw new AppError('Vui lòng nhập nội dung chi tiết!', 'EMPTY_CONTENT', 400);
    }
    if (cleanContent.length > 3000) {
      throw new AppError('Nội dung tối đa 3000 ký tự!', 'CONTENT_TOO_LONG', 400);
    }
    if (files.length > FEEDBACK_MAX_IMAGES) {
      throw new AppError(`Chỉ được đính kèm tối đa ${FEEDBACK_MAX_IMAGES} hình ảnh!`, 'TOO_MANY_IMAGES', 400);
    }

    for (const file of files) {
      const errMsg = feedbackController.validateImageFile(file);
      if (errMsg) {
        throw new AppError(errMsg, 'INVALID_IMAGE', 400);
      }
    }

    // Nén tối ưu dung lượng (WebP/JPEG + resize tối đa 1600px) rồi mới đẩy lên Supabase Storage khi bấm Gửi
    const optimizedFiles = await Promise.all(
      files.map(async (file) => {
        const compressed = await compressFeedbackImage(file);
        if (compressed.size > FEEDBACK_MAX_IMAGE_SIZE_BYTES) {
          throw new AppError(
            `Ảnh "${file.name}" vẫn vượt quá 5MB sau khi nén. Vui lòng chọn ảnh nhỏ hơn.`,
            'COMPRESSED_IMAGE_TOO_LARGE',
            400
          );
        }
        return compressed;
      })
    );

    const { urls, paths } = await feedbackRepository.uploadImages(params.userId, optimizedFiles);

    try {
      return await feedbackRepository.create({
        userId: params.userId,
        category: params.category,
        title: cleanTitle,
        content: cleanContent,
        imageUrls: urls,
      });
    } catch (err) {
      await feedbackRepository.removeUploadedImages(paths);
      throw err;
    }
  },

  getMyFeedbacks: async (userId: string): Promise<UserFeedback[]> => {
    if (!userId) return [];
    return feedbackRepository.findByUser(userId);
  },

  getAllFeedbacks: async (): Promise<UserFeedback[]> => {
    return feedbackRepository.findAll();
  },

  updateStatus: async (params: {
    id: string;
    status: FeedbackStatus;
    actorId: string;
  }): Promise<UserFeedback> => {
    return feedbackRepository.updateStatus({
      id: params.id,
      status: params.status,
      resolvedBy: params.status === 'RESOLVED' ? params.actorId : null,
    });
  },
};
