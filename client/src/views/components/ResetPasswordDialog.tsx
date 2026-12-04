import React, { useState, useEffect } from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from '@/components/ui/input-group';
import { Field, FieldLabel, FieldError, FieldGroup } from '@/components/ui/field';
import { toast } from '@/components/ui/toast';
import { Lock, KeyRound, Eye, EyeOff, ShieldCheck, CheckCircle2 } from 'lucide-react';
import { authApi } from '../../controllers';

export interface ResetPasswordDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess?: () => void;
}

export const ResetPasswordDialog: React.FC<ResetPasswordDialogProps> = ({
  open,
  onOpenChange,
  onSuccess,
}) => {
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showNewPw, setShowNewPw] = useState(false);
  const [showConfirmPw, setShowConfirmPw] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isSuccess, setIsSuccess] = useState(false);

  useEffect(() => {
    if (!open) {
      setNewPassword('');
      setConfirmPassword('');
      setErrorMsg(null);
      setIsSuccess(false);
    }
  }, [open]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!newPassword || newPassword.length < 6) {
      setErrorMsg('Mật khẩu mới phải có tối thiểu 6 ký tự!');
      return;
    }

    if (newPassword !== confirmPassword) {
      setErrorMsg('Mật khẩu xác nhận không khớp với mật khẩu mới!');
      return;
    }

    try {
      setIsSubmitting(true);
      await authApi.resetPasswordWithRecovery(newPassword);
      setIsSuccess(true);
      toast.success('Đặt lại mật khẩu thành công! Vui lòng đăng nhập bằng mật khẩu mới.');
    } catch (err: any) {
      const msg = err?.message || 'Không thể đặt lại mật khẩu! Vui lòng thử lại sau.';
      setErrorMsg(msg);
      toast.error(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleClose = () => {
    if (isSubmitting) return;
    const wasSuccess = isSuccess;
    setNewPassword('');
    setConfirmPassword('');
    setErrorMsg(null);
    setIsSuccess(false);
    onOpenChange(false);
    if (wasSuccess) {
      onSuccess?.();
    }
  };

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="sm:max-w-[440px]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 font-editorial-title text-base sm:text-lg font-bold uppercase text-zinc-900">
            <ShieldCheck className="size-5 text-[#007a73]" />
            <span>Thiết Lập Mật Khẩu Mới</span>
          </DialogTitle>
          <DialogDescription className="text-xs text-zinc-500 font-editorial-body">
            Xác thực liên kết thành công. Vui lòng tạo mật khẩu mới an toàn cho tài khoản của bạn.
          </DialogDescription>
        </DialogHeader>

        {isSuccess ? (
          <div className="py-4 flex flex-col items-center text-center gap-3">
            <div className="size-12 rounded-full bg-teal-50 border border-teal-200 text-[#007a73] flex items-center justify-center">
              <CheckCircle2 className="size-6 text-[#007a73]" />
            </div>
            <h4 className="font-editorial-title text-base font-bold text-zinc-900">
              Cập Nhật Mật Khẩu Thành Công!
            </h4>
            <p className="text-xs text-zinc-600 leading-relaxed max-w-xs">
              Mật khẩu mới đã được lưu vào hệ thống an toàn. Bạn có thể sử dụng mật khẩu này để đăng nhập ngay bây giờ.
            </p>
            <DialogFooter className="w-full pt-2">
              <Button
                type="button"
                className="w-full bg-[#111215] hover:bg-black text-white text-xs font-semibold py-2.5 rounded-xl cursor-pointer"
                onClick={handleClose}
              >
                Đăng Nhập Ngay
              </Button>
            </DialogFooter>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="flex flex-col gap-4 py-1">
            <FieldGroup className="gap-3.5">
              <Field>
                <FieldLabel htmlFor="reset-new-password" className="text-xs font-bold text-zinc-700">
                  Mật khẩu mới
                </FieldLabel>
                <InputGroup className="h-10 rounded-xl border-zinc-200">
                  <InputGroupAddon align="inline-start">
                    <KeyRound className="size-4 text-zinc-400" />
                  </InputGroupAddon>
                  <InputGroupInput
                    id="reset-new-password"
                    type={showNewPw ? 'text' : 'password'}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Tối thiểu 6 ký tự"
                    className="text-sm"
                    autoComplete="new-password"
                    disabled={isSubmitting}
                  />
                  <InputGroupAddon align="inline-end">
                    <InputGroupButton
                      size="icon-xs"
                      tabIndex={-1}
                      onClick={() => setShowNewPw((v) => !v)}
                      aria-label={showNewPw ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                    >
                      {showNewPw ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                    </InputGroupButton>
                  </InputGroupAddon>
                </InputGroup>
              </Field>

              <Field>
                <FieldLabel htmlFor="reset-confirm-password" className="text-xs font-bold text-zinc-700">
                  Xác nhận mật khẩu mới
                </FieldLabel>
                <InputGroup className="h-10 rounded-xl border-zinc-200">
                  <InputGroupAddon align="inline-start">
                    <Lock className="size-4 text-zinc-400" />
                  </InputGroupAddon>
                  <InputGroupInput
                    id="reset-confirm-password"
                    type={showConfirmPw ? 'text' : 'password'}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Nhập lại mật khẩu mới"
                    className="text-sm"
                    autoComplete="new-password"
                    disabled={isSubmitting}
                  />
                  <InputGroupAddon align="inline-end">
                    <InputGroupButton
                      size="icon-xs"
                      tabIndex={-1}
                      onClick={() => setShowConfirmPw((v) => !v)}
                      aria-label={showConfirmPw ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                    >
                      {showConfirmPw ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                    </InputGroupButton>
                  </InputGroupAddon>
                </InputGroup>
              </Field>
            </FieldGroup>

            {errorMsg && (
              <div className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-700">
                {errorMsg}
              </div>
            )}

            <DialogFooter className="flex flex-col sm:flex-row gap-2 pt-2">
              <Button
                type="button"
                variant="outline"
                className="text-xs rounded-xl"
                onClick={handleClose}
                disabled={isSubmitting}
              >
                Hủy bỏ
              </Button>
              <Button
                type="submit"
                className="bg-[#007a73] hover:bg-[#005f5a] text-white text-xs font-semibold rounded-xl"
                loading={isSubmitting}
              >
                Lưu Mật Khẩu Mới
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
};
