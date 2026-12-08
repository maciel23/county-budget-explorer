import { latestYear, sourceById, taxTotal } from "../lib/metrics.js"
import { money, moneyWords, perResident, residents } from "../lib/format.js"

function Money({ amount, href, label }) {
  return (
    <a className="figure" href={href} target="_blank" rel="noreferrer">
      {money(amount)}
      <span className="sr-only">, source: {label}</span>
    </a>
  )
}

function Bars({ rows, href, sourceLabel }) {
  const max = Math.max(...rows.map((row) => row.amount), 1)
  const visible = rows.filter((row) => row.amount > 0)
  if (!visible.length) return <p className="quiet">No amounts were reported in this group.</p>
  return (
    <ul className="bars">
      {visible
        .slice()
        .sort((a, b) => b.amount - a.amount)
        .map((row) => (
          <li key={row.key}>
            <div className="bar-label">
              <span>{row.label}</span>
              <Money amount={row.amount} href={href} label={sourceLabel} />
            </div>
            <div className="track" aria-hidden="true">
              <span style={{ width: `${(row.amount / max) * 100}%` }} />
            </div>
            <p>{row.plain}</p>
          </li>
        ))}
    </ul>
  )
}

export default function CountyDetail({ bundle, county }) {
  const finance = sourceById(bundle, "rlgf")
  const population = sourceById(bundle, "population")
  const filing = county.filingUrl || finance.url
  const year = latestYear(county)
  const each = perResident(year.spendingTotal, county.population)

  let lead
  if (county.spendingReported) {
    lead = `${county.label} reported ${moneyWords(year.spendingTotal)} in county spending for fiscal year ${year.year}.`
    if (each != null) {
      lead += ` That is about ${money(Math.round(each))} per resident.`
    }
  } else if (county.revenueReported) {
    lead = `${county.label} reported ${moneyWords(year.revenueTotal)} in revenue for fiscal year ${year.year}. Spending by department was left blank in the statewide file.`
  } else {
    lead = `${county.label} has no fiscal year ${year.year} figures in the statewide file published by the Department of Community Affairs.`
  }

  return (
    <article className="detail" id="county-detail">
      <p className="eyebrow">{bundle.place.name} · Fiscal year {year.year}</p>
      <h2>{county.label}</h2>
      <p className="lead">{lead}</p>
      <p className="quiet">
        These figures are the county government’s report. They do not include city governments or public school districts.
        Each amount opens the Excel workbook the county filed.
      </p>

      <section>
        <h3>Where the money went</h3>
        {county.spendingReported ? (
          <>
            <p className="total-line">
              Reported spending{" "}
              <Money amount={year.spendingTotal} href={filing} label={finance.title} />
            </p>
            <Bars rows={year.spending} href={filing} sourceLabel={finance.title} />
          </>
        ) : (
          <p className="quiet">Spending categories were not filled in for this county.</p>
        )}
      </section>

      <section>
        <h3>Where the money came from</h3>
        {county.revenueReported ? (
          <>
            <p className="total-line">
              Reported revenue{" "}
              <Money amount={year.revenueTotal} href={filing} label={finance.title} />
            </p>
            <p className="total-line">
              Taxes{" "}
              <Money amount={taxTotal(year)} href={filing} label={finance.title} />
            </p>
            <p className="quiet">Property taxes, sales taxes, and selective sales taxes.</p>
            <Bars rows={year.revenue} href={filing} sourceLabel={finance.title} />
          </>
        ) : (
          <p className="quiet">Revenue was not filled in for this county.</p>
        )}
      </section>

      <section>
        <h3>Over time</h3>
        {county.years.length < 2 ? (
          <p className="quiet">
            Fiscal year 2023 is the only year in this statewide county file. A later year will show whether spending rose or fell.
          </p>
        ) : null}
        {county.spendingReported && (
          <ul className="trend">
            {county.years.map((item) => (
              <li key={item.year}>
                <span>{item.year}</span>
                <span className="trend-track" aria-hidden="true">
                  <i
                    style={{
                      width: `${(item.spendingTotal / Math.max(...county.years.map((yearItem) => yearItem.spendingTotal), 1)) * 100}%`,
                    }}
                  />
                </span>
                <Money amount={item.spendingTotal} href={filing} label={finance.title} />
              </li>
            ))}
          </ul>
        )}
      </section>

      {year.debt > 0 && (
        <p className="debt">
          Debt still outstanding:{" "}
          <Money amount={year.debt} href={filing} label={finance.title} />
        </p>
      )}

      <p className="people">
        {residents(county.population)} residents in {county.populationYear}
        {" · "}
        <a href={population.url} target="_blank" rel="noreferrer">{population.publisher}</a>
      </p>

      <Sources bundle={bundle} filingUrl={filing} />
    </article>
  )
}

export function Sources({ bundle, filingUrl }) {
  return (
    <section className="sources">
      <h3>Official sources</h3>
      <ul>
        {bundle.sources.map((source) => {
          const href = source.id === "rlgf" && filingUrl ? filingUrl : source.url
          const note = source.id === "rlgf" && filingUrl && filingUrl.endsWith(".xls")
            ? "The Excel workbook behind the amounts on this page."
            : source.note
          return (
            <li key={source.id}>
              <a href={href} target="_blank" rel="noreferrer">{source.title}</a>
              <span>{note}</span>
            </li>
          )
        })}
      </ul>
    </section>
  )
}

export function Statewide({ bundle }) {
  const portal = sourceById(bundle, "rlgf")
  const reported = bundle.counties.filter((county) => county.spendingReported)
  const withRevenue = bundle.counties.filter((county) => county.revenueReported)
  const spending = reported.reduce((sum, county) => sum + latestYear(county).spendingTotal, 0)
  const taxes = withRevenue.reduce((sum, county) => sum + taxTotal(latestYear(county)), 0)
  const population = reported.reduce((sum, county) => sum + (county.population || 0), 0)
  const missing = bundle.counties.length - reported.length

  return (
    <article className="detail" id="county-detail">
      <p className="eyebrow">{bundle.place.name} counties · Fiscal year {bundle.place.fiscalYear}</p>
      <h2>Pick a county</h2>
      <p className="lead">
        {reported.length} counties reported {moneyWords(spending)} in county spending. That is about{" "}
        <Money amount={Math.round(spending / population)} href={portal.url} label={portal.title} />{" "}
        per resident in those counties.
      </p>
      <p className="total-line">
        Taxes collected{" "}
        <Money amount={taxes} href={portal.url} label={portal.title} />
      </p>
      <p className="quiet">
        {`That tax total is property taxes, sales taxes, and selective sales taxes from ${withRevenue.length} counties that reported revenue. ${missing} counties left spending blank in this file, so they are not included in the spending total. City governments and school districts are separate.`}
      </p>
      <Sources bundle={bundle} />
    </article>
  )
}
