import React, { useState, useEffect, useRef, useMemo } from 'react';
import { AutoComplete, Input, Tooltip } from 'antd';
import { Button } from '@/components/ui/button';
import { AimOutlined, GlobalOutlined, EnvironmentOutlined } from '@ant-design/icons';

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
  const debounceTimerRef = useRef<any>(null);

  useEffect(() => {
    setInputValue(value || '');
    setDebouncedValue(value || '');
  }, [value]);

  const handleInputChange = (val: string) => {
    setInputValue(val);
    onChange?.(val);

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
  };

  // Chuẩn hóa chuỗi truy vấn để Google Maps định vị chính xác nhất
  const mapQuery = useMemo(() => {
    const raw = (debouncedValue || '').trim();
    if (!raw) return 'Trường Đại học Giao thông Vận tải TP.HCM';

    // Nếu có tọa độ GPS dạng: ... (GPS: 10.801823, 106.711923)
    const gpsMatch = raw.match(/GPS:\s*(-?\d+\.\d+),\s*(-?\d+\.\d+)/i);
    if (gpsMatch) {
      return `${gpsMatch[1]},${gpsMatch[2]}`;
    }

    // Các điểm cố định của Trường Đại học Giao thông Vận tải TP.HCM (UTH)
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

    // Nếu người dùng nhập tên địa điểm thông thường (VD: Landmark 81, Dinh Độc Lập, v.v.)
    return raw;
  }, [debouncedValue]);

  const googleMapsUrl = `https://maps.google.com/maps?q=${encodeURIComponent(mapQuery)}&t=&z=16&ie=UTF8&iwloc=&output=embed`;
  const directMapsLink = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(mapQuery)}`;

  return (
    <div className="google-map-location-picker space-y-2">
      <AutoComplete
        value={inputValue}
        options={options}
        onChange={handleInputChange}
        onSelect={handleSelect}
        filterOption={(input, option) =>
          String(option?.value || '')
            .toLowerCase()
            .includes(input.toLowerCase())
        }
        className="w-full"
      >
        <Input
          placeholder="Chọn vị trí có sẵn hoặc gõ địa điểm để ghim trên bản đồ..."
          allowClear
          suffix={
            onFetchGps ? (
              <Tooltip title="Lấy tọa độ vị trí GPS hiện tại và ghim vào bản đồ">
                <Button
                  variant="ghost"
                  size="sm"
                  loading={isFetchingGps}
                  icon={<AimOutlined className="text-[#007a73]" />}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={(e) => {
                    e.stopPropagation();
                    onFetchGps();
                  }}
                  className="!px-1.5 !h-6 text-[11px] font-semibold text-[#007a73] hover:!bg-teal-50"
                >
                  Vị trí GPS
                </Button>
              </Tooltip>
            ) : undefined
          }
        />
      </AutoComplete>

      {/* Khung bản đồ Google Maps tương tác trực tiếp */}
      <div className="rounded-xl border border-slate-200 overflow-hidden bg-slate-50 shadow-xs transition-all">
        <div className="px-3 py-2 bg-slate-100/90 border-b border-slate-200 flex items-center justify-between text-xs gap-2">
          <div className="font-semibold text-slate-700 flex items-center gap-1.5 min-w-0">
            <span className="text-red-500 font-bold text-sm flex-shrink-0 animate-bounce">📍</span>
            <span className="truncate">
              Đang đánh dấu:{' '}
              <strong className="text-slate-900 font-bold">
                {inputValue.trim() || 'Khuôn viên chính UTH (Mặc định)'}
              </strong>
            </span>
          </div>

          <div className="flex items-center gap-2 flex-shrink-0">
            <a
              href={directMapsLink}
              target="_blank"
              rel="noopener noreferrer"
              className="text-[11px] font-bold text-[#007a73] hover:underline inline-flex items-center gap-1 bg-white px-2 py-0.5 rounded border border-teal-200 shadow-2xs"
            >
              <GlobalOutlined /> Mở Google Maps
            </a>
            <button
              type="button"
              onClick={() => setIsMapExpanded(!isMapExpanded)}
              className="text-[11px] font-medium text-slate-500 hover:text-slate-800 px-1.5 py-0.5 rounded hover:bg-slate-200"
            >
              {isMapExpanded ? 'Thu gọn' : 'Hiện bản đồ'}
            </button>
          </div>
        </div>

        {isMapExpanded && (
          <div className="relative w-full h-[190px] bg-slate-100">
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
