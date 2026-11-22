-- Migration 013: Hỗ trợ xóa mềm (chuyển trạng thái khóa is_active = false) nhân sự và chặn đăng nhập tuyệt đối khi bị khóa
-- Date: 2026-11-22

-- 1. Cập nhật protect_user_update():
-- - Chặn Admin thường chỉnh sửa hoặc khóa tài khoản của Admin khác / Super Admin.
-- - Khi chuyển trạng thái is_active = false (khóa / xóa mềm), tự động thu hồi session_token ngay lập tức.
CREATE OR REPLACE FUNCTION public.protect_user_update()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
BEGIN
  IF v_uid IS NULL THEN
    RETURN new;
  END IF;

  IF new.id IS DISTINCT FROM old.id
     OR new.email IS DISTINCT FROM old.email
     OR new.created_at IS DISTINCT FROM old.created_at THEN
    RAISE EXCEPTION 'Không được thay đổi email hoặc mã tài khoản' USING ERRCODE = '42501';
  END IF;

  IF NOT public.is_admin() THEN
    IF new.role IS DISTINCT FROM old.role
       OR new.base_salary IS DISTINCT FROM old.base_salary
       OR new.is_active IS DISTINCT FROM old.is_active
       OR new.active IS DISTINCT FROM old.active
       OR new.department IS DISTINCT FROM old.department
       OR new.specialization_id IS DISTINCT FROM old.specialization_id THEN
      RAISE EXCEPTION 'Bạn không có quyền thay đổi vai trò, lương, bộ phận hoặc trạng thái tài khoản'
        USING ERRCODE = '42501';
    END IF;
    RETURN new;
  END IF;

  IF NOT public.is_super_admin() THEN
    IF old.role IN ('SUPER_ADMIN', 'ADMIN') AND old.id <> v_uid THEN
      RAISE EXCEPTION 'Chỉ Thống Trị (Super Admin) mới có quyền chỉnh sửa hoặc khóa tài khoản Quản Trị!' USING ERRCODE = '42501';
    END IF;
    IF new.role IS DISTINCT FROM old.role THEN
      RAISE EXCEPTION 'Chỉ Thống Trị mới được thay đổi vai trò' USING ERRCODE = '42501';
    END IF;
    IF old.role = 'ADMIN' AND new.base_salary IS DISTINCT FROM old.base_salary THEN
      RAISE EXCEPTION 'Chỉ Thống Trị mới có quyền chỉnh sửa lương của Admin!' USING ERRCODE = '42501';
    END IF;
  END IF;

  IF old.id = v_uid AND (
    new.role IS DISTINCT FROM old.role
    OR new.is_active IS DISTINCT FROM old.is_active
    OR new.active IS DISTINCT FROM old.active
  ) THEN
    RAISE EXCEPTION 'Không thể tự thay đổi vai trò hoặc tự khóa tài khoản của chính mình' USING ERRCODE = '42501';
  END IF;

  -- Nếu tài khoản bị chuyển sang trạng thái khóa (is_active = false), xóa ngay phiên đăng nhập hiện tại
  IF new.is_active = FALSE OR (new.active = FALSE AND old.active = TRUE) THEN
    new.is_active := FALSE;
    new.active := FALSE;
    new.session_token := NULL;
    new.session_expires_at := NULL;
  END IF;

  RETURN new;
END;
$$;

-- 2. Đồng bộ trạng thái khóa từ public.users sang auth.users (banned_until) để chặn đăng nhập từ tầng Supabase Auth
CREATE OR REPLACE FUNCTION public.sync_auth_user_ban_status()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
BEGIN
  IF new.is_active IS DISTINCT FROM old.is_active THEN
    IF new.is_active = FALSE THEN
      UPDATE auth.users
      SET banned_until = '2099-12-31 23:59:59+00'::timestamptz,
          updated_at = now()
      WHERE id = new.id;
    ELSE
      UPDATE auth.users
      SET banned_until = NULL,
          updated_at = now()
      WHERE id = new.id;
    END IF;
  END IF;
  RETURN new;
END;
$$;

DROP TRIGGER IF EXISTS trg_sync_auth_user_ban_status ON public.users;
CREATE TRIGGER trg_sync_auth_user_ban_status
AFTER UPDATE OF is_active ON public.users
FOR EACH ROW EXECUTE FUNCTION public.sync_auth_user_ban_status();
