import React, { useState } from 'react';
import { CalendarCheck2, CheckCircle2, MapPin } from 'lucide-react';
import type {
  HandoverPlan,
  LostFoundItem,
  MatchCandidate,
} from '../types/items.ts';
import { generateConfirmationCode } from '../services/matchingAgent.ts';
import {
  CAMPUS_PICKUP_DESKS,
  recommendDeskForItem,
} from '../data/pickupDesks.ts';
import { PickupMap } from './PickupMap.tsx';

interface HandoverPanelProps {
  match: MatchCandidate;
  lostItem: LostFoundItem;
  foundItem: LostFoundItem;
  onScheduleHandover: (matchId: string, plan: HandoverPlan) => void;
  onConfirmRecovered: (matchId: string) => void;
}

const DESK_LOCATIONS = CAMPUS_PICKUP_DESKS.map((desk) => desk.name);

const PICKUP_SLOTS = [
  'Today · 2:00 PM – 4:00 PM',
  'Today · 4:30 PM – 6:30 PM',
  'Tomorrow · 9:30 AM – 11:30 AM',
  'Tomorrow · 1:00 PM – 3:30 PM',
];

export const HandoverPanel: React.FC<HandoverPanelProps> = ({
  match,
  lostItem,
  foundItem,
  onScheduleHandover,
  onConfirmRecovered,
}) => {
  const recommendedDesk = recommendDeskForItem(foundItem);
  const [deskLocation, setDeskLocation] = useState(
    match.handoverPlan?.deskLocation || recommendedDesk.name
  );
  const [pickupWindow, setPickupWindow] = useState(
    match.handoverPlan?.pickupWindow || PICKUP_SLOTS[0]
  );

  const plan = match.handoverPlan;

  const handleSchedule = (e: React.FormEvent) => {
    e.preventDefault();
    onScheduleHandover(match.id, {
      deskLocation,
      pickupWindow,
      confirmationCode: generateConfirmationCode(match.id),
      scheduledAt: new Date().toISOString(),
    });
  };

  return (
    <div className="border-t border-slate-200 bg-slate-50/70 px-6 py-5">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h4 className="font-display text-sm font-bold text-slate-900">
            Secure Handover Coordination
          </h4>
          <p className="mt-0.5 text-xs text-slate-600">
            Owner ({lostItem.reporterName}) and Custodian ({foundItem.reporterName}) coordinate pickup using a verified handoff token.
          </p>
        </div>

        {plan && (
          <div className="flex items-center gap-3 rounded-lg border border-slate-200 bg-white px-4 py-2">
            <span className="text-xs font-medium text-slate-500">
              Handoff Code
            </span>
            <span className="font-mono text-sm font-bold tracking-wider text-blue-800 tabular-nums">
              {plan.confirmationCode}
            </span>
          </div>
        )}
      </div>

      {!plan ? (
        <form
          onSubmit={handleSchedule}
          className="mt-4 grid grid-cols-1 md:grid-cols-3 gap-4 items-end"
        >
          <div>
            <label
              htmlFor={`desk-${match.id}`}
              className="block text-xs font-medium text-slate-700 mb-1"
            >
              Campus Lost &amp; Found Desk
            </label>
            <select
              id={`desk-${match.id}`}
              value={deskLocation}
              onChange={(e) => setDeskLocation(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-blue-600 focus:outline-none"
            >
              {DESK_LOCATIONS.map((loc) => (
                <option key={loc} value={loc}>
                  {loc}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor={`slot-${match.id}`}
              className="block text-xs font-medium text-slate-700 mb-1"
            >
              Pickup Time Window
            </label>
            <select
              id={`slot-${match.id}`}
              value={pickupWindow}
              onChange={(e) => setPickupWindow(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-blue-600 focus:outline-none"
            >
              {PICKUP_SLOTS.map((slot) => (
                <option key={slot} value={slot}>
                  {slot}
                </option>
              ))}
            </select>
          </div>

          <button
            type="submit"
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800 transition-colors cursor-pointer"
          >
            <CalendarCheck2 className="h-4 w-4" aria-hidden="true" />
            Schedule Pickup &amp; Issue Code
          </button>
        </form>
      ) : (
        <div className="mt-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 rounded-lg border border-slate-200 bg-white px-4 py-3">
          <div className="space-y-1 text-xs text-slate-700">
            <div className="flex items-center gap-2 font-medium">
              <MapPin className="h-3.5 w-3.5 text-blue-700 shrink-0" aria-hidden="true" />
              <span>{plan.deskLocation}</span>
            </div>
            <p className="text-slate-600 pl-5">
              Window: <span className="font-medium text-slate-800">{plan.pickupWindow}</span>
            </p>
          </div>

          {match.status !== 'recovered' ? (
            <button
              type="button"
              onClick={() => onConfirmRecovered(match.id)}
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-emerald-700 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
              Confirm Item Recovered
            </button>
          ) : (
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
              <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
              Recovered &amp; Case Closed
            </span>
          )}
        </div>
      )}

      <PickupMap
        selectedDeskName={plan ? plan.deskLocation : deskLocation}
        onSelectDesk={!plan ? setDeskLocation : undefined}
        foundLocation={foundItem.location}
        foundZone={foundItem.campusZone}
        confirmationCode={plan?.confirmationCode}
        isScheduled={Boolean(plan)}
      />
    </div>
  );
};
