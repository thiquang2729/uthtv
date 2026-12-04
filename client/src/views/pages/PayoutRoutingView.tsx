import React, { useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { NumberInput } from "@/components/ui/number-input";
import { SelectField } from "@/components/ui/select-field";
import { Form } from "@/components/ui/form";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { DataTable } from "@/components/ui/data-table";
import { Spinner } from "@/components/ui/spinner";
import { toast } from "@/components/ui/toast";
import { Badge } from "@/components/ui/badge";
import { Plus, CheckCircle2, Clock, Trash2, Share2 } from "lucide-react";
import { MatrixResponse, PayoutRouting, User } from "../../models/entities";
import { payrollApi } from "../../controllers";
import "./PayoutRoutingView.css";

interface PayoutRoutingViewProps {
  data: MatrixResponse | null;
  loading?: boolean;
  users?: User[];
  currentUser: User | null;
  onRefresh: () => void;
}

export const PayoutRoutingView: React.FC<PayoutRoutingViewProps> = ({
  data,
  loading = false,
  users = [],
  currentUser,
  onRefresh,
}) => {
  const [isModalVisible, setIsModalVisible] = useState(false);
  const [isSubmittingRouting, setIsSubmittingRouting] = useState(false);
  const [form] = Form.useForm();

  const recipientOptions = useMemo(() => {
    const activeUsers = users
      .filter((u) => u.isActive !== false && u.name)
      .sort((a, b) => a.name.localeCompare(b.name, "vi"));

    if (activeUsers.length > 0) {
      return activeUsers.map((u) => ({
        value: u.name,
        label: u.bankName ? `${u.name} (${u.bankName})` : u.name,
      }));
    }

    const rowUsers = (data?.rows || [])
      .filter((r) => r.name)
      .sort((a, b) => a.name.localeCompare(b.name, "vi"));

    return rowUsers.map((r) => ({
      value: r.name,
      label: r.bankName ? `${r.name} (${r.bankName})` : r.name,
    }));
  }, [users, data?.rows]);

  const isAdmin =
    currentUser?.role === "ADMIN" || currentUser?.role === "SUPER_ADMIN";
  const isLocked = Boolean(
    data?.period?.status === "APPROVED" || data?.period?.isLocked,
  );
  const canEditRouting = isAdmin && !isLocked;

  const formatVND = (num: number = 0) => {
    return new Intl.NumberFormat("vi-VN", {
      style: "currency",
      currency: "VND",
    }).format(num);
  };

  const handleCreateRouting = async () => {
    if (!data?.period || !canEditRouting || isSubmittingRouting) return;
    try {
      const values = await form.validateFields();
      setIsSubmittingRouting(true);
      await payrollApi.createPayoutRouting(
        data.period.id,
        values.sourceName,
        values.totalAmount,
        values.delegateRecipient,
        values.note,
      );
      toast.success("Đã thêm lệnh chuyển tiền ủy quyền mới!");
      setIsModalVisible(false);
      form.resetFields();
      onRefresh();
    } catch (err: any) {
      if (err?.errorFields) return;
      toast.error(err?.message || "Thêm thất bại!");
    } finally {
      setIsSubmittingRouting(false);
    }
  };

  const handleToggleComplete = async (routing: PayoutRouting) => {
    if (!canEditRouting) {
      toast.warning("Kỳ lương này đã khóa, không thể thay đổi trạng thái ủy quyền!");
      return;
    }
    try {
      await payrollApi.updatePayoutRouting(routing.id, {
        isCompleted: !routing.isCompleted,
      });
      toast.success(
        routing.isCompleted
          ? "Đã chuyển về trạng thái Chưa hoàn tất"
          : "Đã xác nhận hoàn tất chuyển tiền!",
      );
      onRefresh();
    } catch (err: any) {
      toast.error(err?.message || "Cập nhật thất bại!");
    }
  };

  const handleDeleteRouting = async (id: string) => {
    if (!canEditRouting) {
      toast.warning("Kỳ lương này đã khóa, không thể xóa lệnh ủy quyền!");
      return;
    }
    try {
      await payrollApi.deletePayoutRouting(id);
      toast.success("Đã xóa lệnh ủy quyền!");
      onRefresh();
    } catch (err: any) {
      toast.error(err?.message || "Xóa thất bại!");
    }
  };

  if (!data) {
    return (
      <div className="flex flex-col items-center justify-center gap-3 rounded-xl border border-solid border-slate-200 bg-white py-16 px-4 text-center">
        {loading ? (
          <>
            <Spinner className="size-7 text-[#007a73]" />
            <span className="text-xs font-semibold text-slate-600">
              Đang tải dữ liệu luồng chi trả...
            </span>
          </>
        ) : (
          <>
            <span className="text-sm font-semibold text-slate-700">
              Chưa có dữ liệu kỳ lương để hiển thị luồng chi trả.
            </span>
            <Button variant="outline" size="sm" onClick={onRefresh}>
              Tải lại dữ liệu
            </Button>
          </>
        )}
      </div>
    );
  }

  const routings = data.payoutRoutings || [];
  const totalRoutedAmount = routings.reduce((sum, r) => sum + r.totalAmount, 0);

  const sourceBreakdown = (data.rows || [])
    .filter((r) => r.role !== "SUPER_ADMIN" && (r.totalSalary || 0) > 0)
    .reduce<Record<string, { total: number; count: number }>>((acc, row) => {
      const src = row.payoutSource || "Tâm chuyển";
      if (!acc[src]) acc[src] = { total: 0, count: 0 };
      acc[src].total += row.totalSalary || 0;
      acc[src].count += 1;
      return acc;
    }, {});

  const columns = [
    {
      title: "STT",
      key: "index",
      width: 60,
      align: "center" as const,
      render: (_: any, __: any, index: number) => index + 1,
    },
    {
      title: "Nguồn Chi Trả",
      dataIndex: "sourceName",
      key: "sourceName",
      width: 160,
      render: (src: string) => (
        <Badge variant="info" className="font-semibold">
          {src}
        </Badge>
      ),
    },
    {
      title: "Tổng Tiền Chuyển Ủy Quyền",
      dataIndex: "totalAmount",
      key: "totalAmount",
      width: 220,
      align: "right" as const,
      render: (amt: number) => (
        <span className="font-black text-sm text-[#002B49] bg-amber-50 px-2 py-0.5 rounded border border-amber-200">
          {formatVND(amt)}
        </span>
      ),
    },
    {
      title: "Đại Diện Nhận Gom / Thụ Hưởng",
      dataIndex: "delegateRecipient",
      key: "delegateRecipient",
      width: 220,
      render: (recip: string) => (
        <div className="font-semibold text-xs text-slate-800 flex items-center gap-1.5">
          <Share2 className="size-3.5 text-orange-500" />
          <span>{recip}</span>
        </div>
      ),
    },
    {
      title: "Ghi Chú Nghiệp Vụ & Chỉ Đạo",
      dataIndex: "note",
      key: "note",
      render: (note: string) => (
        <span className="text-xs text-slate-600 font-medium">
          {note || "-"}
        </span>
      ),
    },
    {
      title: "Trạng Thái",
      dataIndex: "isCompleted",
      key: "isCompleted",
      width: 150,
      align: "center" as const,
      render: (done: boolean) => (
        <div>
          {done ? (
            <Badge variant="success" className="font-semibold">
              <CheckCircle2 className="size-3" />
              Đã chuyển khoản
            </Badge>
          ) : (
            <Badge variant="warning" className="font-semibold">
              <Clock className="size-3" />
              Chờ giải ngân
            </Badge>
          )}
        </div>
      ),
    },
    {
      title: "Thao Tác",
      key: "actions",
      width: 160,
      align: "center" as const,
      render: (_: any, record: PayoutRouting) => (
        <div className="flex items-center justify-center gap-1.5">
          {canEditRouting && (
            <>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => handleToggleComplete(record)}
                className={`text-xs ${record.isCompleted ? "text-slate-500" : "text-emerald-600 font-semibold"}`}
              >
                {record.isCompleted ? "Hoàn lại" : "Xác nhận chuyển"}
              </Button>
              <ConfirmDialog
                title="Xóa lệnh này?"
                description="Thao tác này không thể hoàn tác."
                okText="Xóa"
                cancelText="Hủy"
                danger
                onConfirm={() => handleDeleteRouting(record.id)}
              >
                <Button
                  variant="ghost"
                  danger
                  size="icon-sm"
                  aria-label="Xóa lệnh"
                >
                  <Trash2 />
                </Button>
              </ConfirmDialog>
            </>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="payout-page-container flex flex-col gap-4">
      <div className="payout-top-banner">
        <div className="payout-banner-content">
          <div className="min-w-0">
            <h2 className="payout-banner-title">
              Luồng Chi Trả & Chuyển Tiền Ủy Quyền
            </h2>
            <p className="payout-banner-subtitle">
              Ghi nhận gom tiền thanh toán qua đại diện nhận chuyển khoản để
              giải ngân cho các thành viên.
            </p>
          </div>

          {canEditRouting && (
            <Button
              variant="default"
              onClick={() => {
                form.resetFields();
                setIsModalVisible(true);
              }}
              className="font-semibold w-full sm:w-auto"
            >
              <Plus data-icon="inline-start" />
              Thêm Lệnh Gom Chi Trả
            </Button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mt-4 pt-4 border-t border-slate-200">
          <div className="rounded-lg p-3.5 bg-slate-50 border border-slate-300">
            <div className="text-[11px] text-slate-600 font-bold uppercase tracking-wide">
              Tổng Tiền Gom Ủy Quyền
            </div>
            <div className="text-xl font-black text-slate-900 mt-0.5">
              {formatVND(totalRoutedAmount)}
            </div>
            <div className="text-[11px] text-slate-500 mt-1">
              {routings.length} luồng chuyển tiền
            </div>
          </div>

          <div className="rounded-lg p-3.5 bg-[#ecfdf5] border border-[#6ee7b7]">
            <div className="text-[11px] text-emerald-800 font-bold uppercase tracking-wide">
              Đã Giải Ngân Hoàn Tất
            </div>
            <div className="text-xl font-black text-emerald-900 mt-0.5">
              {formatVND(
                routings
                  .filter((r) => r.isCompleted)
                  .reduce((sum, r) => sum + r.totalAmount, 0),
              )}
            </div>
            <div className="text-[11px] text-emerald-700 mt-1">
              {routings.filter((r) => r.isCompleted).length} lệnh đã hoàn tất
            </div>
          </div>

          <div className="rounded-lg p-3.5 bg-[#fffbeb] border border-[#fcd34d]">
            <div className="text-[11px] text-amber-800 font-bold uppercase tracking-wide">
              Chờ Chuyển Khoản
            </div>
            <div className="text-xl font-black text-amber-900 mt-0.5">
              {formatVND(
                routings
                  .filter((r) => !r.isCompleted)
                  .reduce((sum, r) => sum + r.totalAmount, 0),
              )}
            </div>
            <div className="text-[11px] text-amber-700 mt-1">
              {routings.filter((r) => !r.isCompleted).length} lệnh đang chờ
            </div>
          </div>
        </div>

        {Object.keys(sourceBreakdown).length > 0 && (
          <div className="mt-4 pt-3 border-t border-slate-200">
            <div className="text-xs font-bold text-slate-700 mb-2">
              Đối soát tự động từ Bảng Lương Ma Trận theo từng Nguồn Chi:
            </div>
            <div className="flex flex-wrap items-center gap-2.5">
              {Object.entries(sourceBreakdown).map(([srcName, info]) => (
                <div
                  key={srcName}
                  className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-slate-50 border border-slate-300 text-xs"
                >
                  <span className="font-bold text-slate-800">{srcName}:</span>
                  <span className="font-black text-[#007a73]">
                    {formatVND(info.total)}
                  </span>
                  <span className="text-slate-500">({info.count} nhân sự)</span>
                  {canEditRouting && (
                    <Button
                      size="sm"
                      variant="link"
                      className="!p-0 !h-auto text-xs font-bold"
                      onClick={() => {
                        form.setFieldsValue({
                          sourceName: srcName,
                          totalAmount: info.total,
                          delegateRecipient: "",
                          note: `Gom chi trả kỳ lương T${data.month}/${data.year} (${info.count} nhân sự - nguồn ${srcName})`,
                        });
                        setIsModalVisible(true);
                      }}
                    >
                      + Tạo lệnh nhanh
                    </Button>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      <div className="payout-table-card">
        <DataTable
          dataSource={routings}
          columns={columns}
          rowKey="id"
          pagination={false}
          size="middle"
          scroll={{ x: 900 }}
        />
      </div>

      <Dialog open={isModalVisible} onOpenChange={setIsModalVisible}>
        <DialogContent className="sm:max-w-[500px]">
          <DialogHeader>
            <DialogTitle>Thêm Lệnh Gom Chuyển Tiền Ủy Quyền</DialogTitle>
          </DialogHeader>

          <Form form={form} layout="vertical">
            <Form.Item
              name="sourceName"
              label="Nguồn chi trả"
              rules={[{ required: true, message: "Chọn nguồn chi!" }]}
              initialValue="Tâm chuyển"
            >
              <SelectField
                options={[
                  { value: "Tâm chuyển", label: "Tâm chuyển" },
                  { value: "Ngọc chuyển", label: "Ngọc chuyển" },
                  { value: "Nc", label: "Nc" },
                  { value: "Chủ nhiệm duyệt", label: "Chủ nhiệm duyệt" },
                  { value: "Quỹ UTH-TV", label: "Quỹ UTH-TV" },
                ]}
              />
            </Form.Item>

            <Form.Item
              name="totalAmount"
              label="Tổng tiền chuyển (VNĐ)"
              rules={[{ required: true, message: "Nhập số tiền!" }]}
            >
              <NumberInput
                thousandSeparator
                min={0}
                step={100000}
                addonAfter="₫"
              />
            </Form.Item>

            <Form.Item
              name="delegateRecipient"
              label="Đại diện nhận gom chuyển khoản"
              rules={[
                {
                  required: true,
                  message: "Vui lòng chọn người đại diện nhận gom!",
                },
              ]}
            >
              <SelectField
                showSearch
                placeholder="Chọn nhân sự đại diện nhận gom..."
                options={recipientOptions}
              />
            </Form.Item>

            <Form.Item name="note" label="Ghi chú chi tiết mục đích ủy quyền">
              <Textarea
                rows={3}
                placeholder="VD: Tâm chuyển 15.920.000 VNĐ cho Thiện Nhân gom phát tiền mặt cho CTV..."
              />
            </Form.Item>
          </Form>

          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setIsModalVisible(false)}
              disabled={isSubmittingRouting}
            >
              Hủy
            </Button>
            <Button
              variant="default"
              onClick={handleCreateRouting}
              loading={isSubmittingRouting}
              disabled={isSubmittingRouting}
            >
              Tạo Lệnh
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};
