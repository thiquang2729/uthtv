import { discardR2Images, r2Enabled, uploadR2Image } from '../../utils/r2Images';
import { supabase, isSupabaseConfigured, fetchAllSupabasePages } from '../../core/supabaseClient';
import { AppError } from '../../core/errors';
import type { FeedbackCategory, FeedbackStatus, UserFeedback } from '../entities';

const FEEDBACK_BUCKET = 'feedback-images';

function mapFeedbackRow(row: any): UserFeedback {
  const userObj = Array.isArray(row.user) ? row.user[0] : row.user;
  const resolverObj = Array.isArray(row.resolver) ? row.resolver[0] : row.resolver;

  return {
    id: row.id,
    userId: row.user_id,
    category: row.category as FeedbackCategory,
    title: row.title,
    content: row.content,
    imageUrls: Array.isArray(row.image_urls) ? row.image_urls : [],
    status: row.status as FeedbackStatus,
    resolvedBy: row.resolved_by ?? null,
    resolvedAt: row.resolved_at ?? null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    user: userObj
      ? {
          id: userObj.id,
          name: userObj.name,
          email: userObj.email,
          role: userObj.role,
          avatarUrl: userObj.avatar_url,
          department: userObj.department,
        }
      : undefined,
    resolver: resolverObj
      ? {
          id: resolverObj.id,
          name: resolverObj.name,
          role: resolverObj.role,
        }
      : undefined,
  };
}

function isMissingTableError(error: any): boolean {
  const code = String(error?.code || '');
  const msg = String(error?.message || '').toLowerCase();
  return (
    code === '42P01' ||
    code === 'PGRST205' ||
    (msg.includes('user_feedbacks') && (msg.includes('does not exist') || msg.includes('could not find')))
  );
}

function sanitizeExtension(file: File): string {
  const fromName = file.name.split('.').pop()?.toLowerCase() || '';
  if (['jpg', 'jpeg', 'png', 'webp', 'gif'].includes(fromName)) {
    return fromName === 'jpeg' ? 'jpg' : fromName;
  }
  if (file.type === 'image/png') return 'png';
  if (file.type === 'image/webp') return 'webp';
  if (file.type === 'image/gif') return 'gif';
  return 'jpg';
}

export const feedbackRepository = {
  uploadImages: async (userId: string, files: File[]): Promise<{ urls: string[]; paths: string[] }> => {
    if (!files.length) return { urls: [], paths: [] };
    if (!isSupabaseConfigured) {
      throw new AppError('Chưa cấu hình Supabase!', 'SUPABASE_NOT_CONFIGURED', 500);
    }

    const uploadedPaths: string[] = [];
    const publicUrls: string[] = [];

    try {
      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        if (r2Enabled) {
          const url = await uploadR2Image('feedback', file);
          uploadedPaths.push(url);
          publicUrls.push(url);
          continue;
        }
        const ext = sanitizeExtension(file);
        const uniqueId =
          typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
            ? crypto.randomUUID()
            : `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
        const path = `${userId}/${Date.now()}_${i}_${uniqueId}.${ext}`;

        const { error: uploadError } = await supabase.storage
          .from(FEEDBACK_BUCKET)
          .upload(path, file, {
            cacheControl: '3600',
            upsert: false,
            contentType: file.type || 'image/jpeg',
          });

        if (uploadError) {
          const msg = String(uploadError.message || '').toLowerCase();
          if (msg.includes('bucket') && msg.includes('not found')) {
            throw new AppError(
              'Chưa tạo Storage bucket "feedback-images" trên Supabase! Vui lòng chạy file migration 001_initial_complete_schema.sql (hoặc database_complete.sql).',
              'MISSING_BUCKET',
              500
            );
          }
          throw new AppError(
            `Không thể tải lên hình ảnh "${file.name}": ${uploadError.message}`,
            'IMAGE_UPLOAD_FAILED',
            500
          );
        }

        uploadedPaths.push(path);
        const { data: urlData } = supabase.storage.from(FEEDBACK_BUCKET).getPublicUrl(path);
        publicUrls.push(urlData.publicUrl);
      }

      return { urls: publicUrls, paths: uploadedPaths };
    } catch (err) {
      await feedbackRepository.removeUploadedImages(uploadedPaths);
      throw err;
    }
  },

  removeUploadedImages: async (paths: string[]): Promise<void> => {
    if (!paths.length || !isSupabaseConfigured) return;
    if (r2Enabled) return discardR2Images(paths);
    await supabase.storage.from(FEEDBACK_BUCKET).remove(paths).catch(() => {});
  },

  create: async (payload: {
    userId: string;
    category: FeedbackCategory;
    title: string;
    content: string;
    imageUrls: string[];
  }): Promise<UserFeedback> => {
    const { data, error } = await supabase
      .from('user_feedbacks')
      .insert({
        user_id: payload.userId,
        category: payload.category,
        title: payload.title.trim(),
        content: payload.content.trim(),
        image_urls: payload.imageUrls,
        status: 'RECEIVED',
      })
      .select(
        `
        *,
        user:users!user_feedbacks_user_id_fkey(id, name, email, role, avatar_url, department),
        resolver:users!user_feedbacks_resolved_by_fkey(id, name, role)
      `
      )
      .single();

    if (error) {
      if (isMissingTableError(error)) {
        throw new AppError(
          'Chưa tạo bảng user_feedbacks trên Supabase! Vui lòng chạy file migration 001_initial_complete_schema.sql (hoặc database_complete.sql).',
          'MISSING_TABLE',
          500
        );
      }
      throw error;
    }

    return mapFeedbackRow(data);
  },

  findByUser: async (userId: string): Promise<UserFeedback[]> => {
    if (!isSupabaseConfigured) return [];
    const { data, error } = await supabase
      .from('user_feedbacks')
      .select(
        `
        *,
        user:users!user_feedbacks_user_id_fkey(id, name, email, role, avatar_url, department),
        resolver:users!user_feedbacks_resolved_by_fkey(id, name, role)
      `
      )
      .eq('user_id', userId)
      .order('created_at', { ascending: false });

    if (error) {
      if (isMissingTableError(error)) return [];
      throw error;
    }

    return (data || []).map(mapFeedbackRow);
  },

  findAll: async (): Promise<UserFeedback[]> => {
    if (!isSupabaseConfigured) return [];
    try {
      const data = await fetchAllSupabasePages((from, to) =>
        supabase
          .from('user_feedbacks')
          .select(
            `
            *,
            user:users!user_feedbacks_user_id_fkey(id, name, email, role, avatar_url, department),
            resolver:users!user_feedbacks_resolved_by_fkey(id, name, role)
          `
          )
          .order('created_at', { ascending: false })
          .range(from, to)
      );
      return (data || []).map(mapFeedbackRow);
    } catch (error) {
      if (isMissingTableError(error)) {
        throw new AppError(
          'Chưa tạo bảng user_feedbacks trên Supabase! Vui lòng chạy file migration 001_initial_complete_schema.sql (hoặc database_complete.sql).',
          'MISSING_TABLE',
          500
        );
      }
      throw error;
    }
  },

  updateStatus: async (params: {
    id: string;
    status: FeedbackStatus;
    resolvedBy: string | null;
  }): Promise<UserFeedback> => {
    const isResolved = params.status === 'RESOLVED';
    const { data, error } = await supabase
      .from('user_feedbacks')
      .update({
        status: params.status,
        resolved_by: isResolved ? params.resolvedBy : null,
        resolved_at: isResolved ? new Date().toISOString() : null,
        updated_at: new Date().toISOString(),
      })
      .eq('id', params.id)
      .select(
        `
        *,
        user:users!user_feedbacks_user_id_fkey(id, name, email, role, avatar_url, department),
        resolver:users!user_feedbacks_resolved_by_fkey(id, name, role)
      `
      )
      .single();

    if (error) {
      throw error;
    }

    return mapFeedbackRow(data);
  },
};
