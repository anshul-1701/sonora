import React, { useState } from 'react';
import {
  Database,
  Loader2,
  Pause,
  Play,
  Plus,
  Rocket,
  Sparkles,
  Square,
  Trash2,
  X,
} from 'lucide-react';
import {
  CATALOG_CATEGORIES,
  CATALOG_TARGET_COUNT,
  CatalogLanguageCategory,
  clearCatalogIndexedDb,
} from '../lib/catalogIndexedDb';
import { catalogHarvester, useCatalogHarvester } from '../lib/catalogHarvester';

interface CatalogBuilderModalProps {
  open: boolean;
  onClose: () => void;
  onCatalogUpdated: () => void;
  onNotify: (msg: string) => void;
}

export const CatalogBuilderModal: React.FC<CatalogBuilderModalProps> = ({
  open,
  onClose,
  onCatalogUpdated,
  onNotify,
}) => {
  const harvester = useCatalogHarvester();
  const [batchSize, setBatchSize] = useState<500 | 1000 | 2000>(1000);
  const [customQuery, setCustomQuery] = useState('');
  const [customCategory, setCustomCategory] = useState<CatalogLanguageCategory>('Punjabi');
  const [customRunning, setCustomRunning] = useState(false);

  if (!open) return null;

  const { stats, status, mode, focusCategory } = harvester;
  const pctTo100k = Math.min(100, (stats.total / CATALOG_TARGET_COUNT) * 100);
  const batchPct =
    mode === 'batch' && harvester.batchTarget > 0
      ? Math.min(100, (harvester.addedThisSession / harvester.batchTarget) * 100)
      : pctTo100k;

  const handleCustomHarvest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!customQuery.trim() || customRunning) return;
    setCustomRunning(true);
    try {
      const added = await catalogHarvester.harvestCustomQuery(customQuery, customCategory);
      onNotify(`Added +${added} full-length tracks for "${customQuery.trim()}" to IndexedDB`);
      setCustomQuery('');
      onCatalogUpdated();
    } catch {
      onNotify('Unable to harvest that query right now.');
    } finally {
      setCustomRunning(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Catalog Builder and 100k+ IndexedDB Store"
    >
      <div className="w-full max-w-2xl bg-[#09090B] border border-white/[0.12] rounded-2xl p-6 space-y-6 shadow-2xl max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 pb-4 border-b border-white/[0.08]">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <Database className="w-5 h-5 text-[#1DB954]" />
              <h2 className="text-lg font-bold font-display text-[#F4F4F5]">
                Catalog Builder &amp; 100k+ IndexedDB Engine
              </h2>
            </div>
            <p className="text-xs text-[#A1A1AA]">
              Full-length track metadata stored locally in IndexedDB with instant multi-token search across Punjabi, Old Hindi Melodies, Trending Hindi, and Global Hits.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Catalog Builder"
            className="p-1.5 rounded-lg text-[#A1A1AA] hover:text-white hover:bg-white/[0.08] cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Live Total Meter Toward 100,000+ */}
        <div className="rounded-xl bg-[#111114] border border-white/[0.08] p-4 space-y-3">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <div>
              <span className="text-xs font-medium text-[#A1A1AA]">Indexed Catalog Size</span>
              <div className="flex items-baseline gap-2 mt-0.5">
                <span className="text-2xl font-bold font-mono tabular-nums text-[#F4F4F5]">
                  {stats.total.toLocaleString()}
                </span>
                <span className="text-xs font-mono text-[#71717A]">
                  / {CATALOG_TARGET_COUNT.toLocaleString()}+ goal
                </span>
              </div>
            </div>
            <span className="text-xs font-mono text-[#1ED760] tabular-nums">
              {pctTo100k.toFixed(1)}% indexed
            </span>
          </div>

          <div className="h-2 w-full rounded-full bg-white/[0.08] overflow-hidden">
            <div
              className="h-full rounded-full bg-gradient-to-r from-[#1DB954] to-[#1ED760] transition-[width] duration-300"
              style={{ width: `${Math.max(1.5, pctTo100k)}%` }}
            />
          </div>

          {/* Breakdown across 4 Categories */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-1">
            {CATALOG_CATEGORIES.map((cat) => (
              <div
                key={cat}
                className="rounded-lg bg-[#09090B] border border-white/[0.06] px-3 py-2 space-y-0.5"
              >
                <p className="text-[11px] text-[#A1A1AA] truncate">{cat}</p>
                <p className="text-sm font-bold font-mono tabular-nums text-[#F4F4F5]">
                  {(stats.byLanguage[cat] || 0).toLocaleString()}
                </p>
              </div>
            ))}
          </div>
        </div>

        {/* Focus Category & Batch Harvester Controls */}
        <div className="rounded-xl bg-[#111114] border border-white/[0.08] p-4 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-semibold text-[#F4F4F5]">
              Batch Query Harvester
            </span>
            <span className="text-[11px] text-[#A1A1AA]">
              Deduplicates by videoId · Skips shorts (&lt;45s)
            </span>
          </div>

          {/* Target Category Selector */}
          <div className="space-y-1.5">
            <span className="text-[11px] text-[#A1A1AA] block">Harvest Focus</span>
            <div className="flex flex-wrap gap-1.5">
              {(['All', ...CATALOG_CATEGORIES] as const).map((cat) => (
                <button
                  key={cat}
                  type="button"
                  disabled={status === 'running'}
                  onClick={() => catalogHarvester.setFocusCategory(cat)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer disabled:opacity-60 ${
                    focusCategory === cat
                      ? 'bg-[#1DB954] text-[#09090B] font-semibold'
                      : 'bg-white/[0.06] text-[#A1A1AA] hover:text-white'
                  }`}
                >
                  {cat === 'All' ? 'All Categories (Balanced)' : cat}
                </button>
              ))}
            </div>
          </div>

          {/* Batch Size & Action Buttons */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <div className="flex items-center gap-1.5 bg-[#09090B] border border-white/[0.08] rounded-lg p-1">
              {([500, 1000, 2000] as const).map((sz) => (
                <button
                  key={sz}
                  type="button"
                  disabled={status === 'running'}
                  onClick={() => setBatchSize(sz)}
                  className={`px-2.5 py-1 rounded-md text-xs font-mono transition-colors cursor-pointer disabled:opacity-60 ${
                    batchSize === sz
                      ? 'bg-white/[0.14] text-white font-semibold'
                      : 'text-[#A1A1AA] hover:text-white'
                  }`}
                >
                  +{sz.toLocaleString()}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {status === 'running' ? (
                <>
                  <button
                    type="button"
                    onClick={() => catalogHarvester.pause()}
                    className="px-4 py-2 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/30 text-amber-200 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Pause className="w-3.5 h-3.5" />
                    Pause
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      catalogHarvester.stop();
                      onCatalogUpdated();
                    }}
                    className="px-3.5 py-2 rounded-lg bg-white/[0.08] hover:bg-white/[0.14] text-xs font-medium text-[#E4E4E7] inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Square className="w-3.5 h-3.5" />
                    Stop
                  </button>
                </>
              ) : status === 'paused' ? (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      void catalogHarvester.resume().then(onCatalogUpdated);
                    }}
                    className="px-4 py-2 rounded-lg bg-[#1DB954] hover:bg-[#1ED760] text-[#09090B] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Play className="w-3.5 h-3.5 fill-current" />
                    Resume Harvest
                  </button>
                  <button
                    type="button"
                    onClick={() => catalogHarvester.stop()}
                    className="px-3.5 py-2 rounded-lg bg-white/[0.08] hover:bg-white/[0.14] text-xs font-medium text-[#E4E4E7] cursor-pointer"
                  >
                    Reset
                  </button>
                </>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      void catalogHarvester
                        .startBatchHarvest(batchSize, focusCategory)
                        .then(onCatalogUpdated);
                    }}
                    className="px-4 py-2 rounded-lg bg-[#1DB954] hover:bg-[#1ED760] text-[#09090B] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    Harvest Batch ({batchSize.toLocaleString()} tracks)
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      void catalogHarvester
                        .startAutoGrowTo100k(focusCategory)
                        .then(onCatalogUpdated);
                    }}
                    className="px-4 py-2 rounded-lg bg-white/[0.1] hover:bg-white/[0.16] border border-white/[0.1] text-[#F4F4F5] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Rocket className="w-3.5 h-3.5 text-[#1DB954]" />
                    Auto-Grow to 100k
                  </button>
                </>
              )}
            </div>
          </div>

          {/* Live Harvest Progress */}
          {(status === 'running' || status === 'paused' || status === 'completed') && (
            <div className="rounded-lg bg-[#09090B] border border-white/[0.08] p-3 space-y-2.5">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="inline-flex items-center gap-2 font-medium text-[#F4F4F5]">
                  {status === 'running' && (
                    <Loader2 className="w-3.5 h-3.5 animate-spin text-[#1DB954]" />
                  )}
                  {status === 'running'
                    ? mode === 'autogrow'
                      ? 'Auto-Growing toward 100,000+ tracks'
                      : `Harvesting batch (${harvester.addedThisSession.toLocaleString()} / ${harvester.batchTarget.toLocaleString()})`
                    : status === 'paused'
                      ? 'Harvest paused — resume anytime'
                      : 'Harvest batch completed'}
                </span>
                <span className="font-mono text-[#1ED760] tabular-nums">
                  {harvester.tracksPerMinute.toLocaleString()} tracks/min
                </span>
              </div>

              <div className="h-1.5 w-full rounded-full bg-white/[0.08] overflow-hidden">
                <div
                  className="h-full rounded-full bg-[#1DB954] transition-[width] duration-300"
                  style={{ width: `${Math.max(2, batchPct)}%` }}
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#A1A1AA]">
                <span className="truncate max-w-[340px]">
                  {harvester.currentQuery
                    ? `Fetching: ${harvester.currentQuery}`
                    : `${harvester.queriesCompleted} queries processed`}
                </span>
                <span className="font-mono tabular-nums">
                  +{harvester.addedThisSession.toLocaleString()} added ·{' '}
                  {harvester.skippedThisSession.toLocaleString()} dupes skipped
                </span>
              </div>
            </div>
          )}
        </div>

        {/* Custom Artist / Era Quick Harvester */}
        <form
          onSubmit={(e) => void handleCustomHarvest(e)}
          className="rounded-xl bg-[#111114] border border-white/[0.08] p-4 space-y-3"
        >
          <span className="text-xs font-semibold text-[#F4F4F5] block">
            Targeted Artist or Era Harvest
          </span>
          <div className="flex flex-col sm:flex-row gap-2">
            <input
              type="text"
              value={customQuery}
              onChange={(e) => setCustomQuery(e.target.value)}
              placeholder="e.g. Cheema Y full songs, Kishore Kumar 70s, Navaan Sandhu..."
              className="flex-1 px-3.5 py-2 rounded-lg bg-[#09090B] border border-white/[0.1] text-xs text-[#F4F4F5] placeholder:text-[#71717A] focus:outline-none focus:border-[#1DB954]"
            />
            <select
              value={customCategory}
              onChange={(e) => setCustomCategory(e.target.value as CatalogLanguageCategory)}
              aria-label="Target catalog category"
              className="px-3 py-2 rounded-lg bg-[#09090B] border border-white/[0.1] text-xs text-[#E4E4E7] focus:outline-none focus:border-[#1DB954]"
            >
              {CATALOG_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
            <button
              type="submit"
              disabled={!customQuery.trim() || customRunning}
              className="px-4 py-2 rounded-lg bg-[#1DB954] hover:bg-[#1ED760] text-[#09090B] text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50 whitespace-nowrap"
            >
              {customRunning ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Plus className="w-3.5 h-3.5" />
              )}
              Add Tracks
            </button>
          </div>
        </form>

        {/* Footer Actions */}
        <div className="flex items-center justify-between pt-1">
          <button
            type="button"
            onClick={() => {
              catalogHarvester.stop();
              void clearCatalogIndexedDb().then(() => {
                void catalogHarvester.refreshStats();
                onCatalogUpdated();
                onNotify('Cleared IndexedDB track catalog');
              });
            }}
            className="text-xs text-[#71717A] hover:text-red-400 inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
            Clear IndexedDB Cache
          </button>

          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-full bg-white/[0.08] hover:bg-white/[0.14] text-xs font-medium text-[#F4F4F5] cursor-pointer"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
