import React from 'react';
import { Check } from 'lucide-react';
import type { WorkflowStage } from '../types/items.ts';
import { WORKFLOW_STAGES } from '../types/items.ts';
import { getStageIndex } from '../services/matchingAgent.ts';

interface WorkflowTrackerProps {
  currentStage: WorkflowStage;
  compact?: boolean;
}

export const WorkflowTracker: React.FC<WorkflowTrackerProps> = ({
  currentStage,
  compact = false,
}) => {
  const activeIdx = getStageIndex(currentStage);

  return (
    <div aria-label={`Case workflow progress: ${currentStage}`}>
      <ol
        className={`grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 ${
          compact ? 'gap-2' : 'gap-3'
        }`}
      >
        {WORKFLOW_STAGES.map((stage, idx) => {
          const isCompleted = idx < activeIdx || currentStage === 'Recovered';
          const isCurrent = idx === activeIdx && currentStage !== 'Recovered';

          return (
            <li
              key={stage}
              className={`flex items-center gap-2 border-b-2 pb-2 transition-colors ${
                isCompleted
                  ? 'border-emerald-600 text-slate-900'
                  : isCurrent
                    ? 'border-blue-700 text-blue-800'
                    : 'border-slate-200 text-slate-400'
              }`}
            >
              <span
                className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] font-mono tabular-nums font-semibold ${
                  isCompleted
                    ? 'bg-emerald-600 text-white'
                    : isCurrent
                      ? 'bg-blue-700 text-white'
                      : 'bg-slate-100 text-slate-500'
                }`}
                aria-hidden="true"
              >
                {isCompleted ? <Check className="h-3 w-3" /> : idx + 1}
              </span>
              <span
                className={`text-xs font-medium truncate ${
                  isCurrent ? 'font-semibold' : ''
                }`}
              >
                {stage}
              </span>
            </li>
          );
        })}
      </ol>
    </div>
  );
};
