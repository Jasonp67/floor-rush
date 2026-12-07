import type { VehicleProfile } from './types'

/** Typical Irish rigid HGVs — height is adjustable; weight drives Valhalla truck costing. */
export const VEHICLE_PRESETS: VehicleProfile[] = [
  {
    id: '12t',
    label: '12 tonne',
    description: 'Rigid box / curtainsider — common regional deliveries',
    heightM: 3.8,
    weightT: 12,
    lengthM: 8.5,
    widthM: 2.55,
  },
  {
    id: '18t',
    label: '18 tonne',
    description: 'Heavier rigid — watch Dublin rail bridges closely',
    heightM: 4.0,
    weightT: 18,
    lengthM: 10,
    widthM: 2.55,
  },
  {
    id: 'custom',
    label: 'Custom',
    description: 'Set exact height and weight for your fleet',
    heightM: 4.0,
    weightT: 18,
    lengthM: 12,
    widthM: 2.55,
  },
]

export const NATIONAL_MAX_HEIGHT_M = 4.65

export function clonePreset(id: VehicleProfile['id']): VehicleProfile {
  const base = VEHICLE_PRESETS.find((p) => p.id === id) ?? VEHICLE_PRESETS[1]
  return { ...base }
}
