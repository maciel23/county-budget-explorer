"""Build the Georgia county finance files the app reads.

Sources, fetched into data/raw/ before this script runs:
- Georgia DCA RLGF counties feature layer, fiscal year 2023
  https://services2.arcgis.com/Gqyymy5JISeLzyNM/arcgis/rest/services/RLGF_Counties/FeatureServer
- U.S. Census Bureau county population estimates (POPESTIMATE2023)
  https://www2.census.gov/programs-surveys/popest/datasets/2020-2024/counties/totals/co-est2024-alldata.csv
"""

import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
RAW = ROOT / "data" / "raw"
OUT = ROOT / "public" / "data"

SPENDING = [
    ("publicSafety", "PubSafeExp", "Public safety", "Sheriff, police, fire, and jails."),
    ("general", "GenGovExp", "General government", "The offices that run the county: administration, elections, and finance."),
    ("publicWorks", "PubWrksExp", "Public works", "Roads and other public works the county reported."),
    ("judicial", "JudExp", "Courts", "Courts and the judicial system."),
    ("health", "HealWlfExp", "Health and welfare", "Public health and welfare programs."),
    ("recreation", "CulRecExp", "Parks and libraries", "Culture and recreation, including parks and libraries."),
    ("housing", "HousDevExp", "Housing and development", "Housing programs and development spending."),
]

REVENUE = [
    ("property", "PropTaxTTL", "Property taxes", "Taxes on land, homes, and other property."),
    ("sales", "SaleTaxTTL", "Sales taxes", "General sales and use taxes."),
    ("selective", "ExcSalTax", "Selective sales taxes", "Taxes on specific items such as insurance, alcohol, or hotel stays."),
    ("licenses", "LicPerFee", "Licenses and permits", "Fees for licenses and permits."),
    ("charges", "SrvChrgTTL", "Service fees", "Charges for services the county provides."),
    ("other", "OthRevTTL", "Other local revenue", "Other revenue the county reported on its own books."),
    ("state", "StIntgov", "From the state", "Money received from the State of Georgia."),
    ("federal", "FedIntgov", "From the federal government", "Money received from the federal government."),
    ("local", "LocIntgov", "From other local governments", "Money received from cities or other local governments."),
]


def dollars(value):
    if value is None:
        return 0
    return int(round(float(value)))


def perpendicular(point, start, end):
    x, y = point
    x1, y1 = start
    x2, y2 = end
    dx, dy = x2 - x1, y2 - y1
    if dx == 0 and dy == 0:
        return ((x - x1) ** 2 + (y - y1) ** 2) ** 0.5
    t = ((x - x1) * dx + (y - y1) * dy) / (dx * dx + dy * dy)
    t = max(0, min(1, t))
    px, py = x1 + t * dx, y1 + t * dy
    return ((x - px) ** 2 + (y - py) ** 2) ** 0.5


def simplify(points, epsilon):
    if len(points) < 3:
        return points
    keep = [False] * len(points)
    keep[0] = keep[-1] = True
    stack = [(0, len(points) - 1)]
    while stack:
        start, end = stack.pop()
        farthest = None
        max_distance = 0
        for index in range(start + 1, end):
            distance = perpendicular(points[index], points[start], points[end])
            if distance > max_distance:
                max_distance = distance
                farthest = index
        if farthest is not None and max_distance > epsilon:
            keep[farthest] = True
            stack.append((start, farthest))
            stack.append((farthest, end))
    return [point for point, kept in zip(points, keep) if kept]


def round_point(point):
    return [round(point[0], 4), round(point[1], 4)]


def simplify_ring(ring, epsilon):
    if len(ring) < 4:
        return [round_point(point) for point in ring]
    body = simplify(ring[:-1], epsilon)
    if len(body) < 3:
        body = ring[:-1]
    simplified = [round_point(point) for point in body]
    if simplified[0] != simplified[-1]:
        simplified.append(simplified[0])
    return simplified


def simplify_geometry(geometry, epsilon=0.003):
    if geometry["type"] == "Polygon":
        return {
            "type": "Polygon",
            "coordinates": [simplify_ring(ring, epsilon) for ring in geometry["coordinates"]],
        }
    if geometry["type"] == "MultiPolygon":
        return {
            "type": "MultiPolygon",
            "coordinates": [
                [simplify_ring(ring, epsilon) for ring in polygon]
                for polygon in geometry["coordinates"]
            ],
        }
    return geometry


def load_population():
    import csv

    population = {}
    with (RAW / "co-est2024-alldata.csv").open(encoding="latin-1", newline="") as handle:
        for row in csv.DictReader(handle):
            if row["STATE"] != "13" or row["COUNTY"] == "000":
                continue
            geoid = f"{int(row['STATE']):02d}{int(row['COUNTY']):03d}"
            population[geoid] = int(row["POPESTIMATE2023"])
    return population


def categories(props, spec):
    rows = []
    for key, field, label, plain in spec:
        rows.append(
            {
                "key": key,
                "label": label,
                "plain": plain,
                "amount": dollars(props.get(field)),
            }
        )
    return rows


def main():
    source = json.loads((RAW / "rlgf-counties.geojson").read_text())
    population = load_population()
    counties = []
    features = []

    for feature in source["features"]:
        props = feature["properties"]
        geoid = str(props["GEOID20"]).zfill(5)
        spending = categories(props, SPENDING)
        revenue = categories(props, REVENUE)
        spending_total = sum(row["amount"] for row in spending)
        own_source = dollars(props.get("TTL_OSR"))
        intergovernmental = sum(
            row["amount"] for row in revenue if row["key"] in {"state", "federal", "local"}
        )
        revenue_total = own_source + intergovernmental
        people = population.get(geoid)
        record = {
            "id": geoid,
            "name": props["NAME20"],
            "label": props["NAMELSAD20"],
            "population": people,
            "populationYear": 2023,
            "spendingReported": spending_total > 0,
            "revenueReported": revenue_total > 0,
            "years": [
                {
                    "year": 2023,
                    "spending": spending,
                    "spendingTotal": spending_total,
                    "revenue": revenue,
                    "ownSourceRevenue": own_source,
                    "revenueTotal": revenue_total,
                    "debt": dollars(props.get("TTL_Debt")),
                }
            ],
        }
        counties.append(record)
        features.append(
            {
                "type": "Feature",
                "properties": {"id": geoid, "name": props["NAME20"]},
                "geometry": simplify_geometry(feature["geometry"]),
            }
        )

    filing_path = ROOT / "data" / "ga-filing-urls.json"
    filings = json.loads(filing_path.read_text()) if filing_path.exists() else {}
    for county in counties:
        county["filingUrl"] = filings.get(
            county["name"], "https://apps.dca.ga.gov/RLGF/Default.aspx"
        )

    counties.sort(key=lambda county: county["name"])
    payload = {
        "place": {
            "id": "ga",
            "name": "Georgia",
            "kind": "state",
            "unit": "county",
            "fiscalYear": 2023,
        },
        "sources": [
            {
                "id": "rlgf",
                "title": "Report of Local Government Finances, fiscal year 2023",
                "publisher": "Georgia Department of Community Affairs",
                "url": "https://apps.dca.ga.gov/RLGF/Default.aspx",
                "note": "Choose a county, then the fiscal year. The report downloads as an Excel workbook.",
            },
            {
                "id": "ted",
                "title": "Georgia Tax and Expenditure Database",
                "publisher": "University of Georgia, Carl Vinson Institute of Government",
                "url": "https://ted.cviog.uga.edu/",
                "note": "Search a county and year, then open the official report.",
            },
            {
                "id": "documents",
                "title": "Local government budget documents",
                "publisher": "Georgia Data",
                "url": "https://georgiadata.org/financialdata",
                "note": "Adopted budgets and audited reports, usually as PDFs.",
            },
            {
                "id": "filings",
                "title": "RLGF filings submitted to DCA",
                "publisher": "Georgia Department of Community Affairs",
                "url": "https://apps.dca.ga.gov/RLGF/Default.aspx",
                "note": "The spreadsheet each government filed, from fiscal year 2009 on.",
            },
            {
                "id": "population",
                "title": "County population estimates, 2023",
                "publisher": "U.S. Census Bureau",
                "url": "https://www.census.gov/data/tables/time-series/demo/popest/2020s-counties-total.html",
                "note": "Resident population used to calculate spending per person.",
            },
        ],
        "counties": counties,
    }

    OUT.mkdir(parents=True, exist_ok=True)
    (OUT / "georgia.json").write_text(json.dumps(payload, separators=(",", ":")))
    (OUT / "counties.geojson").write_text(
        json.dumps({"type": "FeatureCollection", "features": features}, separators=(",", ":"))
    )
    reported = sum(1 for county in counties if county["spendingReported"])
    print(f"counties {len(counties)}, spending reported {reported}")
    print(f"georgia.json {(OUT / 'georgia.json').stat().st_size:,} bytes")
    print(f"counties.geojson {(OUT / 'counties.geojson').stat().st_size:,} bytes")


if __name__ == "__main__":
    main()
