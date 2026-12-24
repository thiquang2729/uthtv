import React from 'react';
import { ExternalLink } from 'lucide-react';

import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
} from '@/components/ui/input-group';
import { buildZaloPhoneUrl } from '../../utils/zaloLink';

export interface ZaloPhoneFieldProps {
  id?: string;
  value?: string;
  onChange?: (nextValue: string) => void;
  disabled?: boolean;
  placeholder?: string;
  compact?: boolean;
  'aria-invalid'?: boolean;
}

export const ZaloPhoneField: React.FC<ZaloPhoneFieldProps> = ({
  id,
  value = '',
  onChange,
  disabled = false,
  placeholder = '0901234567',
  compact = false,
  'aria-invalid': ariaInvalid,
}) => {
  const previewUrl = buildZaloPhoneUrl(value);

  return (
    <div className="space-y-1">
      <InputGroup
        className={`${compact ? 'h-8' : 'h-9'} bg-white border border-solid ${
          ariaInvalid ? 'border-red-400' : 'border-slate-300'
        }`}
      >
        <InputGroupAddon align="inline-start" className="pr-1">
          <span className="text-xs font-bold text-[#0068ff] select-none">zalo.me/</span>
        </InputGroupAddon>
        <InputGroupInput
          id={id}
          type="tel"
          inputMode="tel"
          value={value}
          disabled={disabled}
          aria-invalid={ariaInvalid}
          onChange={(e) => onChange?.(e.target.value)}
          placeholder={placeholder}
          className="text-xs pl-0"
        />
        {previewUrl && (
          <InputGroupAddon align="inline-end">
            <a
              href={previewUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="no-underline hover:no-underline inline-flex items-center gap-1 text-[11px] font-bold text-[#0068ff] hover:text-[#0052cc] px-1"
              title={`Mở thử ${previewUrl}`}
            >
              <ExternalLink className="size-3.5" />
            </a>
          </InputGroupAddon>
        )}
      </InputGroup>

      {previewUrl && (
        <div className="text-[11px] text-slate-500 flex items-center gap-1 truncate">
          <span>Link Zalo:</span>
          <a
            href={previewUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="font-semibold text-[#0068ff] hover:underline truncate"
          >
            {previewUrl}
          </a>
        </div>
      )}
    </div>
  );
};
