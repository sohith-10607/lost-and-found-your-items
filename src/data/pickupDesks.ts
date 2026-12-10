import type { LostFoundItem } from '../types/items.ts';

export interface PickupDesk {
  id: string;
  name: string;
  shortName: string;
  campusZone: string;
  buildingHint: string;
  hours: string;
  mapX: number;
  mapY: number;
  lat: number;
  lng: number;
}

export const CAMPUS_PICKUP_DESKS: PickupDesk[] = [
  {
    id: 'desk-hub',
    name: 'HUB Student Union Lost & Found Desk (Main Floor)',
    shortName: 'HUB Desk',
    campusZone: 'East Campus',
    buildingHint: 'Main Floor Info Counter, beside the central staircase and cafe',
    hours: 'Mon–Fri 8:00 AM – 8:00 PM · Sat 10:00 AM – 5:00 PM',
    mapX: 430,
    mapY: 165,
    lat: 47.6553,
    lng: -122.305,
  },
  {
    id: 'desk-suzzallo',
    name: 'Suzzallo Library Circulation & Security Counter',
    shortName: 'Suzzallo Library',
    campusZone: 'Central Quad',
    buildingHint: 'Ground Lobby Circulation Counter, opposite Red Square entrance',
    hours: 'Daily 8:00 AM – 9:00 PM',
    mapX: 295,
    mapY: 150,
    lat: 47.6558,
    lng: -122.3079,
  },
  {
    id: 'desk-safety',
    name: 'Campus Safety & Dispatch Center (1st Ave Lobby)',
    shortName: 'Campus Safety',
    campusZone: 'North Campus',
    buildingHint: '1st Ave North Lobby Security Window (24/7 after-hours pickup)',
    hours: 'Open 24 hours · Photo ID required',
    mapX: 270,
    mapY: 65,
    lat: 47.6572,
    lng: -122.3095,
  },
  {
    id: 'desk-ima',
    name: 'IMA Recreation Equipment & Recovery Window',
    shortName: 'IMA Window',
    campusZone: 'South Athletics',
    buildingHint: 'Level 1 East Entrance Equipment & Recovery Counter',
    hours: 'Daily 7:00 AM – 9:30 PM',
    mapX: 475,
    mapY: 245,
    lat: 47.6534,
    lng: -122.3016,
  },
];

export const ZONE_MAP_COORDINATES: Record<
  string,
  { x: number; y: number; label: string }
> = {
  'North Campus': { x: 245, y: 80, label: 'North Campus' },
  'Central Quad': { x: 275, y: 168, label: 'Central Quad' },
  'East Campus': { x: 445, y: 145, label: 'East Campus' },
  'South Athletics': { x: 455, y: 230, label: 'South Athletics' },
  'West Residence Halls': { x: 115, y: 145, label: 'West Residence Halls' },
  'Transit & Parking Hub': { x: 135, y: 240, label: 'Transit & Parking Hub' },
};

export function getDeskByName(name: string): PickupDesk {
  return (
    CAMPUS_PICKUP_DESKS.find((desk) => desk.name === name) ??
    CAMPUS_PICKUP_DESKS[0]
  );
}

export function getZoneCoordinates(campusZone: string): {
  x: number;
  y: number;
  label: string;
} {
  return (
    ZONE_MAP_COORDINATES[campusZone] ?? ZONE_MAP_COORDINATES['Central Quad']
  );
}

export function recommendDeskForItem(
  foundItem: Pick<LostFoundItem, 'campusZone' | 'location'>
): PickupDesk {
  const loc = foundItem.location.toLowerCase();
  if (loc.includes('suzzallo') || loc.includes('library')) {
    return CAMPUS_PICKUP_DESKS[1];
  }
  if (loc.includes('ima') || loc.includes('gym') || loc.includes('bleacher')) {
    return CAMPUS_PICKUP_DESKS[3];
  }
  if (loc.includes('hub') || loc.includes('union') || loc.includes('cafe')) {
    return CAMPUS_PICKUP_DESKS[0];
  }
  if (loc.includes('kane') || loc.includes('safety') || loc.includes('dispatch')) {
    return CAMPUS_PICKUP_DESKS[2];
  }

  const byZone = CAMPUS_PICKUP_DESKS.find(
    (desk) => desk.campusZone === foundItem.campusZone
  );
  return byZone ?? CAMPUS_PICKUP_DESKS[1];
}

export function estimateWalkMinutes(
  fromX: number,
  fromY: number,
  toX: number,
  toY: number
): number {
  const distance = Math.hypot(toX - fromX, toY - fromY);
  if (distance < 35) return 2;
  return Math.max(2, Math.min(14, Math.round(distance / 32)));
}
