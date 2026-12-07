import type { BridgeRestriction, ClearanceStatus, LatLng, TruckRoute } from './types'

interface CompactBridge {
  id: string
  lat: number
  lon: number
  h?: number
  n?: string
  hw?: string
  br?: string
  r?: string
}

interface BridgesFile {
  bridges: CompactBridge[]
}

let cache: BridgeRestriction[] | null = null

export async function loadBridges(): Promise<BridgeRestriction[]> {
  if (cache) return cache
  const res = await fetch('/bridges-ireland.json')
  if (!res.ok) throw new Error('Could not load bridge height data')
  const data = (await res.json()) as BridgesFile
  cache = data.bridges.map((b) => ({
    id: b.id,
    lat: b.lat,
    lon: b.lon,
    heightM: b.h ?? null,
    name: b.n,
    highway: b.hw,
    barrier: b.br,
    raw: b.r,
  }))
  return cache
}

export function clearanceStatus(
  bridge: BridgeRestriction,
  vehicleHeightM: number,
): ClearanceStatus {
  if (bridge.heightM == null) return 'unknown'
  if (bridge.heightM < vehicleHeightM) return 'blocked'
  if (bridge.heightM < vehicleHeightM + 0.3) return 'tight'
  return 'clear'
}

function haversineM(a: LatLng, b: LatLng): number {
  const R = 6371000
  const toRad = (d: number) => (d * Math.PI) / 180
  const dLat = toRad(b.lat - a.lat)
  const dLon = toRad(b.lon - a.lon)
  const lat1 = toRad(a.lat)
  const lat2 = toRad(b.lat)
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) ** 2
  return 2 * R * Math.asin(Math.sqrt(h))
}

/** Bridges within `radiusM` of any route coordinate. */
export function bridgesNearRoute(
  bridges: BridgeRestriction[],
  route: TruckRoute,
  radiusM = 35,
): BridgeRestriction[] {
  const hits: BridgeRestriction[] = []
  for (const bridge of bridges) {
    for (const [lat, lon] of route.coordinates) {
      if (haversineM(bridge, { lat, lon }) <= radiusM) {
        hits.push(bridge)
        break
      }
    }
  }
  return hits
}

export function formatHeight(metres: number | null | undefined): string {
  if (metres == null || Number.isNaN(metres)) return 'Unknown'
  return `${metres.toFixed(2)} m`
}

export function bridgeLabel(bridge: BridgeRestriction): string {
  if (bridge.name) return bridge.name
  if (bridge.barrier === 'height_restrictor') return 'Height barrier'
  if (bridge.highway === 'motorway' || bridge.highway === 'motorway_link') {
    return 'Motorway underpass'
  }
  if (bridge.highway === 'trunk' || bridge.highway === 'trunk_link') {
    return 'National road underpass'
  }
  if (bridge.highway === 'primary' || bridge.highway === 'secondary') {
    return 'Main road underpass'
  }
  if (bridge.highway === 'service') return 'Service road restriction'
  if (bridge.highway) return 'Road height restriction'
  return 'Height restriction'
}

/** Prefer road/rail underpasses over car-park barriers when clustering the map. */
export function isRoadRelevant(bridge: BridgeRestriction): boolean {
  if (bridge.barrier === 'height_restrictor' && (bridge.heightM ?? 99) < 2.2) {
    return false
  }
  if (bridge.highway === 'service' && (bridge.heightM ?? 99) < 2.2) {
    return false
  }
  return true
}
