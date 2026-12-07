import { decodePolyline } from './polyline'
import type { LatLng, RouteManeuver, TruckRoute, VehicleProfile } from './types'

const VALHALLA_URLS = [
  'https://valhalla1.openstreetmap.de/route',
]

interface ValhallaManeuver {
  type: number
  instruction: string
  street_names?: string[]
  length: number
  time: number
}

interface ValhallaResponse {
  trip?: {
    legs: Array<{
      shape: string
      maneuvers: ValhallaManeuver[]
      summary: { length: number; time: number }
    }>
    summary: { length: number; time: number }
  }
  error?: string
  error_code?: number
}

export async function routeTruck(
  from: LatLng,
  to: LatLng,
  vehicle: VehicleProfile,
): Promise<TruckRoute> {
  const body = {
    locations: [
      { lat: from.lat, lon: from.lon },
      { lat: to.lat, lon: to.lon },
    ],
    costing: 'truck',
    costing_options: {
      truck: {
        height: vehicle.heightM,
        width: vehicle.widthM,
        length: vehicle.lengthM,
        weight: vehicle.weightT,
        axle_load: Math.min(10, vehicle.weightT / 2),
        hazmat: false,
        // Prefer roads that allow HGVs when tagged
        use_highways: 0.5,
        use_tolls: 0.5,
        use_tracks: 0,
      },
    },
    directions_options: {
      units: 'kilometers',
      language: 'en-US',
    },
  }

  let lastError = 'Routing failed'
  for (const url of VALHALLA_URLS) {
    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      })
      const data = (await res.json()) as ValhallaResponse
      if (!res.ok || !data.trip) {
        lastError = data.error || `Routing error (${res.status})`
        continue
      }

      const coordinates: [number, number][] = []
      const maneuvers: RouteManeuver[] = []
      for (const leg of data.trip.legs) {
        coordinates.push(...decodePolyline(leg.shape, 6))
        for (const m of leg.maneuvers) {
          maneuvers.push({
            instruction: m.instruction,
            streetNames: m.street_names,
            lengthKm: m.length,
            timeSec: m.time,
            type: m.type,
          })
        }
      }

      const distanceKm = data.trip.summary.length
      const timeSec = data.trip.summary.time
      const mins = Math.round(timeSec / 60)
      const summary = `${distanceKm.toFixed(1)} km · about ${mins} min`

      return { coordinates, distanceKm, timeSec, maneuvers, summary }
    } catch (err) {
      lastError = err instanceof Error ? err.message : 'Network error'
    }
  }

  throw new Error(lastError)
}

/** Compare a car route vs truck route length to show how much height avoidance costs. */
export async function routeCar(from: LatLng, to: LatLng): Promise<TruckRoute | null> {
  try {
    const res = await fetch(VALHALLA_URLS[0], {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        locations: [
          { lat: from.lat, lon: from.lon },
          { lat: to.lat, lon: to.lon },
        ],
        costing: 'auto',
        directions_options: { units: 'kilometers' },
      }),
    })
    const data = (await res.json()) as ValhallaResponse
    if (!data.trip) return null
    const coordinates: [number, number][] = []
    for (const leg of data.trip.legs) {
      coordinates.push(...decodePolyline(leg.shape, 6))
    }
    return {
      coordinates,
      distanceKm: data.trip.summary.length,
      timeSec: data.trip.summary.time,
      maneuvers: [],
      summary: `${data.trip.summary.length.toFixed(1)} km`,
    }
  } catch {
    return null
  }
}
