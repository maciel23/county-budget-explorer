const full = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 0,
})

const count = new Intl.NumberFormat("en-US")

export function money(value) {
  if (value == null || Number.isNaN(value)) return "—"
  return full.format(value)
}

export function moneyWords(value) {
  if (value == null) return "—"
  const abs = Math.abs(value)
  if (abs >= 1_000_000_000) return `${signed(value / 1_000_000_000)} billion`
  if (abs >= 1_000_000) return `${signed(value / 1_000_000)} million`
  if (abs >= 10_000) return `${signed(value / 1_000)} thousand`
  return money(value)
}

function signed(value) {
  const digits = Math.abs(value) >= 10 ? 0 : 1
  const text = Math.abs(value).toFixed(digits).replace(/\.0$/, "")
  return `$${text}`
}

export function residents(value) {
  if (value == null) return "—"
  return count.format(value)
}

export function perResident(total, population) {
  if (!total || !population) return null
  return total / population
}
