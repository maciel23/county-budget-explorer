import { useEffect } from "react"
import { GeoJSON, MapContainer, useMap } from "react-leaflet"
import L from "leaflet"

const FILLS = ["#d7e5da", "#a9cdb6", "#6aa584", "#357a56", "#184833"]

function FitGeorgia({ geo }) {
  const map = useMap()
  useEffect(() => {
    const bounds = L.geoJSON(geo).getBounds()
    if (bounds.isValid()) map.fitBounds(bounds, { padding: [12, 12] })
  }, [geo, map])
  return null
}

function fillFor(value, breaks) {
  if (value == null) return "#e6e0d6"
  let index = 0
  while (index < breaks.length && value > breaks[index]) index += 1
  return FILLS[index]
}

export default function CountyMap({ geo, selectedId, perCapitaById, breaks, onSelect }) {
  return (
    <div className="map-wrap">
      <MapContainer
        center={[32.7, -83.4]}
        zoom={7}
        minZoom={6}
        maxZoom={11}
        scrollWheelZoom
        attributionControl={false}
      >
        <FitGeorgia geo={geo} />
        <GeoJSON
          key={selectedId ?? "none"}
          data={geo}
          style={(feature) => {
            const id = feature.properties.id
            const selected = id === selectedId
            return {
              color: selected ? "#1b1712" : "#f6f3ec",
              weight: selected ? 2.4 : 0.8,
              fillColor: fillFor(perCapitaById.get(id), breaks),
              fillOpacity: 1,
            }
          }}
          onEachFeature={(feature, layer) => {
            const name = feature.properties.name
            layer.bindTooltip(name, { sticky: true, direction: "top" })
            layer.on("click", () => onSelect(feature.properties.id))
          }}
        />
      </MapContainer>
      <ul className="legend" aria-label="Spending per resident">
        <li><i style={{ background: "#e6e0d6" }} /> Not reported</li>
        <li><i style={{ background: FILLS[0] }} /> Lower</li>
        <li><i style={{ background: FILLS[2] }} /> </li>
        <li><i style={{ background: FILLS[4] }} /> Higher</li>
      </ul>
    </div>
  )
}
