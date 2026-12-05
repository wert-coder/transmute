import { useCallback, useEffect, useRef, useState } from 'react';

export type Theme = 'light' | 'dark';

export function useTheme(): { theme: Theme; toggle: () => void } {
  const [theme, setTheme] = useState<Theme>(() => {
    if (typeof document === 'undefined') return 'light';
    return document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light';
  });

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    try {
      localStorage.setItem('transmute-theme-v2', theme);
    } catch {
      /* private mode */
    }
  }, [theme]);

  const toggle = useCallback(() => {
    setTheme((current) => (current === 'dark' ? 'light' : 'dark'));
  }, []);

  return { theme, toggle };
}

function fileDrag(event: DragEvent): boolean {
  return Array.from(event.dataTransfer?.types ?? []).includes('Files');
}

function handledDrop(event: DragEvent): boolean {
  return event.target instanceof Element && Boolean(event.target.closest('[data-drop-handled]'));
}

export function useFileDrop(onFiles: (files: File[]) => void): boolean {
  const [dragging, setDragging] = useState(false);
  const depth = useRef(0);
  const callback = useRef(onFiles);
  callback.current = onFiles;

  useEffect(() => {
    const onEnter = (event: DragEvent) => {
      if (!fileDrag(event)) return;
      event.preventDefault();
      if (handledDrop(event)) {
        depth.current = 0;
        setDragging(false);
        return;
      }
      depth.current += 1;
      setDragging(true);
    };
    const onOver = (event: DragEvent) => {
      if (!fileDrag(event)) return;
      event.preventDefault();
      if (event.dataTransfer) event.dataTransfer.dropEffect = 'copy';
      if (handledDrop(event)) {
        depth.current = 0;
        setDragging(false);
      }
    };
    const onLeave = (event: DragEvent) => {
      if (!fileDrag(event)) return;
      if (handledDrop(event)) {
        depth.current = 0;
        setDragging(false);
        return;
      }
      depth.current = Math.max(0, depth.current - 1);
      if (depth.current === 0) setDragging(false);
    };
    const onDrop = (event: DragEvent) => {
      if (!fileDrag(event)) return;
      const handled = event.defaultPrevented || handledDrop(event);
      event.preventDefault();
      depth.current = 0;
      setDragging(false);
      if (handled) return;
      const files = Array.from(event.dataTransfer?.files ?? []);
      if (files.length) callback.current(files);
    };
    const onEnd = () => {
      depth.current = 0;
      setDragging(false);
    };

    window.addEventListener('dragenter', onEnter);
    window.addEventListener('dragover', onOver);
    window.addEventListener('dragleave', onLeave);
    window.addEventListener('drop', onDrop);
    window.addEventListener('dragend', onEnd);
    return () => {
      window.removeEventListener('dragenter', onEnter);
      window.removeEventListener('dragover', onOver);
      window.removeEventListener('dragleave', onLeave);
      window.removeEventListener('drop', onDrop);
      window.removeEventListener('dragend', onEnd);
    };
  }, []);

  useEffect(() => {
    const onPaste = (event: ClipboardEvent) => {
      const files = Array.from(event.clipboardData?.files ?? []);
      if (!files.length) return;
      event.preventDefault();
      callback.current(files);
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, []);

  return dragging;
}
