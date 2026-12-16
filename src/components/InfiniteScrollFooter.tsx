import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Loader2 } from 'lucide-react';

export function usePaginatedSlice<T>(items: T[], pageSize = 50, resetKey?: string | number) {
  const [limit, setLimit] = useState(pageSize);
  const sentinelRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setLimit(pageSize);
  }, [pageSize, resetKey]);

  const visibleItems = useMemo(() => items.slice(0, limit), [items, limit]);
  const hasMore = items.length > limit;
  const remaining = Math.max(0, items.length - limit);

  const loadMore = useCallback(() => {
    setLimit((prev) => Math.min(items.length, prev + pageSize));
  }, [items.length, pageSize]);

  useEffect(() => {
    const node = sentinelRef.current;
    if (!node || !hasMore || typeof IntersectionObserver === 'undefined') return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          loadMore();
        }
      },
      { rootMargin: '260px 0px' },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [hasMore, loadMore]);

  return {
    visibleItems,
    hasMore,
    remaining,
    loadMore,
    sentinelRef,
  };
}

interface InfiniteScrollFooterProps {
  hasMore: boolean;
  loading?: boolean;
  remaining: number;
  pageSize?: number;
  onLoadMore: () => void;
  sentinelRef?: React.RefObject<HTMLDivElement | null>;
}

export const InfiniteScrollFooter: React.FC<InfiniteScrollFooterProps> = React.memo(
  ({
    hasMore,
    loading = false,
    remaining,
    pageSize = 50,
    onLoadMore,
    sentinelRef,
  }) => {
    const internalRef = useRef<HTMLDivElement | null>(null);
    const activeRef = sentinelRef || internalRef;

    useEffect(() => {
      if (sentinelRef) return;
      const node = internalRef.current;
      if (!node || !hasMore || loading || typeof IntersectionObserver === 'undefined') return;

      const observer = new IntersectionObserver(
        (entries) => {
          if (entries.some((entry) => entry.isIntersecting)) {
            onLoadMore();
          }
        },
        { rootMargin: '260px 0px' },
      );
      observer.observe(node);
      return () => observer.disconnect();
    }, [sentinelRef, hasMore, loading, onLoadMore]);

    if (!hasMore) return null;

    const batchCount = Math.min(pageSize, remaining);

    return (
      <div ref={activeRef} className="flex justify-center pt-3">
        <button
          type="button"
          onClick={onLoadMore}
          disabled={loading}
          className="px-5 py-2.5 rounded-full bg-white/[0.08] hover:bg-white/[0.14] text-xs font-semibold text-[#F4F4F5] inline-flex items-center gap-2 transition-colors cursor-pointer disabled:opacity-60"
        >
          {loading && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
          {loading
            ? 'Loading tracks...'
            : `Load ${batchCount} More (${remaining.toLocaleString()} remaining)`}
        </button>
      </div>
    );
  },
);

InfiniteScrollFooter.displayName = 'InfiniteScrollFooter';
