import React, { useRef, useState } from 'react';
import { CheckCircle2, ExternalLink, QrCode, Trash2, Upload } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { Spinner } from '@/components/ui/spinner';
import { toast } from '@/components/ui/toast';
import { decodeZaloQrFromImageFile, getZaloOpenUrl } from '../../utils/zaloLink';

export interface ZaloQrDecodeFieldProps {
  id?: string;
  value?: string;
  onChange?: (nextUrl: string) => void;
  disabled?: boolean;
  allowClear?: boolean;
  'aria-invalid'?: boolean;
}

export const ZaloQrDecodeField: React.FC<ZaloQrDecodeFieldProps> = ({
  id,
  value = '',
  onChange,
  disabled = false,
  allowClear = false,
  'aria-invalid': ariaInvalid,
}) => {
  const [decoding, setDecoding] = useState<boolean>(false);
  const [decodeError, setDecodeError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const resolvedUrl = getZaloOpenUrl(value);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    // Xóa ngay tham chiếu file trên input vì chỉ giải mã lấy link, không giữ file ảnh
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
    if (!file) return;

    setDecodeError(null);
    try {
      setDecoding(true);
      const decodedUrl = await decodeZaloQrFromImageFile(file);
      onChange?.(decodedUrl);
      toast.success('Đã giải mã ảnh QR thành link trang cá nhân Zalo!');
    } catch (err: any) {
      const msg = err?.message || 'Không thể giải mã ảnh QR Zalo này!';
      setDecodeError(msg);
      toast.error(msg);
    } finally {
      setDecoding(false);
    }
  };

  return (
    <div className="space-y-1.5">
      <div
        className={`rounded-xl border border-solid p-2.5 bg-white transition-colors ${
          ariaInvalid || decodeError
            ? 'border-red-300 bg-red-50/30'
            : resolvedUrl
            ? 'border-[#99c7ff] bg-[#f5f9ff]'
            : 'border-slate-300'
        }`}
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <div className="flex items-center gap-2.5 min-w-0 flex-1">
            <div
              className={`size-8 rounded-lg flex items-center justify-center shrink-0 border border-solid ${
                resolvedUrl
                  ? 'bg-[#0068ff] text-white border-[#0052cc]'
                  : 'bg-slate-100 text-slate-500 border-slate-200'
              }`}
            >
              <QrCode className="size-4" />
            </div>

            {resolvedUrl ? (
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5 text-[11px] font-bold text-emerald-700">
                  <CheckCircle2 className="size-3.5 shrink-0" />
                  <span>Đã giải mã link Zalo cá nhân</span>
                </div>
                <div className="flex items-center gap-1.5 mt-0.5 min-w-0">
                  <span
                    className="text-xs font-medium text-slate-700 truncate select-all"
                    title={resolvedUrl}
                  >
                    {resolvedUrl}
                  </span>
                  <a
                    href={resolvedUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="no-underline hover:no-underline inline-flex items-center gap-0.5 text-[11px] font-bold text-[#0068ff] hover:text-[#0052cc] shrink-0"
                    title="Mở thử trang cá nhân Zalo"
                  >
                    <ExternalLink className="size-3" />
                  </a>
                </div>
              </div>
            ) : (
              <div className="min-w-0 flex-1">
                <div className="text-xs font-semibold text-slate-700">
                  Chưa có link trang cá nhân Zalo
                </div>
                <div className="text-[11px] text-slate-500 truncate">
                  Tải ảnh Mã QR cá nhân Zalo để hệ thống tự giải mã ra link (không lưu ảnh)
                </div>
              </div>
            )}
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <Button
              id={id}
              type="button"
              size="sm"
              disabled={disabled || decoding}
              onClick={() => fileInputRef.current?.click()}
              className="h-8 px-3 text-xs font-bold bg-[#0068ff] hover:bg-[#0052cc] !text-white border-none shadow-xs"
            >
              {decoding ? (
                <>
                  <Spinner className="size-3.5" />
                  <span>Đang giải mã...</span>
                </>
              ) : (
                <>
                  <Upload className="size-3.5" />
                  <span>{resolvedUrl ? 'Đổi ảnh QR' : 'Tải ảnh QR Zalo'}</span>
                </>
              )}
            </Button>

            {allowClear && resolvedUrl && !disabled && !decoding && (
              <Button
                type="button"
                variant="outline"
                size="icon-sm"
                onClick={() => {
                  setDecodeError(null);
                  onChange?.('');
                }}
                title="Xóa link Zalo"
                className="h-8 w-8 border border-solid border-slate-200 text-slate-500 hover:text-red-600"
              >
                <Trash2 className="size-3.5" />
              </Button>
            )}

            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="hidden"
              onChange={handleFileChange}
            />
          </div>
        </div>
      </div>

      {decodeError && (
        <p className="text-[11px] font-semibold text-red-600 m-0">
          {decodeError}
        </p>
      )}
    </div>
  );
};
