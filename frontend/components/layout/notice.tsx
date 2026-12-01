"use client";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
const Notice = createContext<(text: string) => void>(() => {});

export const useNotice = () => useContext(Notice);

export function Notices({ children }: { children: ReactNode }) {
  const [notice, set] = useState<{ text: string } | null>(null);
  const notify = useCallback((text: string) => set({ text }), []);

  useEffect(() => {
    if (notice) {
      const timeout = setTimeout(() => set(null), 4500);
      return () => clearTimeout(timeout);
    }
  }, [notice]);

  return (
    <Notice.Provider value={notify}>
      {children}
      <div role="status" className="fixed bottom-5 right-5 z-50">
        {notice && (
          <p className="border bg-popover px-4 py-3 text-sm shadow-sm">
            {notice.text}
          </p>
        )}
      </div>
    </Notice.Provider>
  );
}
