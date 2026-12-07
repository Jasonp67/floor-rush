import { useEffect, useMemo, useState, useTransition } from 'react'
import { MapView } from './components/MapView'
import { PlaceSearch } from './components/PlaceSearch'
import {
  bridgesNearRoute,
  bridgeLabel,
  clearanceStatus,
  formatHeight,
  isRoadRelevant,
  loadBridges,
} from './lib/bridges'
import { getCurrentPosition, isInIreland } from './lib/location'
import { routeCar, routeTruck } from './lib/routing'
import { clonePreset, NATIONAL_MAX_HEIGHT_M } from './lib/vehicles'
import type {
  BridgeRestriction,
  LatLng,
  PlaceResult,
  TruckRoute,
  VehicleProfile,
} from './lib/types'
import './App.css'

type SheetMode = 'peek' | 'half' | 'full'

function formatDuration(sec: number): string {
  const m = Math.round(sec / 60)
  if (m < 60) return `${m} min`
  const h = Math.floor(m / 60)
  return `${h} h ${m % 60} min`
}

function isStandalone(): boolean {
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    // iOS Safari
    ('standalone' in navigator &&
      Boolean((navigator as Navigator & { standalone?: boolean }).standalone))
  )
}

export default function App() {
  const [vehicle, setVehicle] = useState<VehicleProfile>(() => clonePreset('18t'))
  const [fromText, setFromText] = useState('')
  const [toText, setToText] = useState('')
  const [from, setFrom] = useState<LatLng | null>(null)
  const [to, setTo] = useState<LatLng | null>(null)
  const [bridges, setBridges] = useState<BridgeRestriction[]>([])
  const [loadError, setLoadError] = useState<string | null>(null)
  const [route, setRoute] = useState<TruckRoute | null>(null)
  const [carRoute, setCarRoute] = useState<TruckRoute | null>(null)
  const [routeError, setRouteError] = useState<string | null>(null)
  const [routing, setRouting] = useState(false)
  const [focusBridgeId, setFocusBridgeId] = useState<string | null>(null)
  const [showCarParks, setShowCarParks] = useState(false)
  const [sheet, setSheet] = useState<SheetMode>('half')
  const [locating, setLocating] = useState(false)
  const [locationError, setLocationError] = useState<string | null>(null)
  const [showInstall, setShowInstall] = useState(false)
  const [, startTransition] = useTransition()

  useEffect(() => {
    loadBridges()
      .then((data) => startTransition(() => setBridges(data)))
      .catch((err: Error) => setLoadError(err.message))
  }, [])

  useEffect(() => {
    if (isStandalone()) return
    const key = 'clearance-install-dismissed'
    if (sessionStorage.getItem(key)) return
    const t = window.setTimeout(() => setShowInstall(true), 1200)
    return () => window.clearTimeout(t)
  }, [])

  const stats = useMemo(() => {
    let blocked = 0
    let tight = 0
    let unknown = 0
    let clear = 0
    let total = 0
    for (const b of bridges) {
      if (!showCarParks && !isRoadRelevant(b)) continue
      total++
      const s = clearanceStatus(b, vehicle.heightM)
      if (s === 'blocked') blocked++
      else if (s === 'tight') tight++
      else if (s === 'unknown') unknown++
      else clear++
    }
    return { blocked, tight, unknown, known: clear, total }
  }, [bridges, vehicle.heightM, showCarParks])

  const nearRoute = useMemo(() => {
    if (!route) return [] as BridgeRestriction[]
    return bridgesNearRoute(bridges, route, 40)
  }, [bridges, route])

  const routeWarnings = useMemo(() => {
    return nearRoute.filter((b) => {
      if (!showCarParks && !isRoadRelevant(b)) return false
      const s = clearanceStatus(b, vehicle.heightM)
      return s === 'blocked' || s === 'tight' || s === 'unknown'
    })
  }, [nearRoute, vehicle.heightM, showCarParks])

  const nextTurn = route?.maneuvers.find(
    (m) => m.instruction && m.type !== 4 && m.lengthKm > 0.01,
  )

  function selectPreset(id: VehicleProfile['id']) {
    setVehicle(clonePreset(id))
    setRoute(null)
    setCarRoute(null)
  }

  function onFrom(place: PlaceResult) {
    setFrom({ lat: place.lat, lon: place.lon })
    setRoute(null)
    setCarRoute(null)
  }

  function onTo(place: PlaceResult) {
    setTo({ lat: place.lat, lon: place.lon })
    setRoute(null)
    setCarRoute(null)
  }

  async function useMyLocation() {
    setLocating(true)
    setLocationError(null)
    try {
      const point = await getCurrentPosition()
      if (!isInIreland(point)) {
        setLocationError('GPS is outside Ireland — pick a start place instead.')
        return
      }
      setFrom(point)
      setFromText('Current location')
      setRoute(null)
      setCarRoute(null)
      setSheet((s) => (s === 'peek' ? 'half' : s))
    } catch (err) {
      setLocationError(
        err instanceof Error ? err.message : 'Could not read location',
      )
    } finally {
      setLocating(false)
    }
  }

  async function planRoute() {
    if (!from || !to) {
      setRouteError('Choose a start and destination in Ireland.')
      setSheet('half')
      return
    }
    setRouting(true)
    setRouteError(null)
    setFocusBridgeId(null)
    try {
      const [truck, car] = await Promise.all([
        routeTruck(from, to, vehicle),
        routeCar(from, to),
      ])
      setRoute(truck)
      setCarRoute(car)
      setSheet('peek')
    } catch (err) {
      setRoute(null)
      setCarRoute(null)
      setRouteError(err instanceof Error ? err.message : 'Could not plan route')
      setSheet('half')
    } finally {
      setRouting(false)
    }
  }

  function swapEnds() {
    setFromText(toText)
    setToText(fromText)
    setFrom(to)
    setTo(from)
    setRoute(null)
    setCarRoute(null)
  }

  function dismissInstall() {
    sessionStorage.setItem('clearance-install-dismissed', '1')
    setShowInstall(false)
  }

  return (
    <div className={`app sheet-${sheet}`}>
      <div className="map-stage">
        <MapView
          bridges={bridges}
          vehicle={vehicle}
          from={from}
          to={to}
          route={route}
          carRoute={carRoute}
          focusBridgeId={focusBridgeId}
          showCarParks={showCarParks}
        />
      </div>

      {route && nextTurn ? (
        <div className="nav-banner">
          <strong>{nextTurn.instruction}</strong>
          <span>
            {route.distanceKm.toFixed(1)} km · {formatDuration(route.timeSec)}
          </span>
        </div>
      ) : (
        <div className="top-brand" aria-hidden={sheet !== 'peek'}>
          <span>Clearance</span>
        </div>
      )}

      <div className="map-actions">
        <button
          type="button"
          className="fab"
          onClick={() => void useMyLocation()}
          disabled={locating}
          aria-label="Use my GPS location"
        >
          {locating ? '…' : 'GPS'}
        </button>
        <button
          type="button"
          className="fab fab-secondary"
          onClick={() =>
            setSheet((s) => (s === 'peek' ? 'half' : s === 'half' ? 'full' : 'peek'))
          }
          aria-label="Toggle route panel"
        >
          {sheet === 'peek' ? 'Plan' : sheet === 'half' ? 'More' : 'Map'}
        </button>
      </div>

      {showInstall ? (
        <div className="install-tip">
          <div>
            <strong>Add to your phone</strong>
            <p>
              iPhone: Share → Add to Home Screen. Android: browser menu → Install
              app / Add to Home screen.
            </p>
          </div>
          <button type="button" onClick={dismissInstall}>
            OK
          </button>
        </div>
      ) : null}

      <aside className={`sheet ${sheet}`}>
        <button
          type="button"
          className="sheet-handle"
          aria-label="Resize panel"
          onClick={() =>
            setSheet((s) => (s === 'peek' ? 'half' : s === 'half' ? 'full' : 'peek'))
          }
        >
          <span />
        </button>

        <div className="sheet-peek-row">
          <div>
            <p className="brand-mark">Clearance</p>
            <p className="peek-sub">
              {route
                ? `${route.distanceKm.toFixed(1)} km · ${formatDuration(route.timeSec)}`
                : `${vehicle.label} · ${vehicle.heightM.toFixed(2)} m`}
            </p>
          </div>
          <button
            type="button"
            className="cta compact"
            disabled={routing}
            onClick={() => {
              if (sheet === 'peek') setSheet('half')
              else void planRoute()
            }}
          >
            {routing ? '…' : route ? 'New route' : 'Route'}
          </button>
        </div>

        <div className="sheet-body">
          <header className="brand desktop-only">
            <p className="brand-mark">Clearance</p>
            <h1>Truck GPS for Ireland</h1>
            <p className="lede">
              Phone navigation for 12t and 18t vehicles around Dublin low
              bridges and Irish rail underpasses.
            </p>
          </header>

          <section className="block">
            <h2>Your vehicle</h2>
            <div className="preset-row" role="group" aria-label="Vehicle class">
              {(['12t', '18t', 'custom'] as const).map((id) => (
                <button
                  key={id}
                  type="button"
                  className={vehicle.id === id ? 'chip active' : 'chip'}
                  onClick={() => selectPreset(id)}
                >
                  {id === 'custom'
                    ? 'Custom'
                    : id === '12t'
                      ? '12 tonne'
                      : '18 tonne'}
                </button>
              ))}
            </div>

            <div className="dims">
              <label>
                Height (m)
                <input
                  type="number"
                  inputMode="decimal"
                  min={2}
                  max={NATIONAL_MAX_HEIGHT_M}
                  step={0.05}
                  value={vehicle.heightM}
                  onChange={(e) =>
                    setVehicle((v) => ({
                      ...v,
                      id: 'custom',
                      heightM: Number(e.target.value),
                    }))
                  }
                />
              </label>
              <label>
                Weight (t)
                <input
                  type="number"
                  inputMode="decimal"
                  min={3.5}
                  max={44}
                  step={0.5}
                  value={vehicle.weightT}
                  onChange={(e) =>
                    setVehicle((v) => ({
                      ...v,
                      id: 'custom',
                      weightT: Number(e.target.value),
                    }))
                  }
                />
              </label>
              <label>
                Length (m)
                <input
                  type="number"
                  inputMode="decimal"
                  min={4}
                  max={18.75}
                  step={0.1}
                  value={vehicle.lengthM}
                  onChange={(e) =>
                    setVehicle((v) => ({
                      ...v,
                      id: 'custom',
                      lengthM: Number(e.target.value),
                    }))
                  }
                />
              </label>
            </div>
            <p className="hint">
              Ireland’s general limit is {NATIONAL_MAX_HEIGHT_M} m. Signed
              bridges below that are marked on the map.
            </p>
          </section>

          <section className="block">
            <h2>Plan a truck route</h2>
            <div className="from-row">
              <PlaceSearch
                label="From"
                placeholder="Address or place in Ireland"
                value={fromText}
                onChange={setFromText}
                onSelect={onFrom}
              />
              <button
                type="button"
                className="locate-btn"
                onClick={() => void useMyLocation()}
                disabled={locating}
              >
                {locating ? 'Finding…' : 'Use GPS'}
              </button>
            </div>
            {locationError ? <p className="error">{locationError}</p> : null}
            <div className="swap-row">
              <button type="button" className="text-btn" onClick={swapEnds}>
                Swap ends
              </button>
            </div>
            <PlaceSearch
              label="To"
              placeholder="Where are you heading?"
              value={toText}
              onChange={setToText}
              onSelect={onTo}
            />
            <button
              type="button"
              className="cta"
              disabled={routing}
              onClick={() => void planRoute()}
            >
              {routing ? 'Calculating…' : 'Get truck route'}
            </button>
            {routeError ? <p className="error">{routeError}</p> : null}
          </section>

          {route ? (
            <section className="block route-card">
              <h2>Truck route</h2>
              <p className="route-summary">
                <strong>{route.distanceKm.toFixed(1)} km</strong>
                <span>{formatDuration(route.timeSec)}</span>
              </p>
              {carRoute && carRoute.distanceKm + 0.3 < route.distanceKm ? (
                <p className="hint">
                  Car shortcut would be {carRoute.distanceKm.toFixed(1)} km
                  (dashed). Truck route keeps clearance.
                </p>
              ) : (
                <p className="hint">
                  Routed at {vehicle.heightM.toFixed(2)} m / {vehicle.weightT} t.
                </p>
              )}

              {routeWarnings.length > 0 ? (
                <div className="warnings">
                  <h3>Check these clearances</h3>
                  <ul>
                    {routeWarnings.slice(0, 8).map((b) => {
                      const status = clearanceStatus(b, vehicle.heightM)
                      return (
                        <li key={b.id}>
                          <button
                            type="button"
                            className={`warn-item ${status}`}
                            onClick={() => {
                              setFocusBridgeId(b.id)
                              setSheet('peek')
                            }}
                          >
                            <span>{bridgeLabel(b)}</span>
                            <span>{formatHeight(b.heightM)}</span>
                          </button>
                        </li>
                      )
                    })}
                  </ul>
                </div>
              ) : (
                <p className="ok-banner">
                  No mapped low bridges on this path for{' '}
                  {vehicle.heightM.toFixed(2)} m. Stay alert for untagged
                  bridges.
                </p>
              )}

              <ol className="turns">
                {route.maneuvers
                  .filter((m) => m.instruction && m.type !== 4)
                  .slice(0, 24)
                  .map((m, i) => (
                    <li key={`${m.instruction}-${i}`}>
                      <span>{m.instruction}</span>
                      {m.lengthKm > 0.05 ? (
                        <em>{m.lengthKm.toFixed(1)} km</em>
                      ) : null}
                    </li>
                  ))}
              </ol>
            </section>
          ) : null}

          <section className="block">
            <h2>Low bridges on the map</h2>
            {loadError ? (
              <p className="error">{loadError}</p>
            ) : (
              <ul className="legend-stats">
                <li>
                  <i className="dot blocked" /> {stats.blocked} too low for you
                </li>
                <li>
                  <i className="dot tight" /> {stats.tight} tight (&lt; 0.3 m)
                </li>
                <li>
                  <i className="dot clear" /> {stats.known} clear at your height
                </li>
                <li>
                  <i className="dot unknown" /> {stats.unknown} height unknown
                </li>
              </ul>
            )}
            <label className="check">
              <input
                type="checkbox"
                checked={showCarParks}
                onChange={(e) => setShowCarParks(e.target.checked)}
              />
              Show car-park height barriers
            </label>
            <p className="source">
              {stats.total.toLocaleString()} restrictions from OpenStreetMap
              across Ireland.
            </p>
          </section>

          <footer className="foot">
            Not a substitute for signed limits or driver judgment. Report bridge
            strikes to Iarnród Éireann immediately.
          </footer>
        </div>
      </aside>
    </div>
  )
}
