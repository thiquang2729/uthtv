import { supabase } from '../../core/supabaseClient';
import { mapSystemAnnouncement } from '../mappers';
import type {
  AnnouncementCategory,
  AnnouncementTargetScope,
  SystemAnnouncement,
} from '../entities';

export interface AnnouncementWritePayload {
  title: string;
  content: string;
  category: AnnouncementCategory;
  app_version?: string | null;
  target_scope: AnnouncementTargetScope;
  target_departments: string[];
  publish_at: string;
  expires_at?: string | null;
  is_active: boolean;
  created_by?: string | null;
  created_by_name?: string | null;
}

export const announcementRepository = {
  findAllForAdmin: async (): Promise<SystemAnnouncement[]> => {
    const { data, error } = await supabase
      .from('system_announcements')
      .select('*')
      .order('publish_at', { ascending: false })
      .order('created_at', { ascending: false });

    if (error) throw error;
    const items = (data || []).map(mapSystemAnnouncement);

    // Đếm số lượt đã xem cho từng thông báo (an toàn nếu bảng đọc chưa sẵn sàng)
    const ids = items.map((i) => i.id);
    if (ids.length > 0) {
      const { data: readsData } = await supabase
        .from('system_announcement_reads')
        .select('announcement_id')
        .in('announcement_id', ids);

      if (Array.isArray(readsData)) {
        const counts = new Map<string, number>();
        for (const r of readsData) {
          const aid = (r as any).announcement_id;
          if (aid) counts.set(aid, (counts.get(aid) || 0) + 1);
        }
        return items.map((item) => ({
          ...item,
          readCount: counts.get(item.id) || 0,
        }));
      }
    }

    return items.map((item) => ({ ...item, readCount: 0 }));
  },

  findPublishedForUser: async (userId: string): Promise<SystemAnnouncement[]> => {
    const nowIso = new Date().toISOString();
    const [{ data: announcementsData, error: annError }, { data: readsData, error: readsError }] =
      await Promise.all([
        supabase
          .from('system_announcements')
          .select('*')
          .eq('is_active', true)
          .lte('publish_at', nowIso)
          .order('publish_at', { ascending: false })
          .limit(50),
        supabase
          .from('system_announcement_reads')
          .select('announcement_id')
          .eq('user_id', userId),
      ]);

    if (annError) throw annError;
    if (readsError) throw readsError;

    const readSet = new Set<string>(
      (readsData || []).map((r: any) => String(r.announcement_id))
    );

    return (announcementsData || []).map((row: any) => {
      const mapped = mapSystemAnnouncement(row);
      return {
        ...mapped,
        isRead: readSet.has(mapped.id),
      };
    });
  },

  create: async (payload: AnnouncementWritePayload): Promise<SystemAnnouncement> => {
    const { data, error } = await supabase
      .from('system_announcements')
      .insert(payload)
      .select('*')
      .single();

    if (error) throw error;
    return { ...mapSystemAnnouncement(data), readCount: 0 };
  },

  update: async (
    id: string,
    payload: Partial<AnnouncementWritePayload>
  ): Promise<SystemAnnouncement> => {
    const { data, error } = await supabase
      .from('system_announcements')
      .update(payload)
      .eq('id', id)
      .select('*')
      .single();

    if (error) throw error;
    return mapSystemAnnouncement(data);
  },

  remove: async (id: string): Promise<void> => {
    const { error } = await supabase
      .from('system_announcements')
      .delete()
      .eq('id', id);

    if (error) throw error;
  },

  markAsRead: async (announcementId: string, userId: string): Promise<void> => {
    const { error } = await supabase
      .from('system_announcement_reads')
      .upsert(
        {
          announcement_id: announcementId,
          user_id: userId,
          read_at: new Date().toISOString(),
        },
        { onConflict: 'announcement_id,user_id' }
      );

    if (error) throw error;
  },

  markManyAsRead: async (announcementIds: string[], userId: string): Promise<void> => {
    const uniqueIds = Array.from(new Set(announcementIds.filter(Boolean)));
    if (uniqueIds.length === 0) return;

    const nowIso = new Date().toISOString();
    const rows = uniqueIds.map((announcementId) => ({
      announcement_id: announcementId,
      user_id: userId,
      read_at: nowIso,
    }));

    const { error } = await supabase
      .from('system_announcement_reads')
      .upsert(rows, { onConflict: 'announcement_id,user_id' });

    if (error) throw error;
  },
};
