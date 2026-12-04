/**
 * Security Guard: Rào F12, các phím tắt DevTools, chuột phải inspect và vô hiệu hóa Console
 */

const noop = () => {};

export function initSecurityGuard(): void {
  // Không kích hoạt trong môi trường dev cục bộ hoặc khi admin bật bypass
  if (import.meta.env.DEV) {
    return;
  }
  try {
    if (typeof window !== 'undefined' && window.localStorage?.getItem('ALLOW_DEVTOOLS') === '1') {
      return;
    }
  } catch {
    // ignore
  }

  // 1. RÀO TOÀN BỘ CÁC HÀM CONSOLE
  if (typeof window !== 'undefined' && window.console) {
    const consoleMethods: string[] = [
      'log',
      'debug',
      'info',
      'warn',
      'error',
      'dir',
      'dirxml',
      'table',
      'trace',
      'group',
      'groupCollapsed',
      'groupEnd',
      'time',
      'timeLog',
      'timeEnd',
      'profile',
      'profileEnd',
      'count',
      'countReset',
    ];

    consoleMethods.forEach((method) => {
      try {
        (window.console as any)[method] = noop;
      } catch {
        // ignore
      }
    });

    // Xóa console ngay lập tức
    try {
      window.console.clear();
    } catch {
      // ignore
    }

    // Xóa console định kỳ
    setInterval(() => {
      try {
        window.console.clear();
      } catch {
        // ignore
      }
    }, 1500);
  }

  if (typeof window === 'undefined') return;

  // 2. RÀO PHÍM F12 VÀ CÁC TỔ HỢP PHÍM MỞ DEVTOOLS / VIEW SOURCE
  const handleKeyDown = (e: KeyboardEvent) => {
    // Phím F12 (123)
    if (e.key === 'F12' || e.keyCode === 123) {
      e.preventDefault();
      e.stopPropagation();
      return false;
    }

    const isCtrlOrCmd = e.ctrlKey || e.metaKey;

    // Ctrl + Shift + I / J / C / K (Inspect / Console / Element)
    // Cmd + Option + I / J / C / K (macOS)
    if (isCtrlOrCmd && e.shiftKey) {
      const key = (e.key || '').toUpperCase();
      if (['I', 'J', 'C', 'K'].includes(key) || [73, 74, 67, 75].includes(e.keyCode)) {
        e.preventDefault();
        e.stopPropagation();
        return false;
      }
    }

    // Ctrl + U / Cmd + Option + U (View Source)
    if (isCtrlOrCmd && (e.key === 'u' || e.key === 'U' || e.keyCode === 85)) {
      e.preventDefault();
      e.stopPropagation();
      return false;
    }

    // Ctrl + S (Lưu mã nguồn trang web)
    if (isCtrlOrCmd && (e.key === 's' || e.key === 'S' || e.keyCode === 83)) {
      e.preventDefault();
      e.stopPropagation();
      return false;
    }
  };

  window.addEventListener('keydown', handleKeyDown, true);

  // 3. RÀO CHUỘT PHẢI (vẫn cho phép copy/paste trong ô nhập liệu)
  const handleContextMenu = (e: MouseEvent) => {
    const target = e.target as HTMLElement | null;
    if (
      target &&
      (target.tagName === 'INPUT' ||
        target.tagName === 'TEXTAREA' ||
        target.isContentEditable ||
        Boolean(target.closest('input, textarea, [contenteditable="true"]')))
    ) {
      return;
    }
    e.preventDefault();
    e.stopPropagation();
    return false;
  };

  window.addEventListener('contextmenu', handleContextMenu, true);

  // 4. PHÁT HIỆN DEVTOOLS MỞ (ANTI-DEBUGGER & CONSOLE FLOOD CLEAR)
  const detectDevTools = () => {
    const threshold = 160;
    const widthExceeded = window.outerWidth - window.innerWidth > threshold;
    const heightExceeded = window.outerHeight - window.innerHeight > threshold;

    if (widthExceeded || heightExceeded) {
      try {
        window.console.clear();
      } catch {
        // ignore
      }
    }
  };

  window.addEventListener('resize', detectDevTools, { passive: true });

  // Anti-debugger loop: nếu ai đó mở DevTools qua menu trình duyệt thì sẽ bị chặn
  setInterval(() => {
    try {
      const startTime = performance.now();
      // eslint-disable-next-line no-debugger
      (function () {}['constructor']('debugger')());
      if (performance.now() - startTime > 100) {
        window.console.clear();
      }
    } catch {
      // ignore
    }
  }, 2000);
}
