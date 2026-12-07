export type VehiclePresetId = '12t' | '18t' | 'custom'

export interface VehicleProfile {
  id: VehiclePresetId
  label: string
  description: string
  heightM: number
  weightT: number
  lengthM: number
  widthM: number
}

export interface BridgeRestriction {
  id: string
  lat: number
  lon: number
  heightM: number | null
  name?: string
  highway?: string
  barrier?: string
  raw?: string
}

export interface LatLng {
  lat: number
  lon: number
}

export interface PlaceResult {
  label: string
  lat: number
  lon: number
}

export interface RouteManeuver {
  instruction: string
  streetNames?: string[]
  lengthKm: number
  timeSec: number
  type: number
}

export interface TruckRoute {
  coordinates: [number, number][]
  distanceKm: number
  timeSec: number
  maneuvers: RouteManeuver[]
  summary: string
}

export type ClearanceStatus = 'blocked' | 'tight' | 'clear' | 'unknown'
