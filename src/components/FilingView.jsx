import { useEffect, useMemo, useState } from "react"
import * as XLSX from "xlsx"
import { filingName, rowMatchesFocus, sameMoney } from "../lib/workbook.js"

const numberFormat = new Intl.NumberFormat("en-US", { maximumFractionDigits: 2 })

function showCell(value) {
  if (value == null || value === "") return ""
  if (typeof value === "number") return numberFormat.format(value)
  return String(value)
}

function readSheets(buffer) {
  const book = XLSX.read(buffer, { type: "array" })
  return book.SheetNames.map((name) => {
    const grid = XLSX.utils.sheet_to_json(book.Sheets[name], { header: 1, raw: true, defval: "" })
    const rows = grid.filter((row) => row.some((cell) => String(cell).trim() !== ""))
    return { name, rows }
  })
}

export default function FilingView({ county, amount, focus = "" }) {
  const [sheets, setSheets] = useState(null)
  const [sheetName, setSheetName] = useState("")
  const [error, setError] = useState("")
  const name = county ? filingName(county.filingUrl) : null

  useEffect(() => {
    if (!county || !name) return undefined
    let cancelled = false
    fetch(`/filings/${encodeURIComponent(name)}`)
      .then((response) => {
        if (!response.ok) throw new Error("missing")
        return response.arrayBuffer()
      })
      .then((buffer) => {
        if (cancelled) return
        const next = readSheets(buffer)
        const ranked = next.map((sheet) => {
          const focused = focus && sheet.rows.some((row) => rowMatchesFocus(row, focus))
          const money = amount != null && sheet.rows.some((row) => row.some((cell) => sameMoney(cell, amount)))
          return { sheet, score: focused ? 2 : money ? 1 : 0 }
        })
        const best = ranked.reduce((chosen, item) => (item.score > chosen.score ? item : chosen), ranked[0])
        setSheets(next)
        setSheetName(best?.sheet.name || "")
      })
      .catch(() => {
        if (!cancelled) setError("The workbook could not be opened in the browser.")
      })
    return () => {
      cancelled = true
    }
  }, [county, name, amount, focus])

  const sheet = useMemo(
    () => sheets?.find((item) => item.name === sheetName) || null,
    [sheets, sheetName],
  )
  const hasMatch = useMemo(() => {
    if (amount == null || !sheets) return false
    return sheets.some((item) => item.rows.some((row) => row.some((cell) => sameMoney(cell, amount))))
  }, [sheets, amount])
  const hasFocus = useMemo(() => {
    if (!focus || !sheets) return false
    return sheets.some((item) => item.rows.some((row) => rowMatchesFocus(row, focus)))
  }, [sheets, focus])

  useEffect(() => {
    if (!sheet || amount == null) return
    document.querySelector(".workbook td.match")?.scrollIntoView({ block: "center", inline: "center" })
  }, [sheet, amount])

  if (!county) {
    return <p className="error">That county is not in the Georgia file.</p>
  }

  return (
    <article className="workbook">
      <p className="eyebrow">Official filing · Fiscal year 2023</p>
      <h1>{county.label}</h1>
      <p className="dek">
        This is the workbook {county.label} filed with the Georgia Department of Community Affairs. The figures stay on this page.
      </p>
      <p className="quiet">
        <a href={`/?county=${county.id}`}>Back to {county.label}</a>
      </p>
      {amount != null && sheets && (
        <p className="quiet">
          {hasMatch
            ? "Highlighted cells match the amount you clicked, to the nearest dollar."
            : hasFocus
              ? "The highlighted row is the section total in the filing. The amount on the county page adds the columns on that row."
              : "This amount adds more than one part of the filing, so it does not appear as its own cell."}
        </p>
      )}
      {!name && (
        <p className="quiet">
          This county has no fiscal year 2023 workbook posted as a file. The filing portal is on the county page.
        </p>
      )}
      {name && !sheets && !error && <p className="quiet loading">Opening the workbook…</p>}
      {error && <p className="error">{error}</p>}
      {sheets && (
        <>
          <div className="sheet-tabs" role="tablist">
            {sheets.map((item) => (
              <button
                key={item.name}
                type="button"
                role="tab"
                aria-selected={item.name === sheetName}
                onClick={() => setSheetName(item.name)}
              >
                {item.name}
              </button>
            ))}
          </div>
          {sheet && (
            <div className="grid-wrap">
              <table className="grid">
                <tbody>
                  {sheet.rows.map((row, rowIndex) => (
                    <tr key={`${sheet.name}-${rowIndex}`}>
                      {row.map((cell, columnIndex) => (
                        <td
                          key={`${rowIndex}-${columnIndex}`}
                          className={sameMoney(cell, amount) || rowMatchesFocus(row, focus) ? "match" : undefined}
                        >
                          {showCell(cell)}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </article>
  )
}
