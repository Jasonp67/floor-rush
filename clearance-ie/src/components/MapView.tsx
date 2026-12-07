import { useEffect, useMemo } from 'react'
import {
  CircleMarker,
  MapContainer,
  Marker,
  Polyline,
  Popup,
  TileLayer,
  useMap,
} from 'react-leaflet'
import L from 'leaflet'
import {
  bridgeLabel,
  clearanceStatus,
  formatHeight,
  isRoadRelevant,
} from '../lib/bridges'
import type {
  BridgeRestriction,
  LatLng,
  TruckRoute,
  VehicleProfile,
} from '../lib/types'

const DUBLIN: [number, number] = [53.3498, -6.2603]

const fromIcon = L.divIcon({
  className: 'pin pin-from',
  html: '<span></span>',
  iconSize: [18, 18],
  iconAnchor: [9, 9],
})

const toIcon = L.divIcon({
  className: 'pin pin-to',
  html: '<span></span>',
  iconSize: [18, 18],
  iconAnchor: [9, 9],
})

function FitRoute({
  route,
  from,
  to,
}: {
  route: TruckRoute | null
  from: LatLng | null
  to: LatLng | null
}) {
  const map = useMap()
  useEffect(() => {
    const pts: [number, number][] = []
    if (route?.coordinates.length) pts.push(...route.coordinates)
    if (from) pts.push([from.lat, from.lon])
    if (to) pts.push([to.lat, to.lon])
    const wide = window.matchMedia('(min-width: 860px)').matches
    if (pts.length >= 2) {
      map.fitBounds(L.latLngBounds(pts), {
        paddingTopLeft: wide ? [440, 72] : [24, 96],
        paddingBottomRight: wide ? [72, 56] : [24, 180],
        maxZoom: 14,
      })
    } else if (pts.length === 1) {
      map.setView(pts[0], 13)
    }
  }, [map, route, from, to])
  return null
}

interface Props {
  bridges: BridgeRestriction[]
  vehicle: VehicleProfile
  from: LatLng | null
  to: LatLng | null
  route: TruckRoute | null
  carRoute: TruckRoute | null
  focusBridgeId: string | null
  showCarParks: boolean
}

export function MapView({
  bridges,
  vehicle,
  from,
  to,
  route,
  carRoute,
  focusBridgeId,
  showCarParks,
}: Props) {
  const visible = useMemo(() => {
    return bridges.filter((b) => {
      if (!showCarParks && !isRoadRelevant(b)) return false
      const status = clearanceStatus(b, vehicle.heightM)
      // Keep the map readable: hazards and unknowns only
      return status !== 'clear'
    })
  }, [bridges, showCarParks, vehicle.heightM])

  const colorFor = (bridge: BridgeRestriction) => {
    const status = clearanceStatus(bridge, vehicle.heightM)
    if (status === 'blocked') return '#c2410c'
    if (status === 'tight') return '#d97706'
    if (status === 'unknown') return '#64748b'
    return '#0f766e'
  }

  return (
    <MapContainer
      center={DUBLIN}
      zoom={12}
      className="map"
      zoomControl={false}
      attributionControl
    >
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
        url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
        maxZoom={19}
      />
      <FitRoute route={route} from={from} to={to} />

      {carRoute ? (
        <Polyline
          positions={carRoute.coordinates}
          pathOptions={{
            color: '#94a3b8',
            weight: 4,
            opacity: 0.55,
            dashArray: '6 10',
          }}
        />
      ) : null}

      {route ? (
        <Polyline
          positions={route.coordinates}
          pathOptions={{ color: '#0e7490', weight: 6, opacity: 0.92 }}
          className="route-line"
        />
      ) : null}

      {visible.map((bridge) => {
        const status = clearanceStatus(bridge, vehicle.heightM)
        const focused = bridge.id === focusBridgeId
        return (
          <CircleMarker
            key={bridge.id}
            center={[bridge.lat, bridge.lon]}
            radius={focused ? 10 : status === 'blocked' ? 7 : 5}
            pathOptions={{
              color: '#fff',
              weight: focused ? 2.5 : 1,
              fillColor: colorFor(bridge),
              fillOpacity: status === 'clear' ? 0.35 : 0.9,
            }}
          >
            <Popup>
              <strong>{bridgeLabel(bridge)}</strong>
              <br />
              Clearance: {formatHeight(bridge.heightM)}
              <br />
              Your vehicle: {vehicle.heightM.toFixed(2)} m
              <br />
              <em>
                {status === 'blocked'
                  ? 'Too low — do not use'
                  : status === 'tight'
                    ? 'Tight margin — proceed with caution'
                    : status === 'unknown'
                      ? 'Height not recorded — verify on site'
                      : 'OK for this height'}
              </em>
            </Popup>
          </CircleMarker>
        )
      })}

      {from ? <Marker position={[from.lat, from.lon]} icon={fromIcon} /> : null}
      {to ? <Marker position={[to.lat, to.lon]} icon={toIcon} /> : null}
    </MapContainer>
  )
}
