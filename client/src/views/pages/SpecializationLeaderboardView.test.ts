import { describe, it, expect } from 'vitest';
import {
  normalizeSpecCode,
  getHonorTitle,
  SpecLeaderboardRow,
} from './SpecializationLeaderboardView';

describe('SpecializationLeaderboardView', () => {
  describe('normalizeSpecCode', () => {
    it('normalizes technical and cameraman/editor roles to TECHNICAL', () => {
      expect(normalizeSpecCode('TECHNICAL')).toBe('TECHNICAL');
      expect(normalizeSpecCode('technical')).toBe('TECHNICAL');
      expect(normalizeSpecCode('Quay phim sự kiện')).toBe('TECHNICAL');
      expect(normalizeSpecCode('Dựng video recap')).toBe('TECHNICAL');
      expect(normalizeSpecCode('Kỹ thuật livestream')).toBe('TECHNICAL');
      expect(normalizeSpecCode('Ky thuat am thanh')).toBe('TECHNICAL');
    });

    it('normalizes content, scriptwriting, and MC/hosting roles to CONTENT (Khối Biên Tập)', () => {
      expect(normalizeSpecCode('CONTENT')).toBe('CONTENT');
      expect(normalizeSpecCode('Biên tập kịch bản')).toBe('CONTENT');
      expect(normalizeSpecCode('Nội dung truyền thông')).toBe('CONTENT');
      expect(normalizeSpecCode('Bien tap vien')).toBe('CONTENT');
      expect(normalizeSpecCode('Kịch bản chương trình')).toBe('CONTENT');
      expect(normalizeSpecCode('MC')).toBe('CONTENT');
      expect(normalizeSpecCode('mc')).toBe('CONTENT');
      expect(normalizeSpecCode('Dẫn chương trình')).toBe('CONTENT');
      expect(normalizeSpecCode('Dan chuong trinh chinh')).toBe('CONTENT');
      expect(normalizeSpecCode('Host talkshow')).toBe('CONTENT');
    });

    it('normalizes technical, cameraman/editor, and graphic design roles to TECHNICAL (Khối Kỹ Thuật)', () => {
      expect(normalizeSpecCode('TECHNICAL')).toBe('TECHNICAL');
      expect(normalizeSpecCode('technical')).toBe('TECHNICAL');
      expect(normalizeSpecCode('Quay phim sự kiện')).toBe('TECHNICAL');
      expect(normalizeSpecCode('Dựng video recap')).toBe('TECHNICAL');
      expect(normalizeSpecCode('Kỹ thuật livestream')).toBe('TECHNICAL');
      expect(normalizeSpecCode('Ky thuat am thanh')).toBe('TECHNICAL');
      expect(normalizeSpecCode('DESIGN')).toBe('TECHNICAL');
      expect(normalizeSpecCode('Thiết kế poster')).toBe('TECHNICAL');
      expect(normalizeSpecCode('Đồ họa sân khấu')).toBe('TECHNICAL');
      expect(normalizeSpecCode('Thiet ke banner')).toBe('TECHNICAL');
      expect(normalizeSpecCode('Poster design')).toBe('TECHNICAL');
    });

    it('normalizes logistics and stage production roles to LOGISTICS', () => {
      expect(normalizeSpecCode('LOGISTICS')).toBe('LOGISTICS');
      expect(normalizeSpecCode('Hậu cần sự kiện')).toBe('LOGISTICS');
      expect(normalizeSpecCode('Hau can san xuat')).toBe('LOGISTICS');
      expect(normalizeSpecCode('Sản xuất hiện trường')).toBe('LOGISTICS');
      expect(normalizeSpecCode('Quản lý đạo cụ')).toBe('LOGISTICS');
    });

    it('returns OTHER for unrecognized or undefined roles', () => {
      expect(normalizeSpecCode('')).toBe('OTHER');
      expect(normalizeSpecCode(undefined)).toBe('OTHER');
      expect(normalizeSpecCode('Khách mời đặc biệt')).toBe('OTHER');
    });
  });

  describe('getHonorTitle', () => {
    it('awards MVP title and gold badge to Rank 1 with completed jobs for 3 main blocks', () => {
      const techMvp = getHonorTitle(1, 'TECHNICAL', 5, 100);
      expect(techMvp.title).toBe('Thủ Lĩnh Kỹ Thuật & Đồ Họa');
      expect(techMvp.color).toBe('gold');

      const contentMvp = getHonorTitle(1, 'CONTENT', 6, 90);
      expect(contentMvp.title).toBe('Bậc Thầy Biên Tập & MC');
      expect(contentMvp.color).toBe('gold');

      const logisticsMvp = getHonorTitle(1, 'LOGISTICS', 7, 100);
      expect(logisticsMvp.title).toBe('Trụ Cột Hậu Cần Vững Vàng');
      expect(logisticsMvp.color).toBe('gold');
    });

    it('awards Á Quân Năng Nổ and cyan badge to Rank 2', () => {
      const res = getHonorTitle(2, 'TECHNICAL', 4, 80);
      expect(res.title).toBe('Á Quân Năng Nổ');
      expect(res.color).toBe('cyan');
    });

    it('awards Top 3 Bền Bỉ and blue badge to Rank 3', () => {
      const res = getHonorTitle(3, 'CONTENT', 3, 75);
      expect(res.title).toBe('Top 3 Bền Bỉ');
      expect(res.color).toBe('blue');
    });

    it('awards Chiến Thần Tác Nghiệp for >= 10 completed jobs', () => {
      const res = getHonorTitle(4, 'TECHNICAL', 12, 85);
      expect(res.title).toBe('Chiến Thần Tác Nghiệp');
      expect(res.color).toBe('volcano');
    });

    it('awards Hiệu Suất Tuyệt Đối 100% for 100% completion rate with >= 3 jobs', () => {
      const res = getHonorTitle(5, 'TECHNICAL', 4, 100);
      expect(res.title).toBe('Hiệu Suất Tuyệt Đối 100%');
      expect(res.color).toBe('green');
    });

    it('awards Thành Viên Dự Bị when 0 jobs are completed', () => {
      const res = getHonorTitle(1, 'TECHNICAL', 0, 0);
      expect(res.title).toBe('Thành Viên Dự Bị');
      expect(res.color).toBe('default');
    });
  });
});
