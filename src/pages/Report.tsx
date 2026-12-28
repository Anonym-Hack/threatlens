import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, ShieldCheck } from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  EmptyState,
  Gauge,
  IndicatorList,
  ModeBadge,
  PageHeader,
  ProbabilitySplit,
  VerdictBadge,
} from '../components/ui';
import { Reveal } from '../components/Reveal';
import { formatBytes, formatDate, formatPercent } from '../lib/utils';

export default function Report() {
  const { id } = useParams<{ id: string }>();
  const { records } = useApp();

  const record = records.find((r) => r.id === id);

  if (!record) {
    return (
      <div className="mx-auto max-w-[1100px] px-4 pb-24 pt-28 sm:px-6 lg:px-8">
        <EmptyState
          icon={ShieldCheck}
          title="Report not found"
          description="This scan may have been cleared from local history."
        >
          <Link to="/history" className="btn btn-primary">
            Back to History
          </Link>
        </EmptyState>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-[1100px] px-4 pb-24 pt-28 sm:px-6 lg:px-8">
      <div className="mb-6">
        <Link
          to="/history"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-white/60 hover:text-white"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to History
        </Link>
      </div>

      <PageHeader
        eyebrow="Forensic Report"
        title={record.filename}
        description={`${formatBytes(record.size)} · ${record.mimeType || record.kind} · ${formatDate(record.createdAt)}`}
      >
        <div className="flex items-center gap-2">
          <VerdictBadge verdict={record.verdict} />
          <ModeBadge mode={record.mode} />
        </div>
      </PageHeader>

      <div className="grid gap-6 lg:grid-cols-3">
        <Reveal className="lg:col-span-2 space-y-6">
          {record.thumbnail && (
            <div className="glass overflow-hidden rounded-[2rem] p-3">
              <img
                src={record.thumbnail}
                alt={record.filename}
                className="max-h-[420px] w-full rounded-[1.4rem] object-contain bg-black/40"
              />
            </div>
          )}

          <div className="glass rounded-[2rem] p-6">
            <h2 className="mb-3 text-base font-semibold text-white">Explanation</h2>
            <p className="text-sm leading-relaxed text-white/70">{record.explanation}</p>
          </div>

          <div className="glass rounded-[2rem] p-6">
            <h2 className="mb-4 text-base font-semibold text-white">Signal Indicators</h2>
            <IndicatorList indicators={record.indicators} />
          </div>
        </Reveal>

        <Reveal delay={0.08} className="space-y-6">
          {typeof record.confidence === 'number' && (
            <div className="glass flex flex-col items-center rounded-[2rem] p-6">
              <Gauge
                value={record.confidence}
                label={record.label}
              />
              {typeof record.aiProbability === 'number' &&
                typeof record.realProbability === 'number' && (
                  <div className="mt-6 w-full">
                    <ProbabilitySplit
                      aiProbability={record.aiProbability}
                      realProbability={record.realProbability}
                    />
                  </div>
                )}
            </div>
          )}

          <div className="glass rounded-[2rem] p-6">
            <h2 className="mb-4 text-base font-semibold text-white">Metadata</h2>
            <dl className="space-y-2.5 text-xs">
              <div className="flex justify-between gap-4">
                <dt className="text-white/45">Engine</dt>
                <dd className="text-right text-white/85">{record.engine}</dd>
              </div>
              {record.sha256 && (
                <div className="flex justify-between gap-4">
                  <dt className="text-white/45">SHA-256</dt>
                  <dd className="truncate font-mono text-white/85" title={record.sha256}>
                    {record.sha256.slice(0, 16)}…
                  </dd>
                </div>
              )}
              {typeof record.framesAnalyzed === 'number' && (
                <div className="flex justify-between gap-4">
                  <dt className="text-white/45">Frames analyzed</dt>
                  <dd className="text-white/85">{record.framesAnalyzed}</dd>
                </div>
              )}
              {record.temporalConsistency && (
                <div className="flex justify-between gap-4">
                  <dt className="text-white/45">Temporal agreement</dt>
                  <dd className="text-white/85">{record.temporalConsistency}</dd>
                </div>
              )}
              {typeof record.confidence === 'number' && (
                <div className="flex justify-between gap-4">
                  <dt className="text-white/45">Confidence</dt>
                  <dd className="text-white/85">{formatPercent(record.confidence)}</dd>
                </div>
              )}
            </dl>
          </div>
        </Reveal>
      </div>
    </div>
  );
}
