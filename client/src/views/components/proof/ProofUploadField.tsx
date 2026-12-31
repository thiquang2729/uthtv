import { StoredImage } from '@/components/ui/stored-image';
import React, { useState, useRef, useEffect } from 'react';
import {
  Camera,
  Upload,
  Link2,
  X,
  Eye,
  CheckCircle2,
  Loader2,
  RefreshCw,
  FolderOpen,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { uploadProofFile, parseProofUrl } from '@/utils/proofStorage';
import { toast } from '@/components/ui/toast';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';

export interface ProofUploadFieldProps {
  value?: string;
  onChange?: (val: string) => void;
  userId?: string;
  subfolder?: string;
  placeholder?: string;
  driveFolderUrl?: string;
}

export const ProofUploadField: React.FC<ProofUploadFieldProps> = ({
  value = '',
  onChange,
  userId = 'general',
  subfolder = 'checkins',
  placeholder = 'Dán link Google Drive hoặc tải ảnh lên...',
  driveFolderUrl,
}) => {
  const [isUploading, setIsUploading] = useState<boolean>(false);
  const [isFallbackLink, setIsFallbackLink] = useState<boolean>(false);
  const [previewOpen, setPreviewOpen] = useState<boolean>(false);
  const [dragActive, setDragActive] = useState<boolean>(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);

  const urlInfo = parseProofUrl(value);

  // Nếu giá trị ban đầu là link không phải ảnh trực tiếp (VD: folder Drive / URL khác), tự động mở chế độ link
  useEffect(() => {
    if (value && !urlInfo.isDirectImage && !isFallbackLink) {
      setIsFallbackLink(true);
    }
  }, [value, urlInfo.isDirectImage, isFallbackLink]);

  const handleProcessFile = async (file: File) => {
    if (!file.type.startsWith('image/')) {
      toast.warning('Vui lòng chỉ chọn tệp hình ảnh (JPG, PNG, WebP)!');
      return;
    }

    try {
      setIsUploading(true);
      const res = await uploadProofFile(file, userId, subfolder);
      onChange?.(res.url);
      toast.success(
        res.isBase64
          ? 'Đã tải và lưu ảnh minh chứng thành công!'
          : 'Đã tải ảnh minh chứng lên hệ thống thành công!'
      );
    } catch (err: any) {
      toast.error(err?.message || 'Không thể tải ảnh lên, vui lòng thử lại!');
    } finally {
      setIsUploading(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleProcessFile(e.dataTransfer.files[0]);
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
  };

  const handleClear = () => {
    onChange?.('');
    if (fileInputRef.current) fileInputRef.current.value = '';
    if (cameraInputRef.current) cameraInputRef.current.value = '';
  };

  return (
    <div className="proof-upload-field space-y-2">
      {/* Hidden inputs */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          const selectedFile = e.target.files?.[0];
          e.target.value = '';
          if (selectedFile) {
            handleProcessFile(selectedFile);
          }
        }}
      />
      <input
        ref={cameraInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        className="hidden"
        onChange={(e) => {
          const selectedFile = e.target.files?.[0];
          e.target.value = '';
          if (selectedFile) {
            handleProcessFile(selectedFile);
          }
        }}
      />

      {/* Chế độ nhập Link Drive fallback */}
      {isFallbackLink ? (
        <div className="space-y-2">
          <div className="relative flex items-center">
            <Input
              value={value}
              onChange={(e) => onChange?.(e.target.value)}
              placeholder={placeholder}
              className="text-xs pr-8"
            />
            {value && (
              <button
                type="button"
                onClick={handleClear}
                className="absolute right-2 text-slate-400 hover:text-slate-600 p-1"
                title="Xóa liên kết"
              >
                <X className="size-3.5" />
              </button>
            )}
          </div>

          <div className="flex items-center justify-between text-[11px] text-slate-500">
            <button
              type="button"
              onClick={() => setIsFallbackLink(false)}
              className="text-[#007a73] font-medium hover:underline inline-flex items-center gap-1 cursor-pointer"
            >
              <Camera className="size-3" /> Chuyển sang tải ảnh / chụp ảnh trực tiếp
            </button>

            {driveFolderUrl && (
              <a
                href={driveFolderUrl}
                target="_blank"
                rel="noreferrer"
                className="text-slate-500 hover:text-slate-800 hover:underline inline-flex items-center gap-1"
              >
                <FolderOpen className="size-3" /> Mở thư mục Job Drive
              </a>
            )}
          </div>
        </div>
      ) : (
        /* Chế độ Upload / Chụp ảnh trực tiếp */
        <div>
          {value && urlInfo.isDirectImage && !isUploading ? (
            /* Đã có ảnh - Card xem trước */
            <div className="p-3 rounded-xl border border-teal-200 bg-teal-50/60 flex items-center justify-between gap-3 shadow-sm">
              <div className="flex items-center gap-3 min-w-0">
                <div
                  className="relative size-14 rounded-lg overflow-hidden border border-teal-300 bg-slate-100 flex-shrink-0 cursor-pointer group"
                  onClick={() => setPreviewOpen(true)}
                  title="Bấm để xem ảnh phóng to"
                >
                  <StoredImage
                    src={urlInfo.displayUrl}
                    alt="Minh chứng Timemark"
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                  />
                  <div className="absolute inset-0 bg-black/30 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center text-white">
                    <Eye className="size-4" />
                  </div>
                </div>

                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-teal-900">
                    <CheckCircle2 className="size-3.5 text-teal-600 flex-shrink-0" />
                    <span>Đã ghi nhận ảnh Timemark</span>
                  </div>
                  <div className="text-[11px] text-slate-500 truncate mt-0.5">
                    {value.startsWith('data:image/') ? 'Ảnh chụp trực tiếp' : 'Đã lưu trữ trên hệ thống'}
                  </div>
                  <button
                    type="button"
                    onClick={() => setPreviewOpen(true)}
                    className="text-[11px] text-[#007a73] font-semibold hover:underline mt-0.5 inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Eye className="size-3" /> Bấm để phóng to xem ảnh
                  </button>
                </div>
              </div>

              <div className="flex items-center gap-1.5 flex-shrink-0">
                <Button
                  type="button"
                  size="xs"
                  variant="outline"
                  onClick={() => fileInputRef.current?.click()}
                  className="text-xs"
                >
                  <RefreshCw className="size-3 mr-1" /> Đổi ảnh
                </Button>
                <Button
                  type="button"
                  size="xs"
                  variant="ghost"
                  onClick={handleClear}
                  className="text-xs text-rose-600 hover:text-rose-700 hover:bg-rose-50"
                >
                  <X className="size-3" />
                </Button>
              </div>
            </div>
          ) : (
            /* Chưa có ảnh - Khung chọn / chụp ảnh */
            <div
              onDrop={handleDrop}
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
              className={`border-2 border-dashed rounded-xl p-4 text-center transition-all ${
                dragActive
                  ? 'border-[#007a73] bg-teal-50/50 scale-[0.99]'
                  : 'border-slate-300 hover:border-slate-400 bg-slate-50/60'
              }`}
            >
              {isUploading ? (
                <div className="py-3 flex flex-col items-center justify-center gap-2">
                  <Loader2 className="size-6 text-[#007a73] animate-spin" />
                  <span className="text-xs font-semibold text-slate-700">
                    Đang nén và tải ảnh lên hệ thống...
                  </span>
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="flex items-center justify-center gap-2">
                    <div className="p-2.5 rounded-full bg-teal-100/70 text-[#007a73]">
                      <Camera className="size-5" />
                    </div>
                  </div>

                  <div>
                    <div className="font-semibold text-xs text-slate-800">
                      Chụp ảnh hoặc Chọn ảnh Timemark
                    </div>
                    <div className="text-[11px] text-slate-500 mt-0.5">
                      Tự động nén ảnh tối ưu dung lượng, lưu trữ trực tiếp
                    </div>
                  </div>

                  <div className="flex items-center justify-center gap-2 pt-1">
                    <Button
                      type="button"
                      size="sm"
                      variant="default"
                      className="bg-[#007a73] hover:bg-[#005f5a] text-white text-xs h-8 px-3"
                      onClick={() => cameraInputRef.current?.click()}
                    >
                      <Camera className="size-3.5 mr-1.5" /> Chụp ảnh
                    </Button>

                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      className="text-xs h-8 px-3"
                      onClick={() => fileInputRef.current?.click()}
                    >
                      <Upload className="size-3.5 mr-1.5 text-slate-600" /> Chọn từ máy
                    </Button>
                  </div>

                  <div className="pt-2 border-t border-slate-200/80 flex items-center justify-center gap-3 text-[11px]">
                    <button
                      type="button"
                      onClick={() => setIsFallbackLink(true)}
                      className="text-slate-500 hover:text-slate-800 hover:underline inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Link2 className="size-3" /> Hoặc dán link Google Drive
                    </button>
                    {driveFolderUrl && (
                      <>
                        <span className="text-slate-300">•</span>
                        <a
                          href={driveFolderUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="text-slate-500 hover:text-[#007a73] hover:underline inline-flex items-center gap-1"
                        >
                          <FolderOpen className="size-3" /> Mở Drive Job
                        </a>
                      </>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Dialog xem phóng to ảnh */}
      <Dialog open={previewOpen} onOpenChange={setPreviewOpen}>
        <DialogContent className="sm:max-w-3xl p-4">
          <DialogHeader>
            <DialogTitle className="text-sm font-bold flex items-center gap-2">
              <span>📷 Xem trước ảnh minh chứng Timemark</span>
            </DialogTitle>
          </DialogHeader>
          <div className="flex max-h-[75vh] items-center justify-center overflow-auto rounded-xl bg-slate-900/95 p-2">
            <StoredImage
              src={urlInfo.displayUrl}
              alt="Minh chứng Timemark"
              className="max-h-[70vh] w-auto max-w-full rounded-lg object-contain"
            />
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
};
