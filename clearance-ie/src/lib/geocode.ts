import type { PlaceResult } from './types'

const NOMINATIM = 'https://nominatim.openstreetmap.org/search'

export async function searchPlaces(query: string): Promise<PlaceResult[]> {
  const q = query.trim()
  if (q.length < 2) return []

  const params = new URLSearchParams({
    q,
    format: 'json',
    addressdetails: '0',
    limit: '6',
    countrycodes: 'ie',
    viewbox: '-6.55,53.55,-6.05,53.15',
    bounded: '0',
  })

  const res = await fetch(`${NOMINATIM}?${params}`, {
    headers: {
      Accept: 'application/json',
    },
  })
  if (!res.ok) throw new Error('Place search failed')
  const data = (await res.json()) as Array<{
    display_name: string
    lat: string
    lon: string
  }>

  return data.map((item) => ({
    label: item.display_name,
    lat: Number(item.lat),
    lon: Number(item.lon),
  }))
}
