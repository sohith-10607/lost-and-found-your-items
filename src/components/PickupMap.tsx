import React, { useState } from 'react';
import { Clock, Compass, ExternalLink, MapPin, Navigation } from 'lucide-react';
import {
  CAMPUS_PICKUP_DESKS,
  estimateWalkMinutes,
  getDeskByName,
  getZoneCoordinates,
} from '../data/pickupDesks.ts';

interface PickupMapProps {
  selectedDeskName: string;
  onSelectDesk?: (deskName: string) => void;
  foundLocation: string;
  foundZone: string;
  confirmationCode?: string;
  isScheduled: boolean;
}

export const PickupMap: React.FC<PickupMapProps> = ({
  selectedDeskName,
  onSelectDesk,
  foundLocation,
  foundZone,
  confirmationCode,
  isScheduled,
}) => {
  const [mapMode, setMapMode] = useState<'campus' | 'street'>('campus');

  const selectedDesk = getDeskByName(selectedDeskName);
  const foundCoords = getZoneCoordinates(foundZone);
  const walkMinutes = estimateWalkMinutes(
    foundCoords.x,
    foundCoords.y,
    selectedDesk.mapX,
    selectedDesk.mapY
  );

  const googleMapsUrl = `https://www.google.com/maps/search/?api=1&query=${selectedDesk.lat},${selectedDesk.lng}`;
  const osmEmbedUrl = `https://www.openstreetmap.org/export/embed.html?bbox=${(
    selectedDesk.lng - 0.0045
  ).toFixed(5)}%2C${(selectedDesk.lat - 0.0028).toFixed(5)}%2C${(
    selectedDesk.lng + 0.0045
  ).toFixed(5)}%2C${(selectedDesk.lat + 0.0028).toFixed(
    5
  )}&layer=mapnik&marker=${selectedDesk.lat}%2C${selectedDesk.lng}`;

  return (
    <div className="mt-4 overflow-hidden rounded-xl border border-slate-200 bg-white">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-slate-50 px-4 py-2.5">
        <div className="flex items-center gap-2">
          <Navigation className="h-4 w-4 text-blue-700 shrink-0" aria-hidden="true" />
          <div>
            <h5 className="text-xs font-bold text-slate-900">
              Item Pickup Map &amp; Desk Directions
            </h5>
            <p className="text-[11px] text-slate-500">
              {isScheduled
                ? 'Follow the highlighted route to collect your verified item.'
                : 'Click any desk pin on the map to choose your pickup location.'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <div
            role="group"
            aria-label="Map view mode"
            className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5 text-[11px]"
          >
            <button
              type="button"
              onClick={() => setMapMode('campus')}
              className={`rounded-md px-2.5 py-1 font-medium transition-colors cursor-pointer ${
                mapMode === 'campus'
                  ? 'bg-blue-700 text-white'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Campus Map
            </button>
            <button
              type="button"
              onClick={() => setMapMode('street')}
              className={`rounded-md px-2.5 py-1 font-medium transition-colors cursor-pointer ${
                mapMode === 'street'
                  ? 'bg-blue-700 text-white'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Street Map
            </button>
          </div>

          <a
            href={googleMapsUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-blue-700 hover:bg-blue-50 transition-colors"
          >
            <span>Directions</span>
            <ExternalLink className="h-3 w-3" aria-hidden="true" />
          </a>
        </div>
      </div>

      {mapMode === 'campus' ? (
        <div className="relative bg-slate-100/60 p-3">
          <svg
            viewBox="0 0 600 290"
            role="img"
            aria-label={`Campus pickup map showing ${selectedDesk.name} and found location ${foundLocation}`}
            className="h-56 w-full rounded-lg border border-slate-200 bg-[#F8FAFC]"
          >
            {/* Subtle campus lawns and quads */}
            <rect x="35" y="35" width="160" height="175" rx="14" fill="#ECFDF5" stroke="#D1FAE5" />
            <rect x="215" y="105" width="165" height="125" rx="14" fill="#ECFDF5" stroke="#D1FAE5" />
            <rect x="405" y="105" width="155" height="155" rx="14" fill="#EFF6FF" stroke="#DBEAFE" />

            {/* Campus walkways & roads */}
            <path
              d="M 40 155 L 560 155 M 280 25 L 280 270 M 135 240 L 280 220 L 450 220 M 245 80 L 430 165"
              stroke="#E2E8F0"
              strokeWidth="8"
              strokeLinecap="round"
              fill="none"
            />
            <path
              d="M 40 155 L 560 155 M 280 25 L 280 270"
              stroke="#CBD5E1"
              strokeWidth="2"
              strokeDasharray="6 6"
              fill="none"
            />

            {/* Zone labels */}
            <text x="52" y="55" fontSize="10" fontWeight="600" fill="#64748B">
              West Residence Halls
            </text>
            <text x="52" y="262" fontSize="10" fontWeight="600" fill="#64748B">
              Transit &amp; Parking Hub
            </text>
            <text x="315" y="45" fontSize="10" fontWeight="600" fill="#64748B">
              North Campus
            </text>
            <text x="225" y="218" fontSize="10" fontWeight="600" fill="#64748B">
              Central Quad
            </text>
            <text x="478" y="124" fontSize="10" fontWeight="600" fill="#64748B">
              East Campus
            </text>
            <text x="415" y="274" fontSize="10" fontWeight="600" fill="#64748B">
              South Athletics
            </text>

            {/* Walking route from Found Zone to Selected Pickup Desk */}
            <path
              d={`M ${foundCoords.x} ${foundCoords.y} Q ${(foundCoords.x + selectedDesk.mapX) / 2} ${
                Math.min(foundCoords.y, selectedDesk.mapY) - 24
              } ${selectedDesk.mapX} ${selectedDesk.mapY}`}
              stroke="#2563EB"
              strokeWidth="3"
              strokeDasharray="6 4"
              fill="none"
            />

            {/* Found item zone indicator */}
            <g transform={`translate(${foundCoords.x}, ${foundCoords.y})`}>
              <circle r="11" fill="#FEF3C7" stroke="#D97706" strokeWidth="2" />
              <circle r="4" fill="#D97706" />
              <rect
                x="-36"
                y="14"
                width="72"
                height="16"
                rx="4"
                fill="#FFFBEB"
                stroke="#F59E0B"
              />
              <text
                x="0"
                y="25"
                textAnchor="middle"
                fontSize="9"
                fontWeight="700"
                fill="#92400E"
              >
                Found Area
              </text>
            </g>

            {/* Campus Pickup Desks */}
            {CAMPUS_PICKUP_DESKS.map((desk) => {
              const isSelected = desk.id === selectedDesk.id;
              const isInteractive = !isScheduled && Boolean(onSelectDesk);
              return (
                <g
                  key={desk.id}
                  transform={`translate(${desk.mapX}, ${desk.mapY})`}
                  onClick={() => {
                    if (isInteractive && onSelectDesk) {
                      onSelectDesk(desk.name);
                    }
                  }}
                  role={isInteractive ? 'button' : undefined}
                  tabIndex={isInteractive ? 0 : undefined}
                  aria-label={`Pickup desk: ${desk.name}`}
                  onKeyDown={(e) => {
                    if (isInteractive && onSelectDesk && (e.key === 'Enter' || e.key === ' ')) {
                      e.preventDefault();
                      onSelectDesk(desk.name);
                    }
                  }}
                  className={isInteractive ? 'cursor-pointer' : 'cursor-default'}
                >
                  {isSelected && (
                    <circle
                      r="20"
                      fill="#2563EB"
                      fillOpacity="0.16"
                      stroke="#2563EB"
                      strokeWidth="1.5"
                    />
                  )}
                  <circle
                    r={isSelected ? 11 : 8}
                    fill={isSelected ? '#1D4ED8' : '#FFFFFF'}
                    stroke={isSelected ? '#FFFFFF' : '#475569'}
                    strokeWidth="2.5"
                  />
                  <circle
                    r="3.2"
                    fill={isSelected ? '#FFFFFF' : '#1D4ED8'}
                  />
                  <rect
                    x="-46"
                    y="-28"
                    width="92"
                    height="17"
                    rx="5"
                    fill={isSelected ? '#1E3A8A' : '#FFFFFF'}
                    stroke={isSelected ? '#1E3A8A' : '#CBD5E1'}
                  />
                  <text
                    x="0"
                    y="-16"
                    textAnchor="middle"
                    fontSize="9.5"
                    fontWeight="700"
                    fill={isSelected ? '#FFFFFF' : '#334155'}
                  >
                    {desk.shortName}
                  </text>
                </g>
              );
            })}
          </svg>

          <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-600 px-1">
            <div className="flex flex-wrap items-center gap-4">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-blue-700 inline-block" />
                Selected Pickup Desk
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-amber-500 inline-block" />
                Item Found Area ({foundZone})
              </span>
            </div>
            <span className="font-mono font-semibold text-blue-800">
              ~{walkMinutes} min walk from {foundZone}
            </span>
          </div>
        </div>
      ) : (
        <div className="bg-slate-100 p-3">
          <iframe
            title={`Street map for ${selectedDesk.name}`}
            src={osmEmbedUrl}
            className="h-56 w-full rounded-lg border border-slate-200 bg-white"
            loading="lazy"
          />
          <p className="mt-1.5 text-[11px] text-slate-500">
            Showing street coordinates ({selectedDesk.lat.toFixed(4)}, {selectedDesk.lng.toFixed(4)}) for {selectedDesk.shortName}.
          </p>
        </div>
      )}

      {/* Selected Desk Details Strip */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3 border-t border-slate-200 bg-slate-50/60 px-4 py-3 text-xs">
        <div className="flex items-start gap-2">
          <MapPin className="h-4 w-4 text-blue-700 shrink-0 mt-0.5" aria-hidden="true" />
          <div>
            <p className="font-semibold text-slate-900">{selectedDesk.name}</p>
            <p className="text-[11px] text-slate-600 mt-0.5">{selectedDesk.buildingHint}</p>
          </div>
        </div>

        <div className="flex items-start gap-2">
          <Clock className="h-4 w-4 text-slate-500 shrink-0 mt-0.5" aria-hidden="true" />
          <div>
            <p className="font-semibold text-slate-800">Desk Hours</p>
            <p className="text-[11px] text-slate-600 mt-0.5">{selectedDesk.hours}</p>
          </div>
        </div>

        <div className="flex items-start gap-2">
          <Compass className="h-4 w-4 text-emerald-700 shrink-0 mt-0.5" aria-hidden="true" />
          <div>
            <p className="font-semibold text-slate-800">
              {confirmationCode ? `Bring Code ${confirmationCode}` : 'Pickup Verification'}
            </p>
            <p className="text-[11px] text-slate-600 mt-0.5">
              {confirmationCode
                ? `Present ${confirmationCode} & photo ID at ${selectedDesk.shortName}.`
                : `Found at ${foundLocation} (${foundZone}). Schedule to generate code.`}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
