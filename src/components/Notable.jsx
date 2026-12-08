import { latestYear, ranked, spendingPerResident } from "../lib/metrics.js"
import { money } from "../lib/format.js"

function Row({ row, onSelect, detail }) {
  return (
    <li>
      <button type="button" onClick={() => onSelect(row.county.id)}>
        <span>{row.county.label}</span>
        <strong>{detail(row)}</strong>
      </button>
    </li>
  )
}

export default function Notable({ counties, onSelect }) {
  const perPerson = ranked(counties, spendingPerResident)
  const largest = ranked(counties, (county) =>
    county.spendingReported ? latestYear(county).spendingTotal : null,
  )

  return (
    <section className="notable" aria-labelledby="notable-title">
      <div className="notable-intro">
        <h2 id="notable-title">Notable counties</h2>
        <p>
          Highest county spending per resident, and the largest county budgets. Year-to-year increases need a second fiscal year. This file has 2023 only.
        </p>
      </div>
      <div>
        <h3>Most per resident</h3>
        <ol>
          {perPerson.map((row) => (
            <Row
              key={row.county.id}
              row={row}
              onSelect={onSelect}
              detail={() => `${money(Math.round(row.score))} per resident`}
            />
          ))}
        </ol>
      </div>
      <div>
        <h3>Largest budgets</h3>
        <ol>
          {largest.map((row) => (
            <Row
              key={row.county.id}
              row={row}
              onSelect={onSelect}
              detail={() => money(row.score)}
            />
          ))}
        </ol>
      </div>
    </section>
  )
}
