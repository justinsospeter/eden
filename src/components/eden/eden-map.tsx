"use client"

import React, { useEffect, useRef } from "react"
import type { Map as LeafletMap, Marker as LeafletMarker } from "leaflet"
import type { NearbyPlace } from "@/lib/data/property"

type EdenMapProps = {
  propertyLat: number
  propertyLng: number
  propertyName: string
  locationLabel: string
  places: NearbyPlace[]
  selectedPlaceId: string | null
  onSelectPlace?: (placeId: string | null) => void
  heightClass?: string
}

export default function EdenMap({
  propertyLat,
  propertyLng,
  propertyName,
  locationLabel,
  places,
  selectedPlaceId,
  onSelectPlace,
  heightClass = "h-[440px] md:h-[520px]",
}: EdenMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null)
  const mapRef = useRef<LeafletMap | null>(null)
  const markersRef = useRef<Map<string, LeafletMarker>>(new Map())

  useEffect(() => {
    let cancelled = false

    async function initMap() {
      if (!containerRef.current || mapRef.current) return
      const L = (await import("leaflet")).default
      if (cancelled || !containerRef.current) return

      const map = L.map(containerRef.current, {
        center: [propertyLat, propertyLng],
        zoom: 14,
        scrollWheelZoom: false,
        zoomControl: true,
      })

      L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        attribution: "&copy; OpenStreetMap contributors",
        maxZoom: 18,
      }).addTo(map)

      // Subtle 1km walking radius ring around Eden
      L.circle([propertyLat, propertyLng], {
        radius: 650,
        color: "#171717",
        weight: 1,
        dashArray: "4 4",
        fillColor: "#171717",
        fillOpacity: 0.04,
      }).addTo(map)

      // Primary EDEN architectural pin
      const homeIcon = L.divIcon({
        className: "eden-home-marker",
        html: `<div style="
          background:#171717;
          color:#ECEDE7;
          padding:5px 10px;
          font-family:Courier New,monospace;
          font-size:10px;
          letter-spacing:0.12em;
          text-transform:uppercase;
          white-space:nowrap;
          border:1px solid #ECEDE7;
          transform:translate(-50%,-50%);
          display:inline-flex;
          align-items:center;
          gap:5px;
        "><span style="width:5px;height:5px;border-radius:9999px;background:#ECEDE7;display:inline-block;"></span>${propertyName}</div>`,
        iconSize: [0, 0],
      })

      L.marker([propertyLat, propertyLng], { icon: homeIcon, zIndexOffset: 500 })
        .addTo(map)
        .bindPopup(
          `<div style="padding:2px 0;">
            <strong style="font-size:11px;letter-spacing:0.08em;text-transform:uppercase;">${propertyName}</strong><br/>
            <span style="font-size:10.5px;opacity:0.75;">${locationLabel}</span>
          </div>`
        )

      // Numbered nearby place pins
      places.forEach((place, idx) => {
        const num = String(idx + 1).padStart(2, "0")
        const icon = L.divIcon({
          className: "eden-nearby-marker",
          html: `<div style="
            background:#ECEDE7;
            color:#171717;
            border:1px solid #171717;
            width:24px;
            height:24px;
            border-radius:9999px;
            display:flex;
            align-items:center;
            justify-content:center;
            font-family:Courier New,monospace;
            font-size:9.5px;
            font-weight:700;
            transform:translate(-50%,-50%);
            cursor:pointer;
          ">${num}</div>`,
          iconSize: [0, 0],
        })

        const marker = L.marker([place.lat, place.lng], { icon })
          .addTo(map)
          .bindPopup(
            `<div style="max-width:210px;">
              <div style="font-size:9px;text-transform:uppercase;letter-spacing:0.06em;opacity:0.6;">${place.category} · ${place.travelTime} ${place.travelMode}</div>
              <div style="font-size:11.5px;font-weight:700;margin:3px 0;">${place.name}</div>
              <div style="font-size:10.5px;line-height:1.45;opacity:0.85;">${place.hostTip}</div>
            </div>`
          )

        marker.on("click", () => {
          onSelectPlace?.(place.id)
        })

        markersRef.current.set(place.id, marker)
      })

      mapRef.current = map
      // Ensure tiles size cleanly inside tab transition
      setTimeout(() => {
        if (!cancelled && mapRef.current) {
          mapRef.current.invalidateSize()
        }
      }, 220)
    }

    const markers = markersRef.current
    initMap()

    return () => {
      cancelled = true
      if (mapRef.current) {
        mapRef.current.remove()
        mapRef.current = null
      }
      markers.clear()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [propertyLat, propertyLng])

  useEffect(() => {
    const map = mapRef.current
    if (!map) return

    if (!selectedPlaceId) {
      map.flyTo([propertyLat, propertyLng], 14, { duration: 0.65 })
      return
    }

    const place = places.find((p) => p.id === selectedPlaceId)
    const marker = markersRef.current.get(selectedPlaceId)
    if (place && marker) {
      map.flyTo([place.lat, place.lng], 15, { duration: 0.65 })
      marker.openPopup()
    }
  }, [selectedPlaceId, places, propertyLat, propertyLng])

  return (
    <div className={`eden-leaflet-map nr-frame relative w-full overflow-hidden ${heightClass}`}>
      <div ref={containerRef} className="w-full h-full z-0" />
      <div className="absolute top-2.5 right-2.5 z-[400] bg-[#ECEDE7]/95 border border-[#171717] px-2 py-0.5 font-mono text-[8px] sm:text-[8.5px] uppercase tracking-[0.06em] text-[#171717] pointer-events-none max-w-[68%] truncate">
        Approx. pin · Gate code on booking
      </div>
    </div>
  )
}
