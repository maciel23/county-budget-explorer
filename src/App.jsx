import { useEffect, useMemo, useState } from "react"
import CountyMap from "./components/CountyMap.jsx"
import CountyDetail, { Statewide } from "./components/CountyDetail.jsx"
import FilingView from "./components/FilingView.jsx"
import Notable from "./components/Notable.jsx"
import { legendBreaks, spendingPerResident } from "./lib/metrics.js"

function readCounty() {
  return new URLSearchParams(window.location.search).get("county")
}

function readWorkbook() {
  const params = new URLSearchParams(window.location.search)
  const id = params.get("workbook")
  if (!id) return null
  const amount = params.get("amount")
  return {
    id,
    amount: amount == null || amount === "" ? null : Number(amount),
    focus: params.get("focus") || "",
  }
}

export default function App() {
  const [bundle, setBundle] = useState(null)
  const [geo, setGeo] = useState(null)
  const [error, setError] = useState("")
  const [selectedId, setSelectedId] = useState(readCounty)
  const [query, setQuery] = useState("")
  const workbook = useMemo(() => readWorkbook(), [])

  useEffect(() => {
    let cancelled = false
    Promise.all([
      fetch("/data/georgia.json").then((response) => response.json()),
      fetch("/data/counties.geojson").then((response) => response.json()),
    ])
      .then(([finance, map]) => {
        if (cancelled) return
        setBundle(finance)
        setGeo(map)
      })
      .catch(() => {
        if (!cancelled) setError("The county finance file did not load.")
      })
    return () => {
      cancelled = true
    }
  }, [])

  function selectCounty(id) {
    setSelectedId(id)
    const url = new URL(window.location.href)
    if (id) url.searchParams.set("county", id)
    else url.searchParams.delete("county")
    window.history.replaceState(null, "", url)
  }

  const perCapitaById = useMemo(() => {
    const values = new Map()
    if (!bundle) return values
    for (const county of bundle.counties) values.set(county.id, spendingPerResident(county))
    return values
  }, [bundle])

  const breaks = useMemo(
    () => legendBreaks(bundle ? [...perCapitaById.values()] : []),
    [bundle, perCapitaById],
  )

  const matches = useMemo(() => {
    if (!bundle) return []
    const text = query.trim().toLowerCase()
    if (!text) return []
    const chosen = bundle.counties.find((county) => county.id === selectedId)
    if (chosen && chosen.label.toLowerCase() === text) return []
    return bundle.counties
      .filter((county) => county.id !== selectedId)
      .filter((county) => county.label.toLowerCase().includes(text) || county.name.toLowerCase().includes(text))
      .slice(0, 8)
  }, [bundle, query, selectedId])

  const selected = bundle?.counties.find((county) => county.id === selectedId) ?? null

  return (
    <>
      {!workbook && (
        <header className="site-header">
          <p className="brand">Local government</p>
          <h1>County Budget Explorer</h1>
          <p className="dek">
            See how Georgia county governments spend public money, in plain language. Start here, then open another state the same way.
          </p>
        </header>
      )}

      <main>
        {error && <p className="error">{error}</p>}
        {!bundle && !error && <p className="quiet loading">Loading Georgia counties…</p>}
        {bundle && workbook && (
          <FilingView
            county={bundle.counties.find((county) => county.id === workbook.id) ?? null}
            amount={workbook.amount}
            focus={workbook.focus}
          />
        )}
        {bundle && geo && !workbook && (
          <>
            <div className="finder">
              <label htmlFor="county-search">Find a county</label>
              <input
                id="county-search"
                value={query}
                placeholder="Fulton, Chatham, Bibb…"
                autoComplete="off"
                onChange={(event) => {
                  const next = event.target.value
                  setQuery(next)
                  const exact = bundle.counties.find(
                    (county) => county.label.toLowerCase() === next.trim().toLowerCase(),
                  )
                  if (exact) selectCounty(exact.id)
                }}
              />
              {matches.length > 0 && (
                <ul className="matches">
                  {matches.map((county) => (
                    <li key={county.id}>
                      <button
                        type="button"
                        onClick={() => {
                          selectCounty(county.id)
                          setQuery(county.label)
                        }}
                      >
                        {county.label}
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="workspace">
              <CountyMap
                geo={geo}
                selectedId={selected?.id ?? null}
                perCapitaById={perCapitaById}
                breaks={breaks}
                onSelect={(id) => {
                  const county = bundle.counties.find((item) => item.id === id)
                  selectCounty(id)
                  if (county) setQuery(county.label)
                }}
              />
              {selected ? (
                <CountyDetail bundle={bundle} county={selected} />
              ) : (
                <Statewide bundle={bundle} />
              )}
            </div>

            <Notable counties={bundle.counties} onSelect={(id) => {
              const county = bundle.counties.find((item) => item.id === id)
              selectCounty(id)
              if (county) setQuery(county.label)
              document.getElementById("county-detail")?.scrollIntoView({ behavior: "smooth", block: "nearest" })
            }} />
          </>
        )}
      </main>
    </>
  )
}
