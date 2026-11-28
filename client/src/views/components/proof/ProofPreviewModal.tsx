import React, { useState } from 'react';
import {
  X,
  ExternalLink,
  ZoomIn,
  ZoomOut,
  RotateCw,
  Download,
  Calendar,
  MapPin,
  User as UserIcon,
  Video,
  FolderOpen,
  RefreshCw,
  Trash2,
} from 'lucide-react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { parseProofUrl } from '@/utils/proofStorage';
import dayjs from 'dayjs';

export interface ProofPreviewModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  url?: string | null;
  title?: string;
  operatorName?: string;
  deviceName?: string;
  timestamp?: string | null;
  location?: string | null;
  type?: 'EVENT_CHECKIN' | 'EVENT_CHECKOUT' | 'DEVICE_CHECKIN' | 'DEVICE_CHECKOUT' | string;
  canManageProof?: boolean;
  onEditProof?: () => void;
  onDeleteProof?: () => Promise<void> | void;
}

export const ProofPreviewModal: React.FC<ProofPreviewModalProps> = ({
  open,
  onOpenChange,
  url,
  title,
  operatorName,
  deviceName,
  timestamp,
  location,
  type,
  canManageProof = false,
  onEditProof,
  onDeleteProof,
}) => {
  const [scale, setScale] = useState<number>(1);
  const [rotation, setRotation] = useState<number>(0);

  const urlInfo = parseProofUrl(url);

  const handleReset = () => {
    setScale(1);
    setRotation(0);
  };

  const handleZoomIn = () => setScale((prev) => Math.min(prev + 0.25, 3));
  const handleZoomOut = () => setScale((prev) => Math.max(prev - 0.25, 0.5));
  const handleRotate = () => setRotation((prev) => (prev + 90) % 360);

  const typeLabel =
    type === 'EVENT_CHECKIN'
      ? 'Check-in Có mặt sự kiện'
      : type === 'EVENT_CHECKOUT'
        ? 'Check-out Kết thúc sự kiện'
        : type === 'DEVICE_CHECKIN'
          ? 'Check-in Nhận thiết bị'
          : type === 'DEVICE_CHECKOUT'
            ? 'Check-out Trả thiết bị'
            : 'Minh chứng Timemark';

  return (
    <Dialog
      open={open}
      onOpenChange={(v) => {
        if (!v) handleReset();
        onOpenChange(v);
      }}
    >
      <DialogContent className="sm:max-w-4xl max-h-[95vh] flex flex-col p-4 gap-3 bg-white">
        <DialogHeader className="border-b border-slate-100 pb-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pr-6">
            <div className="min-w-0">
              <DialogTitle className="text-base font-bold text-slate-900 flex items-center gap-2 flex-wrap">
                <span>📸 {title || typeLabel}</span>
                <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-teal-100 text-[#007a73]">
                  {typeLabel}
                </span>
              </DialogTitle>

              {/* Thông tin phụ: Thời gian, vị trí, người thực hiện */}
              <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500 mt-1.5">
                {operatorName && (
                  <span className="inline-flex items-center gap-1 font-medium text-slate-700">
                    <UserIcon className="size-3.5 text-slate-400" /> {operatorName}
                  </span>
                )}

                {deviceName && (
                  <span className="inline-flex items-center gap-1 font-medium text-sky-700">
                    <Video className="size-3.5 text-sky-500" /> {deviceName}
                  </span>
                )}

                {timestamp && (
                  <span className="inline-flex items-center gap-1">
                    <Calendar className="size-3.5 text-slate-400" />{' '}
                    {dayjs(timestamp).format('HH:mm - DD/MM/YYYY')}
                  </span>
                )}

                {location && (
                  <span className="inline-flex items-center gap-1 text-emerald-700">
                    <MapPin className="size-3.5 text-emerald-500" /> {location}
                  </span>
                )}
              </div>
            </div>

            {/* Thao tác Đổi ảnh khác hoặc Xóa ảnh khi người thực hiện gửi sai ảnh */}
            {canManageProof && (onEditProof || onDeleteProof) && (
              <div className="flex items-center gap-2 self-start sm:self-center shrink-0">
                {onEditProof && (
                  <Button
                    size="sm"
                    variant="outline"
                    className="border-sky-300 text-sky-700 bg-sky-50 hover:bg-sky-100 hover:text-sky-800 text-xs font-semibold h-8"
                    onClick={() => {
                      onOpenChange(false);
                      onEditProof();
                    }}
                    title="Gửi lại ảnh khác nếu đã gửi nhầm ảnh"
                  >
                    <RefreshCw className="size-3.5 mr-1 text-sky-600" /> Đổi ảnh khác
                  </Button>
                )}

                {onDeleteProof && (
                  <ConfirmDialog
                    title="Xác nhận xóa ảnh minh chứng?"
                    description="Nếu bạn gửi sai ảnh, thao tác này sẽ xóa ảnh hiện tại để bạn có thể thực hiện Check-in / Check-out lại từ đầu."
                    okText="Xác nhận xóa ảnh"
                    cancelText="Giữ lại"
                    danger
                    onConfirm={async () => {
                      await onDeleteProof();
                      onOpenChange(false);
                    }}
                  >
                    <Button
                      size="sm"
                      variant="outline"
                      className="border-red-200 text-red-600 bg-red-50 hover:bg-red-100 hover:text-red-700 text-xs font-semibold h-8"
                      title="Xóa ảnh minh chứng này"
                    >
                      <Trash2 className="size-3.5 mr-1 text-red-500" /> Xóa ảnh
                    </Button>
                  </ConfirmDialog>
                )}
              </div>
            )}
          </div>
        </DialogHeader>

        {/* Khung hiển thị ảnh */}
        <div className="relative flex-1 min-h-[320px] max-h-[65vh] bg-slate-900 rounded-xl overflow-hidden flex items-center justify-center p-2 select-none">
          {urlInfo.isDirectImage ? (
            <div className="w-full h-full flex items-center justify-center overflow-auto">
              <img
                src={urlInfo.displayUrl}
                alt={title || 'Minh chứng Timemark'}
                style={{
                  transform: `scale(${scale}) rotate(${rotation}deg)`,
                  transition: 'transform 0.15s ease-out',
                }}
                className="max-h-[60vh] max-w-full object-contain rounded shadow-lg"
              />
            </div>
          ) : (
            <div className="text-center p-6 text-white space-y-3">
              <div className="p-3 bg-white/10 rounded-full inline-block">
                <FolderOpen className="size-8 text-teal-400" />
              </div>
              <div className="font-semibold text-sm">
                Minh chứng được lưu dưới dạng liên kết thư mục / tệp Google Drive
              </div>
              <div className="text-xs text-slate-300 max-w-md mx-auto truncate">
                {urlInfo.originalUrl}
              </div>
              <div className="pt-2">
                <Button
                  size="sm"
                  variant="default"
                  className="bg-[#007a73] hover:bg-[#005f5a] text-white"
                  onClick={() => window.open(urlInfo.originalUrl, '_blank')}
                >
                  <ExternalLink className="size-3.5 mr-1.5" /> Mở trong Google Drive
                </Button>
              </div>
            </div>
          )}
        </div>

        {/* Thanh công cụ xem ảnh */}
        {urlInfo.isDirectImage && (
          <div className="flex items-center justify-between gap-2 pt-1 border-t border-slate-100 text-xs">
            <div className="flex items-center gap-1">
              <Button
                size="xs"
                variant="outline"
                onClick={handleZoomIn}
                title="Phóng to"
                disabled={scale >= 3}
              >
                <ZoomIn className="size-3.5 mr-1" /> Phóng to
              </Button>
              <Button
                size="xs"
                variant="outline"
                onClick={handleZoomOut}
                title="Thu nhỏ"
                disabled={scale <= 0.5}
              >
                <ZoomOut className="size-3.5 mr-1" /> Thu nhỏ
              </Button>
              <Button
                size="xs"
                variant="outline"
                onClick={handleRotate}
                title="Xoay ảnh 90 độ"
              >
                <RotateCw className="size-3.5 mr-1" /> Xoay ảnh
              </Button>
              {(scale !== 1 || rotation !== 0) && (
                <Button
                  size="xs"
                  variant="ghost"
                  onClick={handleReset}
                  className="text-slate-500 text-[11px]"
                >
                  Mặc định
                </Button>
              )}
            </div>

            <div className="flex items-center gap-1.5">
              <Button
                size="xs"
                variant="outline"
                onClick={() => {
                  const link = document.createElement('a');
                  link.href = urlInfo.displayUrl;
                  link.download = `timemark_${dayjs().format('YYYYMMDD_HHmmss')}.jpg`;
                  link.target = '_blank';
                  link.click();
                }}
              >
                <Download className="size-3.5 mr-1" /> Tải về
              </Button>

              <Button
                size="xs"
                variant="outline"
                onClick={() => window.open(urlInfo.originalUrl, '_blank')}
              >
                <ExternalLink className="size-3.5 mr-1" /> Tab mới
              </Button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
};
