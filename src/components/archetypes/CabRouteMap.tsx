'use client';

import React, { useEffect, useRef } from 'react';
import 'leaflet/dist/leaflet.css';

export interface MapPoint {
  lat: number;
  lng: number;
}

export default function CabRouteMap({
  pickupCoords,
  dropCoords,
  routePoints,
  cityCenter,
  distanceKm,
  durationMins,
}: {
  pickupCoords: MapPoint | null;
  dropCoords: MapPoint | null;
  routePoints: [number, number][];
  cityCenter?: MapPoint | null;
  distanceKm?: number;
  durationMins?: number | null;
}) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<any>(null);
  const layerRef = useRef<any>(null);

  useEffect(() => {
    let active = true;
    (async () => {
      if (!containerRef.current) return;
      const L = (await import('leaflet')).default;
      if (!active || !containerRef.current) return;

      if (!mapRef.current) {
        const center: [number, number] = pickupCoords
          ? [pickupCoords.lat, pickupCoords.lng]
          : dropCoords
          ? [dropCoords.lat, dropCoords.lng]
          : cityCenter
          ? [cityCenter.lat, cityCenter.lng]
          : [13.0827, 80.2707];

        const map = L.map(containerRef.current, {
          center,
          zoom: 13,
          zoomControl: true,
          attributionControl: false,
        });

        L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
          maxZoom: 19,
        }).addTo(map);

        mapRef.current = map;
        layerRef.current = L.layerGroup().addTo(map);
      }

      const map = mapRef.current;
      const layer = layerRef.current;
      layer.clearLayers();

      const bounds: [number, number][] = [];

      const makePinIcon = (fill: string) =>
        L.divIcon({
          className: '',
          html: `<svg width="28" height="36" viewBox="0 0 28 36" fill="none" xmlns="http://www.w3.org/2000/svg" style="filter:drop-shadow(0 2px 4px rgba(0,0,0,0.32));">
            <path d="M14 0C6.268 0 0 6.268 0 14c0 9.625 14 22 14 22s14-12.375 14-22C28 6.268 21.732 0 14 0z" fill="${fill}"/>
            <circle cx="14" cy="14" r="5.5" fill="#ffffff"/>
          </svg>`,
          iconSize: [28, 36],
          iconAnchor: [14, 36],
        });

      if (pickupCoords) {
        L.marker([pickupCoords.lat, pickupCoords.lng], { icon: makePinIcon('#10b981') }).addTo(layer);
        bounds.push([pickupCoords.lat, pickupCoords.lng]);
      }

      if (dropCoords) {
        L.marker([dropCoords.lat, dropCoords.lng], { icon: makePinIcon('#ff6325') }).addTo(layer);
        bounds.push([dropCoords.lat, dropCoords.lng]);
      }

      if (routePoints.length >= 2) {
        L.polyline(routePoints, {
          color: '#ff6325',
          weight: 4,
          opacity: 0.9,
        }).addTo(layer);
        routePoints.forEach((pt) => bounds.push(pt));
      }

      if (bounds.length >= 2) {
        map.fitBounds(bounds, { padding: [32, 32], maxZoom: 15 });
      } else if (bounds.length === 1) {
        map.setView(bounds[0], 14);
      } else if (cityCenter) {
        map.setView([cityCenter.lat, cityCenter.lng], 12);
      }
    })();

    return () => {
      active = false;
    };
  }, [pickupCoords, dropCoords, routePoints, cityCenter]);

  useEffect(() => {
    return () => {
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
      }
    };
  }, []);

  return (
    <div className="relative overflow-hidden rounded-2xl border border-slate-200 bg-slate-100 shadow-xs">
      <div ref={containerRef} className="h-44 w-full z-0" />
      {pickupCoords && dropCoords && distanceKm && (
        <div className="absolute bottom-2.5 left-2.5 z-[400] inline-flex items-center gap-2 rounded-full bg-white/95 px-3 py-1 text-[11px] font-black text-[#0A3161] shadow-md border border-slate-200">
          <span className="h-2 w-2 rounded-full bg-[#ff6325]" />
          <span>{distanceKm} km</span>
          {durationMins ? <span className="text-slate-500 font-bold">• ~{durationMins} min</span> : null}
        </div>
      )}
    </div>
  );
}

