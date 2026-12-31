import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ButtonGroup } from '@/components/ui/button-group';
import { MonthPicker } from '@/components/ui/date-picker';

interface PeriodNavigatorProps {
  month: number;
  year: number;
  onChange: (month: number, year: number) => void;
  onStep: (direction: -1 | 1) => void;
}

export function PeriodNavigator({ month, year, onChange, onStep }: PeriodNavigatorProps) {
  return (
    <ButtonGroup aria-label="Chọn tháng" className="shrink-0">
      <Button variant="outline" size="icon-lg" aria-label="Tháng trước" onClick={() => onStep(-1)}>
        <ChevronLeft />
      </Button>
      <MonthPicker
        month={month}
        year={year}
        onChange={onChange}
        size="sm"
        showIcon={false}
        className="h-9 w-[152px] rounded-none border-border bg-card px-2.5 text-[13px] font-semibold text-foreground shadow-none hover:bg-muted"
      />
      <Button variant="outline" size="icon-lg" aria-label="Tháng sau" onClick={() => onStep(1)}>
        <ChevronRight />
      </Button>
    </ButtonGroup>
  );
}
