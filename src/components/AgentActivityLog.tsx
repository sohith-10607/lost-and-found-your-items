import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Cpu,
} from 'lucide-react';
import type { AgentRole, AgentTraceEntry } from '../types/items.ts';
import { AGENT_PIPELINE_ROLES } from '../types/items.ts';

interface AgentActivityLogProps {
  traceEntries: AgentTraceEntry[];
  activeEngine: 'gemini-2.5-flash' | 'local-heuristic';
}

export const AgentActivityLog: React.FC<AgentActivityLogProps> = ({
  traceEntries,
  activeEngine,
}) => {
  const [isExpanded, setIsExpanded] = useState(true);

  const latestByRole = useMemo(() => {
    const map = new Map<AgentRole, AgentTraceEntry>();
    for (const entry of traceEntries) {
      if (!map.has(entry.agent)) {
        map.set(entry.agent, entry);
      }
    }
    return map;
  }, [traceEntries]);

  const isLiveAi = activeEngine === 'gemini-2.5-flash';

  return (
    <section
      aria-labelledby="agent-log-heading"
      className="overflow-hidden rounded-xl border border-slate-200 bg-white"
    >
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 px-5 py-3.5 bg-slate-50/70">
        <div className="flex flex-wrap items-center gap-3 min-w-0">
          <div className="flex items-center gap-2">
            <Cpu className="h-4 w-4 text-blue-700 shrink-0" aria-hidden="true" />
            <h3
              id="agent-log-heading"
              className="font-display text-sm font-bold text-slate-900"
            >
              Autonomous Agent Activity Log
            </h3>
          </div>

          <span
            className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold whitespace-nowrap shrink-0 ${
              isLiveAi
                ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                : 'border-amber-200 bg-amber-50 text-amber-800'
            }`}
          >
            {isLiveAi ? 'Gemini 2.5 Flash Live AI' : 'Local Fallback Mode'}
          </span>
        </div>

        <button
          type="button"
          aria-expanded={isExpanded}
          aria-controls="agent-activity-log-body"
          onClick={() => setIsExpanded((prev) => !prev)}
          className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 hover:text-slate-900 whitespace-nowrap shrink-0 cursor-pointer self-start sm:self-auto"
        >
          <span className="font-mono tabular-nums text-slate-500">
            {traceEntries.length} event{traceEntries.length === 1 ? '' : 's'}
          </span>
          <span>{isExpanded ? 'Collapse Trace' : 'Expand Trace'}</span>
          {isExpanded ? (
            <ChevronUp className="h-4 w-4 text-slate-500" aria-hidden="true" />
          ) : (
            <ChevronDown className="h-4 w-4 text-slate-500" aria-hidden="true" />
          )}
        </button>
      </div>

      {isExpanded && (
        <div
          id="agent-activity-log-body"
          className="border-t border-slate-200 px-5 py-4 space-y-4"
        >
          {/* 4-Stage Multi-Agent Pipeline */}
          <ol
            aria-label="Multi-agent execution pipeline"
            className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3"
          >
            {AGENT_PIPELINE_ROLES.map((role, index) => {
              const latest = latestByRole.get(role);
              const isDone = Boolean(latest);

              return (
                <li
                  key={role}
                  className={`relative flex flex-col justify-between rounded-lg border p-3 ${
                    isDone
                      ? 'border-slate-200 bg-white'
                      : 'border-slate-200/70 bg-slate-50/60'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[11px] font-semibold tabular-nums text-slate-400">
                        0{index + 1}
                      </span>
                      <div className="flex items-center gap-1.5">
                        {isDone ? (
                          <CheckCircle2
                            className="h-3.5 w-3.5 text-emerald-600"
                            aria-hidden="true"
                          />
                        ) : (
                          <Clock
                            className="h-3.5 w-3.5 text-slate-400"
                            aria-hidden="true"
                          />
                        )}
                        <span
                          className={`text-[11px] font-semibold ${
                            isDone ? 'text-emerald-700' : 'text-slate-500'
                          }`}
                        >
                          {isDone ? 'Completed' : 'Standby'}
                        </span>
                      </div>
                    </div>

                    <div className="mt-1.5 flex items-center gap-1.5">
                      <p className="font-display text-xs font-bold text-slate-900">
                        {role}
                      </p>
                      {index < AGENT_PIPELINE_ROLES.length - 1 && (
                        <ArrowRight
                          className="hidden lg:inline h-3 w-3 text-slate-300 shrink-0"
                          aria-hidden="true"
                        />
                      )}
                    </div>

                    <p className="mt-1 text-xs text-slate-600 line-clamp-2">
                      {latest
                        ? latest.actionSummary
                        : role === 'Verification Question Generator'
                          ? 'Awaiting user click on Verify Ownership.'
                          : 'Waiting for next matching cycle.'}
                    </p>
                  </div>

                  {latest && (
                    <div className="mt-2 pt-2 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-500 font-mono tabular-nums">
                      <span>
                        {latest.durationMs !== undefined
                          ? `${latest.durationMs} ms`
                          : latest.engineUsed === 'gemini-2.5-flash'
                            ? 'Gemini'
                            : 'Local'}
                      </span>
                      <span>
                        {new Date(latest.timestamp).toLocaleTimeString([], {
                          hour: '2-digit',
                          minute: '2-digit',
                          second: '2-digit',
                        })}
                      </span>
                    </div>
                  )}
                </li>
              );
            })}
          </ol>

          {/* Compact Chronological Execution Trace */}
          {traceEntries.length > 0 && (
            <div className="border-t border-slate-100 pt-3">
              <p className="text-xs font-semibold text-slate-700 mb-2">
                Recent Agent Trace Events
              </p>
              <ul className="max-h-40 overflow-y-auto divide-y divide-slate-100 text-xs">
                {traceEntries.slice(0, 12).map((entry) => (
                  <li
                    key={entry.id}
                    className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1 py-1.5"
                  >
                    <div className="flex flex-wrap items-center gap-2 min-w-0">
                      <span className="font-semibold text-slate-800 whitespace-nowrap">
                        {entry.agent}
                      </span>
                      <span aria-hidden="true" className="text-slate-300">
                        ·
                      </span>
                      <span className="text-slate-600 truncate">
                        {entry.actionSummary}
                      </span>
                    </div>
                    <div className="flex items-center gap-2.5 font-mono text-[11px] tabular-nums text-slate-500 shrink-0">
                      <span>
                        {entry.engineUsed === 'gemini-2.5-flash'
                          ? 'gemini-2.5-flash'
                          : 'local-fallback'}
                      </span>
                      {entry.durationMs !== undefined && (
                        <span>{entry.durationMs}ms</span>
                      )}
                      <span>
                        {new Date(entry.timestamp).toLocaleTimeString([], {
                          hour: '2-digit',
                          minute: '2-digit',
                          second: '2-digit',
                        })}
                      </span>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </section>
  );
};
