import type { LatLng } from './types'

const IRELAND = {
  minLat: 51.3,
  maxLat: 55.5,
  minLon: -10.7,
  maxLon: -5.3,
}

export function isInIreland(point: LatLng): boolean {
  return (
    point.lat >= IRELAND.minLat &&
    point.lat <= IRELAND.maxLat &&
    point.lon >= IRELAND.minLon &&
    point.lon <= IRELAND.maxLon
  )
}

export function getCurrentPosition(): Promise<LatLng> {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) {
      reject(new Error('Location is not available on this phone.'))
      return
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        resolve({
          lat: pos.coords.latitude,
          lon: pos.coords.longitude,
        })
      },
      (err) => {
        if (err.code === err.PERMISSION_DENIED) {
          reject(new Error('Allow location access to use GPS start.'))
        } else if (err.code === err.TIMEOUT) {
          reject(new Error('Could not get a GPS fix — try again outside.'))
        } else {
          reject(new Error('Could not read your location.'))
        }
      },
      {
        enableHighAccuracy: true,
        timeout: 15000,
        maximumAge: 10000,
      },
    )
  })
}
