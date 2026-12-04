import React, { useEffect, useRef, useState } from "react";
import dayjs from "dayjs";
import {
  Bug,
  CheckCircle2,
  Clock,
  ImagePlus,
  Lightbulb,
  MessageSquarePlus,
  Send,
  Sparkles,
  Trash2,
  History,
} from "lucide-react";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field";
import { SelectField } from "@/components/ui/select-field";
import { ImagePreview } from "@/components/ui/image-preview";
import { Spinner } from "@/components/ui/spinner";
import { toast } from "@/components/ui/toast";

import type {
  FeedbackCategory,
  User,
  UserFeedback,
} from "../../models/entities";
import {
  feedbackApi,
  FEEDBACK_CATEGORY_META,
  FEEDBACK_STATUS_META,
  FEEDBACK_MAX_IMAGES,
} from "../../controllers";

interface PendingImage {
  id: string;
  file: File;
  previewUrl: string;
}

interface FeedbackDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  currentUser: User | null;
}

const CATEGORY_ICONS: Record<FeedbackCategory, React.ReactNode> = {
  BUG: <Bug className="size-3.5" />,
  SUGGESTION: <Lightbulb className="size-3.5" />,
  FEATURE: <Sparkles className="size-3.5" />,
};

export const FeedbackDialog: React.FC<FeedbackDialogProps> = ({
  open,
  onOpenChange,
  currentUser,
}) => {
  const [activeTab, setActiveTab] = useState<string>("submit");
  const [category, setCategory] = useState<FeedbackCategory>("BUG");
  const [title, setTitle] = useState<string>("");
  const [content, setContent] = useState<string>("");
  const [pendingImages, setPendingImages] = useState<PendingImage[]>([]);
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState<boolean>(false);

  const [myFeedbacks, setMyFeedbacks] = useState<UserFeedback[]>([]);
  const [loadingHistory, setLoadingHistory] = useState<boolean>(false);
  const [historyLoaded, setHistoryLoaded] = useState<boolean>(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const pendingImagesRef = useRef<PendingImage[]>([]);

  useEffect(() => {
    pendingImagesRef.current = pendingImages;
  }, [pendingImages]);

  const clearPendingImages = () => {
    pendingImagesRef.current.forEach((img) =>
      URL.revokeObjectURL(img.previewUrl),
    );
    setPendingImages([]);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const resetForm = () => {
    setCategory("BUG");
    setTitle("");
    setContent("");
    setFormError(null);
    clearPendingImages();
  };

  useEffect(() => {
    return () => {
      pendingImagesRef.current.forEach((img) =>
        URL.revokeObjectURL(img.previewUrl),
      );
    };
  }, []);

  useEffect(() => {
    if (!open) {
      resetForm();
      setActiveTab("submit");
      setHistoryLoaded(false);
    }
  }, [open]);

  const loadMyFeedbacks = async () => {
    if (!currentUser?.id) return;
    try {
      setLoadingHistory(true);
      const list = await feedbackApi.getMyFeedbacks(currentUser.id);
      setMyFeedbacks(list);
      setHistoryLoaded(true);
    } catch (err: any) {
      toast.error(err?.message || "Không thể tải lịch sử feedback của bạn!");
    } finally {
      setLoadingHistory(false);
    }
  };

  useEffect(() => {
    if (open && activeTab === "history" && !historyLoaded) {
      void loadMyFeedbacks();
    }
  }, [open, activeTab, historyLoaded, currentUser?.id]);

  const handleSelectFiles = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = Array.from(e.target.files || []);
    if (selected.length === 0) return;

    setFormError(null);
    const remainingSlots = FEEDBACK_MAX_IMAGES - pendingImages.length;

    if (remainingSlots <= 0) {
      toast.warning(
        `Bạn chỉ có thể đính kèm tối đa ${FEEDBACK_MAX_IMAGES} hình ảnh.`,
      );
      if (fileInputRef.current) fileInputRef.current.value = "";
      return;
    }

    const toAdd = selected.slice(0, remainingSlots);
    if (selected.length > remainingSlots) {
      toast.warning(
        `Chỉ chọn được thêm ${remainingSlots} ảnh (tối đa ${FEEDBACK_MAX_IMAGES} ảnh mỗi lần gửi).`,
      );
    }

    const validPending: PendingImage[] = [];
    for (const file of toAdd) {
      const errMsg = feedbackApi.validateImageFile(file);
      if (errMsg) {
        toast.error(errMsg);
        continue;
      }
      validPending.push({
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
        file,
        previewUrl: URL.createObjectURL(file),
      });
    }

    if (validPending.length > 0) {
      setPendingImages((prev) => [...prev, ...validPending]);
    }

    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const handleRemovePendingImage = (id: string) => {
    setPendingImages((prev) => {
      const target = prev.find((item) => item.id === id);
      if (target) URL.revokeObjectURL(target.previewUrl);
      return prev.filter((item) => item.id !== id);
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser?.id) return;

    setFormError(null);
    if (!title.trim()) {
      setFormError("Vui lòng nhập tiêu đề ngắn gọn cho feedback.");
      return;
    }
    if (!content.trim()) {
      setFormError("Vui lòng nhập nội dung chi tiết.");
      return;
    }

    try {
      setSubmitting(true);
      const created = await feedbackApi.submitFeedback({
        userId: currentUser.id,
        category,
        title: title.trim(),
        content: content.trim(),
        files: pendingImages.map((item) => item.file),
      });

      toast.success("Gửi feedback thành công! Cảm ơn đóng góp của bạn.");
      if (historyLoaded) {
        setMyFeedbacks((prev) => [created, ...prev]);
      } else {
        void loadMyFeedbacks();
      }
      resetForm();
      setActiveTab("history");
    } catch (err: any) {
      const msg = err?.message || "Không thể gửi feedback. Vui lòng thử lại!";
      setFormError(msg);
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  const categoryOptions = (
    Object.keys(FEEDBACK_CATEGORY_META) as FeedbackCategory[]
  ).map((key) => ({
    value: key,
    label: (
      <span className="inline-flex items-center gap-1.5">
        {CATEGORY_ICONS[key]}
        <span>{FEEDBACK_CATEGORY_META[key].label}</span>
      </span>
    ),
  }));

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen && submitting) return;
        onOpenChange(nextOpen);
      }}
    >
      <DialogContent className="sm:max-w-[620px] max-h-[90vh] overflow-y-auto rounded-xl border border-[#cbd5e1] bg-white p-5 sm:p-6 text-[#0f172a]">
        <DialogHeader>
          <DialogTitle className="font-editorial-title text-base sm:text-lg text-[#0f172a] flex items-center gap-2">
            <MessageSquarePlus className="size-5 text-[#007a73]" />
            <span>Gửi Feedback & Góp Ý Hệ Thống</span>
          </DialogTitle>
          <DialogDescription className="text-xs text-[#64748b] pt-0.5">
            Gửi báo lỗi, góp ý cải thiện hoặc đề xuất tính năng mới trực tiếp
            cho quản trị hệ thống.
          </DialogDescription>
        </DialogHeader>

        <Tabs
          value={activeTab}
          onValueChange={(v) => setActiveTab(String(v))}
          className="w-full"
        >
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="submit" className="text-xs font-semibold">
              <MessageSquarePlus className="size-3.5" />
              <span>Gửi Feedback mới</span>
            </TabsTrigger>
            <TabsTrigger value="history" className="text-xs font-semibold">
              <History className="size-3.5" />
              <span>Lịch sử của tôi</span>
            </TabsTrigger>
          </TabsList>

          <TabsContent value="submit" className="pt-3">
            <form onSubmit={handleSubmit} className="flex flex-col gap-4">
              <FieldGroup>
                <Field>
                  <FieldLabel
                    htmlFor="feedback-category"
                    className="text-xs font-bold text-[#334155]"
                  >
                    Loại feedback
                  </FieldLabel>
                  <SelectField
                    id="feedback-category"
                    value={category}
                    onChange={(val) => {
                      if (val) setCategory(val as FeedbackCategory);
                    }}
                    options={categoryOptions}
                    disabled={submitting}
                    className="h-9 border-[#cbd5e1]"
                  />
                  <FieldDescription className="text-[11px] text-[#64748b]">
                    {FEEDBACK_CATEGORY_META[category].description}
                  </FieldDescription>
                </Field>

                <Field>
                  <FieldLabel
                    htmlFor="feedback-title"
                    className="text-xs font-bold text-[#334155]"
                  >
                    Tiêu đề <span className="text-red-500">*</span>
                  </FieldLabel>
                  <Input
                    id="feedback-title"
                    value={title}
                    maxLength={200}
                    disabled={submitting}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="Ví dụ: Lỗi không bấm được nút lọc trên điện thoại..."
                    className="h-9 text-xs border-[#cbd5e1]"
                  />
                </Field>

                <Field>
                  <FieldLabel
                    htmlFor="feedback-content"
                    className="text-xs font-bold text-[#334155]"
                  >
                    Nội dung chi tiết <span className="text-red-500">*</span>
                  </FieldLabel>
                  <Textarea
                    id="feedback-content"
                    value={content}
                    maxLength={3000}
                    disabled={submitting}
                    onChange={(e) => setContent(e.target.value)}
                    placeholder="Mô tả chi tiết lỗi bạn gặp phải, ý kiến góp ý hoặc tính năng bạn mong muốn..."
                    rows={4}
                    className="text-xs border-[#cbd5e1] resize-y min-h-[100px]"
                  />
                  <div className="flex justify-end text-[11px] text-[#64748b]">
                    {content.length}/3000 ký tự
                  </div>
                </Field>

                <Field>
                  <div className="flex items-center justify-between gap-2">
                    <FieldLabel className="text-xs font-bold text-[#334155]">
                      Hình ảnh đính kèm ({pendingImages.length}/
                      {FEEDBACK_MAX_IMAGES})
                    </FieldLabel>
                    <Button
                      type="button"
                      variant="outline"
                      size="xs"
                      disabled={
                        submitting ||
                        pendingImages.length >= FEEDBACK_MAX_IMAGES
                      }
                      onClick={() => fileInputRef.current?.click()}
                      className="h-7 px-2.5 text-[11px] font-semibold border-[#cbd5e1]"
                    >
                      <ImagePlus className="size-3.5 text-[#007a73]" />
                      <span>Chọn ảnh</span>
                    </Button>
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/jpeg,image/png,image/webp,image/gif"
                      multiple
                      className="hidden"
                      onChange={handleSelectFiles}
                    />
                  </div>

                  {pendingImages.length > 0 && (
                    <div className="grid grid-cols-3 gap-2.5 pt-1.5">
                      {pendingImages.map((img) => (
                        <div
                          key={img.id}
                          className="group relative aspect-video rounded-lg border border-[#cbd5e1] bg-[#f8fafc] overflow-hidden"
                        >
                          <img
                            src={img.previewUrl}
                            alt={img.file.name}
                            className="h-full w-full object-cover"
                          />
                          <button
                            type="button"
                            disabled={submitting}
                            onClick={() => handleRemovePendingImage(img.id)}
                            title="Gỡ ảnh này"
                            className="absolute top-1.5 right-1.5 inline-flex size-6 items-center justify-center rounded-full bg-black/70 text-white hover:bg-red-600 transition-colors cursor-pointer"
                          >
                            <Trash2 className="size-3" />
                          </button>
                          <div className="absolute bottom-0 inset-x-0 bg-black/55 px-1.5 py-0.5 text-[10px] text-white truncate">
                            {img.file.name}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </Field>

                {formError && (
                  <FieldError className="rounded-lg border border-[#fecaca] bg-[#fef2f2] px-3 py-2 text-xs font-semibold text-[#b91c1c]">
                    {formError}
                  </FieldError>
                )}
              </FieldGroup>

              <DialogFooter className="gap-2 pt-2 border-t border-[#e2e8f0]">
                <Button
                  type="button"
                  variant="outline"
                  disabled={submitting}
                  onClick={() => onOpenChange(false)}
                  className="rounded-lg border-[#cbd5e1] bg-white px-4 py-2 text-xs font-semibold text-[#334155] hover:bg-[#f1f5f9]"
                >
                  Đóng
                </Button>
                <Button
                  type="submit"
                  disabled={submitting}
                  className="rounded-lg bg-[#007a73] px-4 py-2 text-xs font-bold text-white hover:bg-[#005f5a]"
                >
                  {submitting ? (
                    <>
                      <Spinner className="size-3.5" />
                      <span>Đang tải ảnh & gửi...</span>
                    </>
                  ) : (
                    <>
                      <Send className="size-3.5" />
                      <span>Gửi Feedback</span>
                    </>
                  )}
                </Button>
              </DialogFooter>
            </form>
          </TabsContent>

          <TabsContent value="history" className="pt-3">
            {loadingHistory ? (
              <div className="flex flex-col items-center justify-center gap-2 py-12 text-xs text-[#64748b]">
                <Spinner className="size-6 text-[#007a73]" />
                <span>Đang tải lịch sử feedback của bạn...</span>
              </div>
            ) : myFeedbacks.length === 0 ? (
              <div className="rounded-xl border border-dashed border-[#cbd5e1] bg-[#f8fafc] py-10 px-4 text-center">
                <MessageSquarePlus className="size-8 text-[#94a3b8] mx-auto mb-2" />
                <p className="text-xs font-semibold text-[#334155] m-0">
                  Bạn chưa gửi feedback nào
                </p>
                <p className="text-[11px] text-[#64748b] mt-1 mb-3">
                  Mọi báo lỗi, góp ý hoặc đề xuất tính năng của bạn sẽ hiển thị
                  tại đây.
                </p>
                <Button
                  type="button"
                  size="sm"
                  onClick={() => setActiveTab("submit")}
                  className="bg-[#007a73] hover:bg-[#005f5a] text-white text-xs font-semibold"
                >
                  Gửi Feedback đầu tiên
                </Button>
              </div>
            ) : (
              <div className="space-y-3 max-h-[55vh] overflow-y-auto pr-1">
                {myFeedbacks.map((item) => {
                  const catMeta = FEEDBACK_CATEGORY_META[item.category];
                  const statusMeta = FEEDBACK_STATUS_META[item.status];

                  return (
                    <div
                      key={item.id}
                      className="rounded-xl border border-[#e2e8f0] bg-[#f8fafc]/60 p-3.5 space-y-2"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <Badge
                            variant={catMeta.badgeVariant}
                            className="text-[11px] font-semibold"
                          >
                            {CATEGORY_ICONS[item.category]}
                            <span>{catMeta.label}</span>
                          </Badge>
                          <Badge
                            variant={statusMeta.badgeVariant}
                            className="text-[11px] font-semibold"
                          >
                            {item.status === "RESOLVED" ? (
                              <CheckCircle2 className="size-3" />
                            ) : (
                              <Clock className="size-3" />
                            )}
                            <span>{statusMeta.label}</span>
                          </Badge>
                        </div>
                        <span className="text-[11px] text-[#64748b]">
                          {dayjs(item.createdAt).format("HH:mm · DD/MM/YYYY")}
                        </span>
                      </div>

                      <div>
                        <h4 className="text-xs sm:text-sm font-bold text-[#0f172a] m-0">
                          {item.title}
                        </h4>
                        <p className="text-xs text-[#475569] whitespace-pre-wrap leading-relaxed mt-1 mb-0">
                          {item.content}
                        </p>
                      </div>

                      {item.imageUrls.length > 0 && (
                        <div className="flex flex-wrap gap-2 pt-1">
                          {item.imageUrls.map((url, idx) => (
                            <ImagePreview
                              key={`${item.id}-img-${idx}`}
                              src={url}
                              alt={`${item.title} - Ảnh ${idx + 1}`}
                              previewTitle={`${item.title} (Ảnh ${idx + 1})`}
                              className="h-16 w-24 rounded-lg border border-[#cbd5e1] object-cover bg-white"
                            />
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
};
