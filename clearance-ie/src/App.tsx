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

function formatDuration(sec: number): string {
  const m = Math.round(sec / 60)
  if (m < 60) return `${m} min`
  const h = Math.floor(m / 60)
  return `${h} h ${m % 60} min`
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
  const [panelOpen, setPanelOpen] = useState(true)
  const [, startTransition] = useTransition()

  useEffect(() => {
    loadBridges()
      .then((data) => startTransition(() => setBridges(data)))
      .catch((err: Error) => setLoadError(err.message))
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

  async function planRoute() {
    if (!from || !to) {
      setRouteError('Choose a start and destination in Ireland.')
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
    } catch (err) {
      setRoute(null)
      setCarRoute(null)
      setRouteError(err instanceof Error ? err.message : 'Could not plan route')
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

  return (
    <div className="app">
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
        <div className="map-wash" aria-hidden />
      </div>

      <button
        type="button"
        className="panel-toggle"
        aria-expanded={panelOpen}
        onClick={() => setPanelOpen((v) => !v)}
      >
        {panelOpen ? 'Hide panel' : 'Show panel'}
      </button>

      <aside className={`panel ${panelOpen ? 'open' : ''}`}>
        <header className="brand">
          <p className="brand-mark">Clearance</p>
          <h1>Truck GPS for Ireland</h1>
          <p className="lede">
            Routes 12t and 18t vehicles around low bridges — built for Dublin
            roads and Irish rail underpasses.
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
                {id === 'custom' ? 'Custom' : id === '12t' ? '12 tonne' : '18 tonne'}
              </button>
            ))}
          </div>

          <div className="dims">
            <label>
              Height (m)
              <input
                type="number"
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
            Ireland’s general limit is {NATIONAL_MAX_HEIGHT_M} m. Anything lower
            must be signed — those signs are what this map is for.
          </p>
        </section>

        <section className="block">
          <h2>Plan a truck route</h2>
          <PlaceSearch
            label="From"
            placeholder="e.g. Dublin Port, Alexandra Road"
            value={fromText}
            onChange={setFromText}
            onSelect={onFrom}
          />
          <div className="swap-row">
            <button type="button" className="text-btn" onClick={swapEnds}>
              Swap ends
            </button>
          </div>
          <PlaceSearch
            label="To"
            placeholder="e.g. Tallaght, Ballymount"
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
                (dashed grey). Truck route is longer to keep clearance.
              </p>
            ) : (
              <p className="hint">
                Routed with truck height {vehicle.heightM.toFixed(2)} m and
                weight {vehicle.weightT} t using OpenStreetMap.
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
                          onClick={() => setFocusBridgeId(b.id)}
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
                No mapped low bridges sit on this path for {vehicle.heightM.toFixed(2)} m.
                Untagged bridges can still be low — stay alert.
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
                <i className="dot tight" /> {stats.tight} tight (&lt; 0.3 m margin)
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
            across Ireland. Data can lag signs on the ground.
          </p>
        </section>

        <footer className="foot">
          Not a substitute for signed limits or driver judgment. Report bridge
          strikes to Iarnród Éireann immediately.
        </footer>
      </aside>
    </div>
  )
}
