import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { Activity, FileSearch, Film, Image as ImageIcon, ShieldAlert, ShieldCheck } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { EmptyState, PageHeader, VerdictBadge } from '../components/ui';
import { Reveal, Stagger } from '../components/Reveal';
import { formatDate, formatPercent } from '../lib/utils';

export default function Dashboard() {
  const { records } = useApp();

  const stats = useMemo(() => {
    const total = records.length;
    const images = records.filter((r) => r.kind === 'image').length;
    const videos = records.filter((r) => r.kind === 'video').length;
    const files = records.filter((r) => r.kind === 'file').length;
    const flagged = records.filter(
      (r) => r.verdict === 'AI_GENERATED' || r.verdict === 'SUSPICIOUS'
    ).length;
    const avgConfidence =
      total > 0
        ? records.reduce((acc, r) => acc + (r.confidence ?? 0), 0) / total
        : 0;
    return { total, images, videos, files, flagged, avgConfidence };
  }, [records]);

  return (
    <div className="mx-auto max-w-[1320px] px-4 pb-24 pt-28 sm:px-6 lg:px-8">
      <PageHeader
        eyebrow="Overview"
        title="Forensics dashboard"
        description="Live summary of your on-device media authenticity and static file inspection activity."
      >
        <Link to="/detect" className="btn btn-primary btn-sm">
          New Scan
        </Link>
      </PageHeader>

      <Stagger className="mb-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="glass rounded-[1.5rem] p-5">
          <div className="flex items-center justify-between text-xs text-white/55">
            <span>Total Scans</span>
            <Activity className="h-4 w-4 text-[#c9c2ff]" />
          </div>
          <p className="mt-3 text-3xl font-semibold text-white">{stats.total}</p>
          <p className="mt-1 text-xs text-white/45">
            {stats.images} images · {stats.videos} videos · {stats.files} files
          </p>
        </div>

        <div className="glass rounded-[1.5rem] p-5">
          <div className="flex items-center justify-between text-xs text-white/55">
            <span>Flagged / Synthetic</span>
            <ShieldAlert className="h-4 w-4 text-amber-300" />
          </div>
          <p className="mt-3 text-3xl font-semibold text-white">{stats.flagged}</p>
          <p className="mt-1 text-xs text-white/45">
            AI-generated or suspicious verdicts
          </p>
        </div>

        <div className="glass rounded-[1.5rem] p-5">
          <div className="flex items-center justify-between text-xs text-white/55">
            <span>Average Confidence</span>
            <ShieldCheck className="h-4 w-4 text-emerald-300" />
          </div>
          <p className="mt-3 text-3xl font-semibold text-white">
            {stats.total > 0 ? formatPercent(stats.avgConfidence) : '—'}
          </p>
          <p className="mt-1 text-xs text-white/45">Across all local heuristic runs</p>
        </div>

        <div className="glass rounded-[1.5rem] p-5">
          <div className="flex items-center justify-between text-xs text-white/55">
            <span>Quick Actions</span>
            <FileSearch className="h-4 w-4 text-[#93c5fd]" />
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            <Link to="/detect" className="btn btn-glass btn-sm">
              Media
            </Link>
            <Link to="/analyze" className="btn btn-glass btn-sm">
              Static File
            </Link>
          </div>
        </div>
      </Stagger>

      <Reveal>
        <div className="glass rounded-[2rem] p-6">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-lg font-semibold text-white">Recent activity</h2>
            <Link to="/history" className="text-xs font-semibold text-[#c9c2ff] hover:text-white">
              View all
            </Link>
          </div>

          {records.length === 0 ? (
            <EmptyState
              icon={ImageIcon}
              title="No recent scans"
              description="Your recent image, video, and file inspections will appear here."
            >
              <Link to="/detect" className="btn btn-primary btn-sm">
                Start scanning
              </Link>
            </EmptyState>
          ) : (
            <div className="divide-y divide-white/10">
              {records.slice(0, 6).map((record) => (
                <Link
                  key={record.id}
                  to={`/report/${record.id}`}
                  className="flex flex-col gap-2 py-3.5 transition hover:bg-white/[0.02] sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    {record.kind === 'video' ? (
                      <Film className="h-4 w-4 shrink-0 text-[#93c5fd]" />
                    ) : record.kind === 'file' ? (
                      <FileSearch className="h-4 w-4 shrink-0 text-emerald-300" />
                    ) : (
                      <ImageIcon className="h-4 w-4 shrink-0 text-[#c9c2ff]" />
                    )}
                    <span className="truncate text-sm font-medium text-white">
                      {record.filename}
                    </span>
                  </div>
                  <div className="flex items-center gap-3">
                    <VerdictBadge verdict={record.verdict} />
                    <span className="text-xs text-white/45">
                      {formatDate(record.createdAt)}
                    </span>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>
      </Reveal>
    </div>
  );
}
