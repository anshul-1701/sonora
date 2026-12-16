import React from 'react';
import { Database, Loader2, Sparkles } from 'lucide-react';
import {
  CATALOG_CATEGORIES,
  CATALOG_TARGET_COUNT,
  CatalogLanguageCategory,
} from '../lib/catalogIndexedDb';
import { useCatalogHarvester } from '../lib/catalogHarvester';

function formatCompactCount(n: number): string {
  if (n >= 1000) {
    return `${(n / 1000).toFixed(n >= 10000 ? 1 : 1)}k`;
  }
  return n.toLocaleString();
}

export const CatalogHeaderPill: React.FC<{ onClick: () => void }> = React.memo(({ onClick }) => {
  const { stats, status } = useCatalogHarvester();

  return (
    <button
      type="button"
      onClick={onClick}
      title="Open Catalog Builder (100k+ IndexedDB Store)"
      className="group relative px-3 py-1.5 rounded-full bg-white/[0.04] hover:bg-white/[0.09] border border-white/[0.1] hover:border-[#22D3EE]/50 text-xs font-medium text-[#E4E4E7] inline-flex items-center gap-2 transition-all cursor-pointer whitespace-nowrap shrink-0"
    >
      {status === 'running' ? (
        <Loader2 className="w-3.5 h-3.5 animate-spin sonora-cosmic-icon" />
      ) : (
        <Database className="w-3.5 h-3.5 sonora-cosmic-icon transition-transform duration-300 group-hover:scale-110" />
      )}
      <span className="font-mono tabular-nums text-[#F4F4F5]">
        {stats.total.toLocaleString()}
      </span>
      <span className="hidden sm:inline text-[#71717A] font-mono">
        / {formatCompactCount(CATALOG_TARGET_COUNT)}+
      </span>
    </button>
  );
});
CatalogHeaderPill.displayName = 'CatalogHeaderPill';

export const CatalogSidebarCount: React.FC<{ fallbackTotal?: number }> = React.memo(
  ({ fallbackTotal = 0 }) => {
    const { stats } = useCatalogHarvester();
    const total = stats.total > 0 ? stats.total : fallbackTotal;
    if (total <= 0) return null;
    return (
      <span className="text-xs font-mono text-[#71717A] tabular-nums">
        {total >= 10000 ? formatCompactCount(total) : total.toLocaleString()}
      </span>
    );
  },
);
CatalogSidebarCount.displayName = 'CatalogSidebarCount';

export const CatalogStatsHeroNote: React.FC<{
  fallbackTotal?: number;
  onOpenBuilder: () => void;
}> = React.memo(({ fallbackTotal = 0, onOpenBuilder }) => {
  const { stats, status } = useCatalogHarvester();
  const total = Math.max(stats.total, fallbackTotal);

  return (
    <div className="flex flex-wrap items-center gap-2.5">
      <span className="text-xs font-mono text-[#A1A1AA] tabular-nums">
        {total.toLocaleString()} / {CATALOG_TARGET_COUNT.toLocaleString()}+ full-length tracks indexed
      </span>
      <button
        type="button"
        onClick={onOpenBuilder}
        className="group px-3 py-1 rounded-full bg-gradient-to-r from-[#1DB954]/15 via-[#06B6D4]/15 to-[#F59E0B]/15 sonora-cosmic-flow hover:border-[#22D3EE]/50 border border-[#1DB954]/30 text-[11px] font-semibold text-[#E4E4E7] inline-flex items-center gap-1.5 transition-all cursor-pointer"
      >
        {status === 'running' ? (
          <Loader2 className="w-3 h-3 animate-spin sonora-cosmic-icon" />
        ) : (
          <Sparkles className="w-3 h-3 sonora-cosmic-icon transition-transform duration-300 group-hover:rotate-12 group-hover:scale-110" />
        )}
        {status === 'running' ? 'Harvesting...' : 'Expand Catalog (100k+)'}
      </button>
    </div>
  );
});
CatalogStatsHeroNote.displayName = 'CatalogStatsHeroNote';

export const CatalogCategoryFilterChips: React.FC<{
  selectedCategory: 'All' | CatalogLanguageCategory;
  onSelectCategory: (cat: 'All' | CatalogLanguageCategory) => void;
  onOpenBuilder: () => void;
  elapsedMs: number | null;
}> = React.memo(({ selectedCategory, onSelectCategory, onOpenBuilder, elapsedMs }) => {
  const { stats, status, tracksPerMinute } = useCatalogHarvester();
  const pct = Math.min(100, (stats.total / CATALOG_TARGET_COUNT) * 100);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-white/[0.06]">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2">
            <Database className="w-4 h-4 sonora-cosmic-icon" />
            <span className="text-xs font-semibold text-[#F4F4F5] font-mono tabular-nums">
              {stats.total.toLocaleString()}
            </span>
            <span className="text-xs text-[#71717A] font-mono">
              / {CATALOG_TARGET_COUNT.toLocaleString()}+ IndexedDB tracks
            </span>
          </div>
          {elapsedMs !== null && (
            <span className="text-[11px] font-mono text-[#1ED760] tabular-nums">
              Query: {Math.max(1, Math.round(elapsedMs))}ms
            </span>
          )}
          {status === 'running' && (
            <span className="text-[11px] font-mono text-[#1ED760] inline-flex items-center gap-1">
              <Loader2 className="w-3 h-3 animate-spin" />
              {tracksPerMinute > 0 ? `${tracksPerMinute.toLocaleString()} tracks/min` : 'Harvesting...'}
            </span>
          )}
        </div>

        <button
          type="button"
          onClick={onOpenBuilder}
          className="group px-3 py-1.5 rounded-full bg-gradient-to-r from-[#1DB954] via-[#14B8A6] to-[#22D3EE] sonora-cosmic-flow hover:brightness-110 text-[#09090B] text-xs font-semibold inline-flex items-center gap-1.5 transition-all cursor-pointer whitespace-nowrap"
        >
          <Sparkles className="w-3.5 h-3.5 transition-transform duration-300 group-hover:rotate-12" />
          Catalog Builder
        </button>
      </div>

      {/* Progress toward 100k+ */}
      <div className="h-1 w-full rounded-full bg-white/[0.06] overflow-hidden">
        <div
          className="h-full rounded-full bg-gradient-to-r from-[#1DB954] via-[#22D3EE] to-[#FBBF24] sonora-cosmic-flow transition-[width] duration-300"
          style={{ width: `${Math.max(1.2, pct)}%` }}
        />
      </div>

      <div className="flex flex-wrap gap-1.5 pt-0.5">
        {(['All', ...CATALOG_CATEGORIES] as const).map((cat) => {
          const count = cat === 'All' ? stats.total : stats.byLanguage[cat] || 0;
          return (
            <button
              key={cat}
              type="button"
              onClick={() => onSelectCategory(cat)}
              className={`px-3 py-1.5 rounded-full text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                selectedCategory === cat
                  ? 'bg-[#1DB954] text-[#09090B] font-semibold'
                  : 'bg-white/[0.06] text-[#A1A1AA] hover:text-white hover:bg-white/[0.1]'
              }`}
            >
              {cat}
              {count > 0 ? ` · ${count.toLocaleString()}` : ''}
            </button>
          );
        })}
      </div>
    </div>
  );
});
CatalogCategoryFilterChips.displayName = 'CatalogCategoryFilterChips';

export const ExploreCollectionsGrid: React.FC<{
  onSelectCollection: (cat: CatalogLanguageCategory) => void;
}> = React.memo(({ onSelectCollection }) => {
  const { stats } = useCatalogHarvester();
  const collections: Array<{
    key: CatalogLanguageCategory;
    title: string;
    subtitle: string;
    accent: string;
  }> = [
    {
      key: 'Punjabi',
      title: 'Punjabi',
      subtitle: 'Karan Aujla, Cheema Y, Navaan Sandhu, Diljit & Shubh',
      accent: 'from-amber-500/15 via-white/[0.03] to-[#09090B]/85',
    },
    {
      key: 'Old Hindi Melodies',
      title: 'Old Hindi Melodies',
      subtitle: 'Kishore Kumar, Lata Mangeshkar, Mohd Rafi, RD Burman',
      accent: 'from-yellow-500/15 via-white/[0.03] to-[#09090B]/85',
    },
    {
      key: 'Trending Hindi',
      title: 'Trending Hindi',
      subtitle: 'Arijit Singh, Pritam, Sachin-Jigar, Vishal Mishra & hits',
      accent: 'from-rose-500/15 via-white/[0.03] to-[#09090B]/85',
    },
    {
      key: 'English & Global',
      title: 'English & Global',
      subtitle: 'Pop, Hip-Hop, R&B, Electronic/House & Global Top hits',
      accent: 'from-[#1DB954]/20 via-white/[0.03] to-[#09090B]/85',
    },
  ];

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
      {collections.map((col) => {
        const count = stats.byLanguage[col.key] || 0;
        return (
          <button
            key={col.key}
            type="button"
            onClick={() => onSelectCollection(col.key)}
            className={`p-4 rounded-xl bg-[#07080B]/55 bg-gradient-to-br ${col.accent} border border-white/[0.09] hover:border-[#22D3EE]/50 hover:-translate-y-0.5 transition-all duration-200 text-left cursor-pointer group`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-bold text-[#F4F4F5] group-hover:text-[#1ED760] transition-colors">
                {col.title}
              </span>
              {count > 0 && (
                <span className="text-[11px] font-mono text-[#A1A1AA] tabular-nums">
                  {count.toLocaleString()}
                </span>
              )}
            </div>
            <p className="text-xs text-[#A1A1AA] mt-1 line-clamp-1">{col.subtitle}</p>
          </button>
        );
      })}
    </div>
  );
});
ExploreCollectionsGrid.displayName = 'ExploreCollectionsGrid';
