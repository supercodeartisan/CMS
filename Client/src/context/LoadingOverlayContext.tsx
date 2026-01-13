import { createContext, useCallback, useContext, useMemo, useRef, useState } from "react";
import { CrownLoader } from "../components/ui/CrownLoader";

type LoadingOverlayContextValue = {
  showGlobalLoader: (message?: string) => void;
  hideGlobalLoader: () => void;
};

const LoadingOverlayContext = createContext<LoadingOverlayContextValue | null>(null);

export function useGlobalLoader() {
  const ctx = useContext(LoadingOverlayContext);
  if (!ctx) {
    return {
      showGlobalLoader: () => {},
      hideGlobalLoader: () => {},
    };
  }
  return ctx;
}

export function LoadingOverlayProvider({ children }: { children: React.ReactNode }) {
  const countRef = useRef(0);
  const visibleRef = useRef(false);
  const [visible, setVisible] = useState(false);
  const [message, setMessage] = useState<string>("Loading");

  const showGlobalLoader = useCallback((msg?: string) => {
    countRef.current += 1;
    if (msg !== undefined) setMessage(msg);
    if (!visibleRef.current) {
      visibleRef.current = true;
      setVisible(true);
    }
  }, []);

  const hideGlobalLoader = useCallback(() => {
    countRef.current = Math.max(0, countRef.current - 1);
    if (countRef.current === 0 && visibleRef.current) {
      visibleRef.current = false;
      setVisible(false);
    }
  }, []);

  const value = useMemo<LoadingOverlayContextValue>(
    () => ({ showGlobalLoader, hideGlobalLoader }),
    [showGlobalLoader, hideGlobalLoader]
  );

  return (
    <LoadingOverlayContext.Provider value={value}>
      {children}
      {visible && (
        <div
          className="crown-loader-global-overlay"
          role="status"
          aria-live="polite"
          aria-busy="true"
          aria-label={message}
        >
          <CrownLoader message={message} showText textLight />
        </div>
      )}
    </LoadingOverlayContext.Provider>
  );
}
