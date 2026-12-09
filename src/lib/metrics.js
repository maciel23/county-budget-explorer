const TAX_KEYS = new Set(["property", "sales", "selective"])

export function latestYear(county) {
  return county.years[county.years.length - 1]
}

export function taxTotal(year) {
  return year.revenue
    .filter((row) => TAX_KEYS.has(row.key))
    .reduce((sum, row) => sum + row.amount, 0)
}

export function spendingByCategory(counties) {
  const reported = counties.filter((county) => county.spendingReported)
  const template = reported[0] ? latestYear(reported[0]).spending : []
  return template.map((row) => ({
    key: row.key,
    label: row.label,
    plain: row.plain,
    amount: reported.reduce((sum, county) => {
      const match = latestYear(county).spending.find((item) => item.key === row.key)
      return sum + (match ? match.amount : 0)
    }, 0),
  }))
}

export function budgetGap(county) {
  if (!county.spendingReported || !county.revenueReported) return null
  const year = latestYear(county)
  return year.revenueTotal - year.spendingTotal
}

export function spendingPerResident(county) {
  const year = latestYear(county)
  if (!county.spendingReported || !county.population) return null
  return year.spendingTotal / county.population
}

export function sourceById(bundle, id) {
  return bundle.sources.find((source) => source.id === id)
}

export function legendBreaks(values) {
  const sorted = values.filter((value) => value != null).sort((a, b) => a - b)
  if (!sorted.length) return []
  return [0.2, 0.4, 0.6, 0.8].map((quantile) => sorted[Math.floor(quantile * (sorted.length - 1))])
}

export function ranked(counties, score, limit = 5) {
  return counties
    .map((county) => ({ county, score: score(county) }))
    .filter((row) => row.score != null && row.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
}
