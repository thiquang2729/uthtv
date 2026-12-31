import { useEffect, useState, type ComponentProps } from 'react';
import { isR2Image, readR2Image } from '@/utils/r2Images';
import { getStoredSessionToken } from '@/core/supabaseClient';

// Share a single download when a member's avatar appears in multiple rows.
const active = new Map<string, { refs: number; result: Promise<string> }>();

export function useStoredImage(src?: string) {
  const [state, setState] = useState<{ key: string; src?: string; error?: string }>();
  const key = isR2Image(src) ? getStoredSessionToken() + ':' + src : '';
  useEffect(() => {
    if (!key || !src) return;
    let entry = active.get(key);
    if (!entry) {
      entry = { refs: 0, result: readR2Image(src).then(blob => URL.createObjectURL(blob)) };
      active.set(key, entry);
    }
    entry.refs++;
    let live = true;
    entry.result.then(
      value => { if (live) setState({ key, src: value }); },
      error => { if (live) setState({ key, error: error.message || 'Không thể mở ảnh.' }); },
    );
    return () => {
      live = false;
      if (--entry.refs === 0) {
        active.delete(key);
        entry.result.then(value => URL.revokeObjectURL(value), () => {});
      }
    };
  }, [key, src]);
  if (!key) return { src, error: undefined };
  return state?.key === key ? state : { src: undefined, error: undefined };
}

export function StoredImage({ src, ...props }: ComponentProps<'img'>) {
  const image = useStoredImage(src);
  if (image.error) return <span role="alert" className="text-xs">{image.error}</span>;
  return <img {...props} src={image.src} />;
}

export function ImageTab({ url }: { url: string }) {
  return <main className="min-h-screen grid place-items-center bg-slate-900 text-white">
    <StoredImage src={url} alt="Ảnh UTH-TV" className="max-h-screen max-w-full object-contain" />
  </main>;
}
