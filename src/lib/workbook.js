export function filingName(url) {
  if (!url) return null
  let name = ""
  try {
    name = decodeURIComponent(new URL(url).pathname.split("/").pop() || "")
  } catch {
    return null
  }
  if (!/^\d+_\d{4}_RLGF_[\w.-]+\.xls$/i.test(name)) return null
  return name
}

export const SECTION_FOCUS = {
  property: "Total Section 1A",
  sales: "Total Section 1B",
  selective: "Total Section 1C",
  licenses: "Total Section 1D",
  charges: "Total Section 3A",
  other: "Total Section 3B",
  general: "Total Section 5A",
  judicial: "Total Section 5B",
  publicSafety: "Total Section 5C",
  publicWorks: "Total Section 5D",
  health: "Total Section 5E",
  recreation: "Total Section 5F",
  housing: "Total Section 5G",
}

export function workbookHref(county, amount, focus) {
  if (!county || !filingName(county.filingUrl)) return county?.filingUrl || ""
  const params = new URLSearchParams({ workbook: county.id })
  if (amount != null && amount !== "") params.set("amount", String(amount))
  if (focus) params.set("focus", focus)
  return `/?${params.toString()}`
}

export function rowText(row) {
  return row.map((cell) => String(cell)).join(" ").replace(/\s+/g, " ")
}

export function rowMatchesFocus(row, focus) {
  if (!focus) return false
  return rowText(row).toLowerCase().includes(String(focus).toLowerCase())
}

export function sameMoney(value, amount) {
  if (amount == null || Number.isNaN(Number(amount))) return false
  const number = typeof value === "number" ? value : Number(String(value).replace(/[$,]/g, ""))
  return Number.isFinite(number) && Math.round(number) === Math.round(Number(amount))
}
