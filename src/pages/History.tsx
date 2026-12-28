import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  FileText,
  Film,
  Image as ImageIcon,
  Search,
  ShieldCheck,
  Trash2,
  ArrowUpRight,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { EmptyState, ModeBadge, PageHeader, VerdictBadge } from '../components/ui';
import { Reveal, Stagger } from '../components/Reveal';
import { formatBytes, formatDate, formatPercent } from '../lib/utils';
import type { MediaKind } from '../types';

export default function History() {
  const { records, removeRecord, clearHistory } = useApp();
  const [filter, setFilter] = useState<'all' | MediaKind>('all');
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return records.filter((r) => {
      if (filter !== 'all' && r.kind !== filter) return false;
      if (!q) return true;
      return (
        r.filename.toLowerCase().includes(q) ||
        r.label.toLowerCase().includes(q) ||
        r.verdict.toLowerCase().includes(q)
      );
    });
  }, [records, filter, query]);

  return (
    <div className="mx-auto max-w-[1320px] px-4 pb-24 pt-28 sm:px-6 lg:px-8">
      <PageHeader
        eyebrow="Local History"
        title="Scan history"
        description="Every image, video, and static file scan is stored locally in your browser. Nothing is uploaded to a remote server."
      >
        {records.length > 0 ? (
          <button
            type="button"
            onClick={clearHistory}
            className="btn btn-glass btn-sm text-rose-300 hover:text-rose-200"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Clear all
          </button>
        ) : null}
      </PageHeader>

      {records.length === 0 ? (
        <Reveal>
          <EmptyState
            icon={ShieldCheck}
            title="No scans recorded yet"
            description="Run an image, video, or static file scan to populate your local forensic history."
          >
            <Link to="/detect" className="btn btn-primary">
              Open Detector
            </Link>
          </EmptyState>
        </Reveal>
      ) : (
        <>
          <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap items-center gap-2">
              {(['all', 'image', 'video', 'file'] as const).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setFilter(tab)}
                  className={`btn btn-sm ${
                    filter === tab ? 'btn-primary' : 'btn-glass'
                  }`}
                >
                  {tab === 'all' ? 'All' : tab === 'image' ? 'Images' : tab === 'video' ? 'Videos' : 'Files'}
                </button>
              ))}
            </div>

            <div className="relative w-full sm:w-72">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-white/40" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Filter by filename or verdict..."
                className="w-full rounded-full border border-white/12 bg-white/[0.04] py-2 pl-10 pr-4 text-sm text-white placeholder:text-white/40 focus:border-[#9e94ff]/60 focus:outline-none"
              />
            </div>
          </div>

          {filtered.length === 0 ? (
            <EmptyState
              icon={Search}
              title="No matching scans"
              description="Try clearing your search filter or switching media type."
            />
          ) : (
            <Stagger className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {filtered.map((record) => (
                <div
                  key={record.id}
                  className="glass card-hover group flex flex-col justify-between rounded-[1.75rem] p-5"
                >
                  <div>
                    <div className="mb-4 flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-white/10 bg-white/[0.04]">
                          {record.kind === 'image' ? (
                            <ImageIcon className="h-4 w-4 text-[#c9c2ff]" />
                          ) : record.kind === 'video' ? (
                            <Film className="h-4 w-4 text-[#93c5fd]" />
                          ) : (
                            <FileText className="h-4 w-4 text-emerald-300" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-white">
                            {record.filename}
                          </p>
                          <p className="text-xs text-white/45">
                            {formatBytes(record.size)} · {formatDate(record.createdAt)}
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => removeRecord(record.id)}
                        aria-label={`Delete ${record.filename}`}
                        className="rounded-full p-1.5 text-white/40 transition hover:bg-white/10 hover:text-rose-300"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>

                    {record.thumbnail && (
                      <div className="mb-4 overflow-hidden rounded-xl border border-white/10 bg-black/30">
                        <img
                          src={record.thumbnail}
                          alt={record.filename}
                          className="h-36 w-full object-cover transition duration-500 group-hover:scale-[1.03]"
                        />
                      </div>
                    )}

                    <div className="mb-3 flex flex-wrap items-center gap-2">
                      <VerdictBadge verdict={record.verdict} />
                      <ModeBadge mode={record.mode} />
                    </div>

                    <p className="line-clamp-2 text-xs leading-relaxed text-white/65">
                      {record.explanation}
                    </p>
                  </div>

                  <div className="mt-4 flex items-center justify-between border-t border-white/10 pt-3">
                    <span className="text-xs text-white/50">
                      {typeof record.confidence === 'number'
                        ? `Confidence ${formatPercent(record.confidence)}`
                        : record.engine}
                    </span>
                    <Link
                      to={`/report/${record.id}`}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-[#c9c2ff] hover:text-white"
                    >
                      View report
                      <ArrowUpRight className="h-3.5 w-3.5" />
                    </Link>
                  </div>
                </div>
              ))}
            </Stagger>
          )}
        </>
      )}
    </div>
  );
}
