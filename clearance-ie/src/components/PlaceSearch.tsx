import { useEffect, useId, useRef, useState } from 'react'
import { searchPlaces } from '../lib/geocode'
import type { PlaceResult } from '../lib/types'

interface Props {
  label: string
  placeholder: string
  value: string
  onChange: (value: string) => void
  onSelect: (place: PlaceResult) => void
}

export function PlaceSearch({
  label,
  placeholder,
  value,
  onChange,
  onSelect,
}: Props) {
  const listId = useId()
  const [results, setResults] = useState<PlaceResult[]>([])
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const boxRef = useRef<HTMLDivElement>(null)
  const skipSearchRef = useRef(false)
  const selectedLabelRef = useRef<string | null>(null)

  useEffect(() => {
    const q = value.trim()
    if (skipSearchRef.current) {
      skipSearchRef.current = false
      return
    }
    if (selectedLabelRef.current && q === selectedLabelRef.current) {
      setResults([])
      setOpen(false)
      return
    }
    if (q.length < 3) {
      setResults([])
      setOpen(false)
      return
    }
    let cancelled = false
    const handle = window.setTimeout(() => {
      setBusy(true)
      searchPlaces(q)
        .then((places) => {
          if (!cancelled) {
            setResults(places)
            setOpen(places.length > 0)
          }
        })
        .catch(() => {
          if (!cancelled) {
            setResults([])
            setOpen(false)
          }
        })
        .finally(() => {
          if (!cancelled) setBusy(false)
        })
    }, 280)
    return () => {
      cancelled = true
      window.clearTimeout(handle)
    }
  }, [value])

  useEffect(() => {
    function onDoc(e: MouseEvent) {
      if (!boxRef.current?.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', onDoc)
    return () => document.removeEventListener('mousedown', onDoc)
  }, [])

  return (
    <div className="field" ref={boxRef}>
      <label htmlFor={listId}>{label}</label>
      <div className="search-wrap">
        <input
          id={listId}
          type="text"
          autoComplete="off"
          placeholder={placeholder}
          value={value}
          onChange={(e) => {
            selectedLabelRef.current = null
            onChange(e.target.value)
          }}
          onFocus={() => results.length > 0 && setOpen(true)}
        />
        {busy ? <span className="search-status">…</span> : null}
      </div>
      {open && results.length > 0 ? (
        <ul className="suggest" role="listbox">
          {results.map((place) => (
            <li key={`${place.lat},${place.lon},${place.label}`}>
              <button
                type="button"
                onClick={() => {
                  skipSearchRef.current = true
                  selectedLabelRef.current = place.label
                  setResults([])
                  setOpen(false)
                  onSelect(place)
                  onChange(place.label)
                }}
              >
                {place.label}
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  )
}
