-- Migration 018: Quy chuẩn cơ cấu tổ chức thành 3 khối chuyên môn chính:
-- 1. Kỹ Thuật (bao gồm Quay Dựng & Thiết Kế Ấn Phẩm)
-- 2. Biên Tập (bao gồm Content & Dẫn Chương Trình / MC)
-- 3. Hậu Cần (Sản Xuất & Hiện Trường)

UPDATE public.specializations
SET name = 'Kỹ Thuật',
    description = 'Vận hành máy quay, thiết bị kỹ thuật, dựng video, thiết kế ấn phẩm đồ họa, livestream',
    is_active = true
WHERE code = 'TECHNICAL';

UPDATE public.specializations
SET name = 'Biên Tập',
    description = 'Lên kịch bản, biên tập nội dung, phóng sự, dẫn chương trình / MC',
    is_active = true
WHERE code = 'CONTENT';

UPDATE public.specializations
SET name = 'Hậu Cần',
    description = 'Quản lý đạo cụ, hậu cần trường quay, điều phối hiện trường, âm thanh ánh sáng',
    is_active = true
WHERE code = 'LOGISTICS';

-- Chuyển trạng thái các vai trò con cũ (MC, DESIGN) sang phụ thuộc (không hiển thị độc lập ở cấp khối)
UPDATE public.specializations
SET is_active = false
WHERE code IN ('MC', 'DESIGN');
