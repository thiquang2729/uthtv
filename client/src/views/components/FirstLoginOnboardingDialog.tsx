import React, { useEffect, useState } from 'react';
import {
  Eye,
  EyeOff,
  KeyRound,
  Landmark,
  LogOut,
  Phone,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from '@/components/ui/input-group';
import {
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
} from '@/components/ui/field';
import { SelectField } from '@/components/ui/select-field';
import { Spinner } from '@/components/ui/spinner';
import { toast } from '@/components/ui/toast';
import { ZaloPhoneField } from './ZaloPhoneField';

import type { User } from '../../models/entities';
import { authApi } from '../../controllers';
import { useCatalogs } from '../../hooks';
import { VIETNAM_BANKS } from '../../constants/banks';
import { extractZaloPhone, isValidZaloUrl, normalizeZaloUrl } from '../../utils/zaloLink';

interface FirstLoginOnboardingDialogProps {
  open: boolean;
  currentUser: User | null;
  onCompleted: (updatedUser: User) => void;
  onLogout?: () => void;
}

export const FirstLoginOnboardingDialog: React.FC<FirstLoginOnboardingDialogProps> = ({
  open,
  currentUser,
  onCompleted,
  onLogout,
}) => {
  const { banks } = useCatalogs();

  const [phone, setPhone] = useState<string>('');
  const [zaloUrl, setZaloUrl] = useState<string>('');
  const [bankName, setBankName] = useState<string>('');
  const [bankNumber, setBankNumber] = useState<string>('');
  const [bankHolder, setBankHolder] = useState<string>('');
  const [newPassword, setNewPassword] = useState<string>('');
  const [confirmPassword, setConfirmPassword] = useState<string>('');
  const [showNewPw, setShowNewPw] = useState<boolean>(false);
  const [showConfirmPw, setShowConfirmPw] = useState<boolean>(false);

  const [submitting, setSubmitting] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (open && currentUser) {
      setPhone(currentUser.phone || '');
      setZaloUrl(extractZaloPhone(currentUser.zaloUrl));
      setBankName(currentUser.bankName || '');
      setBankNumber(currentUser.bankNumber || '');
      setBankHolder(currentUser.bankHolder || '');
      setNewPassword('');
      setConfirmPassword('');
      setErrorMsg(null);
    }
  }, [open, currentUser?.id]);

  if (!currentUser) return null;

  const bankOptions =
    banks.length > 0
      ? banks.map((b) => ({
          value: b.shortName || b.code,
          label: `${b.shortName || b.code} - ${b.name}`,
        }))
      : VIETNAM_BANKS.map((b) => ({
          value: b.code,
          label: `${b.code} - ${b.name}`,
        }));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setErrorMsg(null);

    const cleanPhone = phone.trim();
    const cleanZalo = zaloUrl.trim();
    const cleanBankName = bankName.trim();
    const cleanBankNumber = bankNumber.trim();
    const cleanBankHolder = bankHolder.trim().toUpperCase();

    if (!cleanPhone || !/^[0-9+\s.-]{9,15}$/.test(cleanPhone)) {
      setErrorMsg('Vui lòng nhập số điện thoại hợp lệ (9–15 chữ số)!');
      return;
    }
    if (!cleanZalo || !isValidZaloUrl(cleanZalo)) {
      setErrorMsg(
        'Vui lòng nhập số điện thoại Zalo hợp lệ (9–11 chữ số, VD: 0901234567)!'
      );
      return;
    }
    if (!cleanBankName) {
      setErrorMsg('Vui lòng chọn ngân hàng nhận thù lao!');
      return;
    }
    if (!cleanBankNumber) {
      setErrorMsg('Vui lòng nhập số tài khoản ngân hàng!');
      return;
    }
    if (!cleanBankHolder) {
      setErrorMsg('Vui lòng nhập tên chủ tài khoản ngân hàng!');
      return;
    }
    if (!newPassword || newPassword.length < 6) {
      setErrorMsg('Mật khẩu mới phải có tối thiểu 6 ký tự!');
      return;
    }
    if (confirmPassword !== newPassword) {
      setErrorMsg('Mật khẩu xác nhận không khớp với mật khẩu mới!');
      return;
    }

    const matchedBank = banks.find(
      (b) => b.shortName === cleanBankName || b.name === cleanBankName || b.code === cleanBankName
    );

    try {
      setSubmitting(true);
      const updatedUser = await authApi.completeFirstLoginOnboarding({
        userId: currentUser.id,
        phone: cleanPhone,
        bankId: matchedBank?.id || null,
        bankName: cleanBankName,
        bankNumber: cleanBankNumber,
        bankHolder: cleanBankHolder,
        zaloUrl: normalizeZaloUrl(cleanZalo),
        newPassword,
      });

      toast.success('Đã hoàn tất kích hoạt hồ sơ & cập nhật mật khẩu mới!');
      onCompleted({
        ...currentUser,
        ...updatedUser,
        mustCompleteOnboarding: false,
      });
    } catch (err: any) {
      const msg = err?.message || 'Không thể lưu thông tin hồ sơ. Vui lòng thử lại!';
      setErrorMsg(msg);
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog
      open={open}
      disablePointerDismissal
      onOpenChange={(_nextOpen, eventDetails) => {
        if (
          eventDetails.reason === 'escape-key' ||
          eventDetails.reason === 'outside-press'
        ) {
          eventDetails.cancel();
        }
      }}
    >
      <DialogContent
        showCloseButton={false}
        className="sm:max-w-[620px] max-h-[92vh] overflow-y-auto rounded-2xl border border-solid border-slate-200 bg-white p-5 sm:p-6 text-slate-900 shadow-xl"
      >
        <DialogHeader className="gap-1.5">
          <div className="inline-flex w-fit items-center gap-1.5 rounded-full bg-teal-50 border border-solid border-teal-200 px-3 py-1 text-[11px] font-bold text-[#007a73]">
            <ShieldCheck className="size-3.5" />
            <span>KÍCH HOẠT TÀI KHOẢN LẦN ĐẦU (BẮT BUỘC)</span>
          </div>
          <DialogTitle className="font-editorial-title text-base sm:text-lg font-bold text-slate-900">
            Chào mừng {currentUser.name} đến với UTH-TV Media!
          </DialogTitle>
          <DialogDescription className="text-xs text-slate-600 leading-relaxed">
            Vui lòng điền đầy đủ thông tin liên hệ, tài khoản nhận thù lao, số điện thoại Zalo và đổi mật khẩu mới trước khi bắt đầu sử dụng hệ thống. Tất cả các mục bên dưới đều là <strong>bắt buộc</strong>.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="flex flex-col gap-4 pt-1">
          {/* Nhóm 1: Liên hệ & Zalo */}
          <div className="rounded-xl border border-solid border-slate-200 bg-slate-50/60 p-3.5 space-y-3">
            <div className="text-xs font-bold uppercase tracking-wider text-slate-600 flex items-center gap-1.5">
              <UserCheck className="size-3.5 text-[#007a73]" />
              <span>1. Thông Tin Liên Hệ & Zalo Cá Nhân</span>
            </div>

            <div className="space-y-3">
              <Field>
                <FieldLabel htmlFor="onboard-phone" className="text-xs font-semibold text-slate-700">
                  Số điện thoại <span className="text-red-500">*</span>
                </FieldLabel>
                <InputGroup className="h-9 bg-white border border-solid border-slate-300">
                  <InputGroupAddon align="inline-start">
                    <Phone className="size-3.5 text-slate-400" />
                  </InputGroupAddon>
                  <InputGroupInput
                    id="onboard-phone"
                    value={phone}
                    disabled={submitting}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="VD: 0901234567"
                    className="text-xs"
                  />
                </InputGroup>
              </Field>

              <Field>
                <FieldLabel htmlFor="onboard-zalo" className="text-xs font-semibold text-slate-700">
                  Số điện thoại Zalo <span className="text-red-500">*</span>
                </FieldLabel>
                <ZaloPhoneField
                  id="onboard-zalo"
                  value={zaloUrl}
                  disabled={submitting}
                  onChange={setZaloUrl}
                  placeholder="VD: 0901234567"
                />
                <FieldDescription className="text-[11px] text-slate-500 m-0">
                  Nhập số điện thoại đăng ký Zalo để hệ thống tạo link <strong>zalo.me/&lt;sđt&gt;</strong> mở thẳng ứng dụng Zalo.
                </FieldDescription>
              </Field>
            </div>
          </div>

          {/* Nhóm 2: Thông tin ngân hàng */}
          <div className="rounded-xl border border-solid border-slate-200 bg-slate-50/60 p-3.5 space-y-3">
            <div className="text-xs font-bold uppercase tracking-wider text-slate-600 flex items-center gap-1.5">
              <Landmark className="size-3.5 text-[#007a73]" />
              <span>2. Thông Tin Ngân Hàng Nhận Thù Lao</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Field>
                <FieldLabel htmlFor="onboard-bank" className="text-xs font-semibold text-slate-700">
                  Ngân hàng <span className="text-red-500">*</span>
                </FieldLabel>
                <SelectField
                  id="onboard-bank"
                  showSearch
                  disabled={submitting}
                  value={bankName || undefined}
                  onChange={(val) => setBankName(val || '')}
                  placeholder="Chọn ngân hàng..."
                  options={bankOptions}
                  className="h-9 bg-white border border-solid border-slate-300"
                />
              </Field>

              <Field>
                <FieldLabel htmlFor="onboard-bank-number" className="text-xs font-semibold text-slate-700">
                  Số tài khoản <span className="text-red-500">*</span>
                </FieldLabel>
                <Input
                  id="onboard-bank-number"
                  value={bankNumber}
                  disabled={submitting}
                  onChange={(e) => setBankNumber(e.target.value)}
                  placeholder="VD: 0123456789"
                  className="h-9 text-xs bg-white border border-solid border-slate-300 tabular-nums"
                />
              </Field>

              <Field className="sm:col-span-2">
                <FieldLabel htmlFor="onboard-bank-holder" className="text-xs font-semibold text-slate-700">
                  Tên chủ tài khoản (IN HOA KHÔNG DẤU) <span className="text-red-500">*</span>
                </FieldLabel>
                <Input
                  id="onboard-bank-holder"
                  value={bankHolder}
                  disabled={submitting}
                  onChange={(e) => setBankHolder(e.target.value.toUpperCase())}
                  placeholder="VD: LE QUANG THI"
                  className="h-9 text-xs uppercase font-semibold bg-white border border-solid border-slate-300"
                />
              </Field>
            </div>
          </div>

          {/* Nhóm 3: Bắt buộc đổi mật khẩu */}
          <div className="rounded-xl border border-solid border-slate-200 bg-slate-50/60 p-3.5 space-y-3">
            <div className="text-xs font-bold uppercase tracking-wider text-slate-600 flex items-center gap-1.5">
              <KeyRound className="size-3.5 text-[#007a73]" />
              <span>3. Thiết Lập Mật Khẩu Cá Nhân Mới</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Field>
                <FieldLabel htmlFor="onboard-new-pw" className="text-xs font-semibold text-slate-700">
                  Mật khẩu mới <span className="text-red-500">*</span>
                </FieldLabel>
                <InputGroup className="h-9 bg-white border border-solid border-slate-300">
                  <InputGroupInput
                    id="onboard-new-pw"
                    type={showNewPw ? 'text' : 'password'}
                    value={newPassword}
                    disabled={submitting}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Tối thiểu 6 ký tự"
                    autoComplete="new-password"
                    className="text-xs"
                  />
                  <InputGroupAddon align="inline-end">
                    <InputGroupButton
                      size="icon-xs"
                      tabIndex={-1}
                      onClick={() => setShowNewPw((v) => !v)}
                      aria-label={showNewPw ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                    >
                      {showNewPw ? <EyeOff className="size-3.5" /> : <Eye className="size-3.5" />}
                    </InputGroupButton>
                  </InputGroupAddon>
                </InputGroup>
              </Field>

              <Field>
                <FieldLabel htmlFor="onboard-confirm-pw" className="text-xs font-semibold text-slate-700">
                  Xác nhận mật khẩu mới <span className="text-red-500">*</span>
                </FieldLabel>
                <InputGroup className="h-9 bg-white border border-solid border-slate-300">
                  <InputGroupInput
                    id="onboard-confirm-pw"
                    type={showConfirmPw ? 'text' : 'password'}
                    value={confirmPassword}
                    disabled={submitting}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Nhập lại mật khẩu mới"
                    autoComplete="new-password"
                    className="text-xs"
                  />
                  <InputGroupAddon align="inline-end">
                    <InputGroupButton
                      size="icon-xs"
                      tabIndex={-1}
                      onClick={() => setShowConfirmPw((v) => !v)}
                      aria-label={showConfirmPw ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                    >
                      {showConfirmPw ? <EyeOff className="size-3.5" /> : <Eye className="size-3.5" />}
                    </InputGroupButton>
                  </InputGroupAddon>
                </InputGroup>
              </Field>
            </div>
          </div>

          {errorMsg && (
            <FieldError className="rounded-lg border border-solid border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-red-700">
              {errorMsg}
            </FieldError>
          )}

          <DialogFooter className="gap-2 pt-2 border-0 border-t border-solid border-slate-200 sm:justify-between">
            {onLogout ? (
              <Button
                type="button"
                variant="outline"
                disabled={submitting}
                onClick={onLogout}
                className="text-xs font-semibold border border-solid border-slate-300 text-slate-600"
              >
                <LogOut className="size-3.5" />
                <span>Đăng xuất</span>
              </Button>
            ) : (
              <div />
            )}

            <Button
              type="submit"
              disabled={submitting}
              className="bg-[#007a73] hover:bg-[#005f5a] text-white text-xs font-bold px-5 h-9"
            >
              {submitting ? (
                <>
                  <Spinner className="size-3.5" />
                  <span>Đang lưu & kích hoạt...</span>
                </>
              ) : (
                <span>Hoàn Tất & Bắt Đầu Sử Dụng</span>
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};
