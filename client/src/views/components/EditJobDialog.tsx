import { useId, useState } from 'react';
import { PenLine } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogTrigger,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { SelectField } from '@/components/ui/select-field';
import type { Job, Campaign } from '@/models/entities';
import { jobEditValues, type JobEditValues } from '@/utils/jobEdit';

interface Props {
  job: Job;
  campaigns: Campaign[];
  locations: { value: string }[];
  onSave: (values: JobEditValues) => Promise<void>;
}

export function EditJobDialog({ job, campaigns, locations, onSave }: Props) {
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [draft, setDraft] = useState(() => jobEditValues(job));
  const listId = useId();
  const field = (key: keyof JobEditValues) => ({
    value: draft[key],
    onChange: (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
      const value = event.target.value;
      setDraft(prev => {
        const next = { ...prev, [key]: value };
        if (key === 'date' && (prev.date === prev.endDate || prev.endDate < value)) {
          next.endDate = value;
        }
        return next;
      });
    },
  });

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (saving) return;
    setSaving(true);
    setError('');
    try {
      await onSave(draft);
      setOpen(false);
    } catch (err: any) {
      setError(err?.code === '23505' ? 'Đã có Job cùng tên vào ngày này.' :
        err?.message || 'Không thể lưu Job. Vui lòng thử lại.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={next => {
      if (saving) return;
      if (next) {
        setDraft(jobEditValues(job));
        setError('');
      }
      setOpen(next);
    }}>
      <DialogTrigger render={<Button variant="outline" size="lg" className="px-3 text-[13px]" />}>
        <PenLine /> Sửa Job
      </DialogTrigger>
      <DialogContent className="max-h-[92dvh] gap-0 overflow-hidden p-0 sm:max-w-[620px]">
        <form onSubmit={submit} className="flex max-h-[calc(92dvh-2px)] min-h-0 flex-col">
          <DialogHeader className="shrink-0 border-b px-5 py-4">
            <DialogTitle className="text-lg font-bold">Sửa Job</DialogTitle>
          </DialogHeader>
          <div className="min-h-0 overflow-y-auto">
            <fieldset
              disabled={saving}
              className="m-0 grid min-w-0 grid-cols-2 gap-x-4 gap-y-3 border-0 px-5 py-4 text-[13px] font-medium [&_label]:flex [&_label]:min-w-0 [&_label]:flex-col [&_label]:gap-1.5 [&_input]:min-w-0 [&_input]:text-[13px]"
            >
              <label className="col-span-2">
                Tên Job
                <Input required {...field('title')} />
              </label>
              <label>
                Ngày bắt đầu
                <Input type="date" required {...field('date')} />
              </label>
              <label>
                Ngày kết thúc
                <Input type="date" required min={draft.date} {...field('endDate')} />
              </label>
              <label>
                Giờ bắt đầu
                <Input type="time" {...field('startTime')} />
              </label>
              <label>
                Giờ kết thúc
                <Input type="time" {...field('endTime')} />
              </label>
              <label className="col-span-2">
                Địa điểm
                <Input list={listId} required={Boolean(job.location)} {...field('location')} />
                <datalist id={listId}>
                  {locations.map(({ value }) => <option key={value} value={value} />)}
                </datalist>
              </label>
              <label className="col-span-2 sm:col-span-1">
                Số người tối đa
                <Input type="number" min={1} placeholder="Không giới hạn" {...field('maxParticipants')} />
              </label>
              <div className="col-span-2 flex min-w-0 flex-col gap-1.5 sm:col-span-1">
                <label htmlFor={listId + '-campaign'}>Chiến dịch</label>
                <SelectField
                  id={listId + '-campaign'}
                  value={draft.campaignId}
                  onChange={value => setDraft(prev => ({ ...prev, campaignId: value || '' }))}
                  placeholder="Không có chiến dịch"
                  allowClear
                  className="w-full data-[size=default]:h-9"
                  options={campaigns.map(({ id, name }) => ({ value: id, label: name }))}
                />
              </div>
              <label className="col-span-2">
                Thư mục Google Drive
                <Input type="url" placeholder="https://drive.google.com/..." {...field('driveFolderUrl')} />
              </label>
              <label className="col-span-2">
                Mô tả yêu cầu sản xuất
                <Textarea rows={2} className="min-h-16 text-[13px]" {...field('description')} />
              </label>
            </fieldset>
          </div>
          {error && <p role="alert" className="m-0 px-5 pb-3 text-sm text-destructive">{error}</p>}
          <DialogFooter className="shrink-0 flex-row justify-end border-t px-5 py-3">
            <Button size="lg" variant="outline" disabled={saving} onClick={() => setOpen(false)}>Hủy</Button>
            <Button size="lg" type="submit" loading={saving}>Lưu thay đổi</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
