import { useState, useEffect, useRef } from "react";
import { getResolvedAvatarUrl } from "../api/cmsApi";

function isSameOrigin(resolved: string): boolean {
  if (typeof window === "undefined") return false;
  try {
    return new URL(resolved, window.location.href).origin === window.location.origin;
  } catch {
    return false;
  }
}

/**
 * Returns a URL suitable for <img src> that works in both same-origin and cross-origin production.
 * When the API is on a different origin, the avatar is fetched with credentials and shown via a blob URL.
 */
export function useAvatarUrl(avatarUrl: string | null | undefined): { src: string | null; loading: boolean } {
  const resolved = getResolvedAvatarUrl(avatarUrl);
  const [src, setSrc] = useState<string | null>(null);
  const [loading, setLoading] = useState(!!resolved);
  const blobUrlRef = useRef<string | null>(null);

  useEffect(() => {
    if (!resolved) {
      if (blobUrlRef.current) {
        URL.revokeObjectURL(blobUrlRef.current);
        blobUrlRef.current = null;
      }
      setSrc(null);
      setLoading(false);
      return;
    }
    if (isSameOrigin(resolved)) {
      if (blobUrlRef.current) {
        URL.revokeObjectURL(blobUrlRef.current);
        blobUrlRef.current = null;
      }
      setSrc(resolved);
      setLoading(false);
      return;
    }
    let cancelled = false;
    setLoading(true);
    fetch(resolved, { credentials: "include" })
      .then((res) => {
        if (cancelled) return null;
        if (!res.ok) {
          setLoading(false);
          return null;
        }
        const ct = res.headers.get("content-type") ?? "";
        if (!ct.startsWith("image/")) {
          setLoading(false);
          return null;
        }
        return res.blob();
      })
      .then((blob) => {
        if (!blob || cancelled) return;
        if (blobUrlRef.current) URL.revokeObjectURL(blobUrlRef.current);
        const url = URL.createObjectURL(blob);
        blobUrlRef.current = url;
        setSrc(url);
        setLoading(false);
      })
      .catch(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
      if (blobUrlRef.current) {
        URL.revokeObjectURL(blobUrlRef.current);
        blobUrlRef.current = null;
      }
    };
  }, [resolved]);

  if (!resolved) return { src: null, loading: false };
  if (isSameOrigin(resolved)) return { src: resolved, loading: false };
  return { src, loading };
}
