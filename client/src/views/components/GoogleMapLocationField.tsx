import React, { useState, useEffect, useRef, useMemo } from 'react';
import { ExternalLink, LocateFixed, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from '@/components/ui/input-group';
import { extractGpsCoordinates, getGoogleMapsUrl } from '@/utils/locationHelper';

interface GoogleMapLocationFieldProps {
  value?: string;
  onChange?: (value: string) => void;
  options?: Array<{ value: string; label: string }>;
  isFetchingGps?: boolean;
  onFetchGps?: () => void;
}

export const GoogleMapLocationField: React.FC<GoogleMapLocationFieldProps> = ({
  value = '',
  onChange,
  options = [],
  isFetchingGps = false,
  onFetchGps,
}) => {
  const [inputValue, setInputValue] = useState<string>(value);
  const [debouncedValue, setDebouncedValue] = useState<string>(value);
  const [isMapExpanded, setIsMapExpanded] = useState<boolean>(true);
  const [showSuggestions, setShowSuggestions] = useState<boolean>(false);
  const debounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const wrapperRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setInputValue(value || '');
    setDebouncedValue(value || '');
  }, [value]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target as Node)) {
        setShowSuggestions(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleInputChange = (val: string) => {
    setInputValue(val);
    onChange?.(val);
    setShowSuggestions(true);

    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
    }
    debounceTimerRef.current = setTimeout(() => {
      setDebouncedValue(val);
    }, 500);
  };

  const handleSelect = (val: string) => {
    setInputValue(val);
    setDebouncedValue(val);
    onChange?.(val);
    setShowSuggestions(false);
  };

  const filteredOptions = useMemo(() => {
    const term = inputValue.trim().toLowerCase();
    if (!term) return options;
    return options.filter(
      (opt) =>
        opt.value.toLowerCase().includes(term) ||
        opt.label.toLowerCase().includes(term)
    );
  }, [options, inputValue]);

  const mapQuery = useMemo(() => {
    const raw = (debouncedValue || '').trim();
    if (!raw) return 'Trường Đại học Giao thông Vận tải TP.HCM';

    const coords = extractGpsCoordinates(raw);
    if (coords) {
      return `${coords.lat},${coords.lng}`;
    }

    const lower = raw.toLowerCase();
    if (
      lower.includes('hội trường a') ||
      lower.includes('cơ sở chính') ||
      lower.includes('võ oanh') ||
      lower.includes('cơ sở 1')
    ) {
      return 'Trường Đại học Giao thông Vận tải TP.HCM, Số 2 Võ Oanh, Phường 25, Bình Thạnh, TP.HCM';
    }
    if (lower.includes('cơ sở 2') || lower.includes('tô ký')) {
      return 'Trường Đại học Giao thông Vận tải TP.HCM Cơ sở 2, 70 Tô Ký, Tân Chánh Hiệp, Quận 12, TP.HCM';
    }
    if (lower.includes('cơ sở 3') || lower.includes('thủ đức') || lower.includes('iec')) {
      return 'Trường Đại học Giao thông Vận tải TP.HCM Cơ sở 3, Phước Long B, Thành phố Thủ Đức, TP.HCM';
    }

    return (
      raw
        .replace(/Vị trí GPS \([^)]+\)/gi, '')
        .replace(/\s*\(GPS:[^)]+\)/gi, '')
        .trim() || raw
    );
  }, [debouncedValue]);

  const googleMapsUrl = `https://maps.google.com/maps?q=${encodeURIComponent(mapQuery)}&t=&z=16&ie=UTF8&iwloc=&output=embed`;
  const directMapsLink = getGoogleMapsUrl(debouncedValue);

  return (
    <div ref={wrapperRef} className="google-map-location-picker flex flex-col gap-2">
      <div className="relative">
        <InputGroup className="h-9">
          <InputGroupInput
            value={inputValue}
            onFocus={() => setShowSuggestions(true)}
            onChange={(e) => handleInputChange(e.target.value)}
            placeholder="Chọn vị trí có sẵn hoặc gõ địa điểm để ghim trên bản đồ..."
            className="text-xs"
          />
          <InputGroupAddon align="inline-end" className="gap-1">
            {inputValue && (
              <InputGroupButton
                size="icon-xs"
                onClick={() => handleSelect('')}
                aria-label="Xóa địa điểm"
              >
                <X className="size-3.5" />
              </InputGroupButton>
            )}
            {onFetchGps && (
              <InputGroupButton
                size="xs"
                loading={isFetchingGps}
                onMouseDown={(e) => e.preventDefault()}
                onClick={(e) => {
                  e.stopPropagation();
                  onFetchGps();
                }}
                title="Lấy tọa độ vị trí GPS hiện tại và ghim vào bản đồ"
                className="text-[#007a73] hover:bg-teal-50 hover:text-[#005f5a] font-semibold text-[11px]"
              >
                <LocateFixed className="size-3.5" />
                <span>Vị trí GPS</span>
              </InputGroupButton>
            )}
          </InputGroupAddon>
        </InputGroup>

        {showSuggestions && filteredOptions.length > 0 && (
          <div className="absolute left-0 right-0 top-full z-50 mt-1 max-h-48 overflow-y-auto rounded-lg border border-border bg-popover p-1 shadow-md">
            {filteredOptions.map((opt) => (
              <button
                key={opt.value}
                type="button"
                onMouseDown={(e) => {
                  e.preventDefault();
                  handleSelect(opt.value);
                }}
                className="flex w-full items-center rounded-md px-2.5 py-1.5 text-left text-xs text-popover-foreground hover:bg-accent hover:text-accent-foreground transition-colors cursor-pointer"
              >
                <span className="truncate">{opt.label}</span>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Khung bản đồ Google Maps tương tác trực tiếp */}
      <div className="rounded-xl border border-border overflow-hidden bg-muted/20 shadow-xs">
        <div className="px-3 py-2 bg-muted/50 border-b border-border flex items-center justify-between text-xs gap-2">
          <div className="font-medium text-muted-foreground flex items-center gap-1.5 min-w-0">
            <span className="truncate">
              Đang đánh dấu:{' '}
              <strong className="text-foreground font-semibold">
                {inputValue.trim() || 'Khuôn viên chính UTH (Mặc định)'}
              </strong>
            </span>
          </div>

          <div className="flex items-center gap-1.5 flex-shrink-0">
            <Button
              size="xs"
              variant="outline"
              href={directMapsLink}
              target="_blank"
              className="text-[11px] font-semibold text-[#007a73]"
            >
              <ExternalLink className="size-3" />
              <span>Mở Google Maps</span>
            </Button>
            <Button
              size="xs"
              variant="outline"
              onClick={() => setIsMapExpanded(!isMapExpanded)}
              className="text-[11px]"
            >
              {isMapExpanded ? 'Thu gọn' : 'Hiện bản đồ'}
            </Button>
          </div>
        </div>

        {isMapExpanded && (
          <div className="relative w-full h-[190px] bg-muted/30">
            <iframe
              key={mapQuery}
              title="Google Maps Location Pin"
              width="100%"
              height="100%"
              style={{ border: 0 }}
              loading="lazy"
              allowFullScreen
              referrerPolicy="no-referrer-when-downgrade"
              src={googleMapsUrl}
            />
          </div>
        )}
      </div>
    </div>
  );
};
