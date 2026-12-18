import React, { useEffect, useRef } from 'react';
import L from 'leaflet';

export interface LeafletExtraMarker {
  id: string;
  lat: number;
  lng: number;
  label: string;
  color?: string;
}

interface LeafletSiteMapProps {
  latitude: number;
  longitude: number;
  zoom?: number;
  baseLayer: 'streets' | 'satellite';
  draggablePin?: boolean;
  onPinMove?: (lat: number, lng: number) => void;
  onZoomChange?: (zoom: number) => void;
  extraMarkers?: LeafletExtraMarker[];
  heightClassName?: string;
  primaryPinLabel?: string;
  className?: string;
}

const DARK_GRID_FALLBACK_TILE =
  'data:image/svg+xml;charset=utf-8,' +
  encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256" viewBox="0 0 256 256">
      <rect width="256" height="256" fill="#0b1222"/>
      <path d="M 64 0 V 256 M 128 0 V 256 M 192 0 V 256 M 0 64 H 256 M 0 128 H 256 M 0 192 H 256" stroke="#1e293b" stroke-width="1"/>
      <rect width="256" height="256" fill="none" stroke="#334155" stroke-width="1"/>
    </svg>`
  );

function buildPinIcon(color: string, label?: string, isPrimary = true): L.DivIcon {
  const safeLabel = (label || '').replace(/[<>&"]/g, '').slice(0, 26);
  const size = isPrimary ? 34 : 26;
  return L.divIcon({
    className: 'custom-leaflet-svg-pin',
    iconSize: [size, size],
    iconAnchor: [size / 2, size],
    html: `
      <div style="position:relative;width:${size}px;height:${size}px;display:flex;align-items:center;justify-content:center;cursor:${isPrimary ? 'grab' : 'pointer'};">
        <svg viewBox="0 0 32 32" width="${size}" height="${size}" style="filter:drop-shadow(0 3px 6px rgba(0,0,0,0.65));">
          <path d="M16 2C10.48 2 6 6.48 6 12c0 7.5 10 18 10 18s10-10.5 10-18c0-5.52-4.48-10-10-10z" fill="${color}" stroke="#ffffff" stroke-width="2"/>
          <circle cx="16" cy="12" r="4" fill="#070b14"/>
        </svg>
        ${
          safeLabel
            ? `<div style="position:absolute;top:100%;margin-top:2px;white-space:nowrap;background:rgba(7,11,20,0.92);color:#f8fafc;border:1px solid ${color};border-radius:4px;padding:1px 6px;font-size:10px;font-weight:700;pointer-events:none;">${safeLabel}</div>`
            : ''
        }
      </div>
    `,
  });
}

export const LeafletSiteMap: React.FC<LeafletSiteMapProps> = ({
  latitude,
  longitude,
  zoom = 17,
  baseLayer,
  draggablePin = true,
  onPinMove,
  onZoomChange,
  extraMarkers = [],
  heightClassName = 'h-[320px]',
  primaryPinLabel,
  className = '',
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const tileLayerRef = useRef<L.TileLayer | null>(null);
  const primaryMarkerRef = useRef<L.Marker | null>(null);
  const extraLayerGroupRef = useRef<L.LayerGroup | null>(null);
  const onPinMoveRef = useRef(onPinMove);
  const onZoomChangeRef = useRef(onZoomChange);

  onPinMoveRef.current = onPinMove;
  onZoomChangeRef.current = onZoomChange;

  useEffect(() => {
    const el = containerRef.current;
    if (!el || mapRef.current) return;

    const map = L.map(el, {
      center: [latitude, longitude],
      zoom,
      zoomControl: true,
      attributionControl: true,
    });

    const group = L.layerGroup().addTo(map);
    extraLayerGroupRef.current = group;

    const marker = L.marker([latitude, longitude], {
      draggable: draggablePin,
      icon: buildPinIcon('#f59e0b', primaryPinLabel, true),
    }).addTo(map);

    marker.on('dragend', () => {
      const pos = marker.getLatLng();
      onPinMoveRef.current?.(Number(pos.lat.toFixed(6)), Number(pos.lng.toFixed(6)));
    });

    map.on('click', (e: L.LeafletMouseEvent) => {
      if (!draggablePin) return;
      const lat = Number(e.latlng.lat.toFixed(6));
      const lng = Number(e.latlng.lng.toFixed(6));
      marker.setLatLng([lat, lng]);
      onPinMoveRef.current?.(lat, lng);
    });

    map.on('zoomend', () => {
      onZoomChangeRef.current?.(map.getZoom());
    });

    mapRef.current = map;
    primaryMarkerRef.current = marker;

    const resizeTimer = window.setTimeout(() => {
      map.invalidateSize();
    }, 180);

    const observer =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(() => {
            map.invalidateSize();
          })
        : null;
    observer?.observe(el);

    return () => {
      window.clearTimeout(resizeTimer);
      observer?.disconnect();
      map.remove();
      mapRef.current = null;
      tileLayerRef.current = null;
      primaryMarkerRef.current = null;
      extraLayerGroupRef.current = null;
    };
  }, []);

  // Switch tile layer cleanly between OSM Streets & Esri World Imagery Satellite (Zero API Keys)
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (tileLayerRef.current) {
      map.removeLayer(tileLayerRef.current);
      tileLayerRef.current = null;
    }

    const url =
      baseLayer === 'satellite'
        ? 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}'
        : 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';

    const attribution =
      baseLayer === 'satellite'
        ? 'Imagery: Esri World Imagery (No API Key)'
        : 'Map: OpenStreetMap contributors (No API Key)';

    const layer = L.tileLayer(url, {
      maxZoom: 20,
      minZoom: 3,
      attribution,
      errorTileUrl: DARK_GRID_FALLBACK_TILE,
    }).addTo(map);

    tileLayerRef.current = layer;
  }, [baseLayer]);

  // Sync primary pin position & view
  useEffect(() => {
    const map = mapRef.current;
    const marker = primaryMarkerRef.current;
    if (!map || !marker) return;

    if (Number.isFinite(latitude) && Number.isFinite(longitude)) {
      marker.setLatLng([latitude, longitude]);
      marker.setIcon(buildPinIcon('#f59e0b', primaryPinLabel, true));
      if (marker.dragging) {
        if (draggablePin) marker.dragging.enable();
        else marker.dragging.disable();
      }
      map.setView([latitude, longitude], zoom, { animate: false });
    }
  }, [latitude, longitude, zoom, draggablePin, primaryPinLabel]);

  // Sync extra site/finding markers
  useEffect(() => {
    const group = extraLayerGroupRef.current;
    if (!group) return;
    group.clearLayers();
    extraMarkers.forEach((m) => {
      if (!Number.isFinite(m.lat) || !Number.isFinite(m.lng)) return;
      const lm = L.marker([m.lat, m.lng], {
        draggable: false,
        icon: buildPinIcon(m.color || '#38bdf8', m.label, false),
      });
      lm.bindTooltip(m.label, { direction: 'top' });
      lm.addTo(group);
    });
  }, [extraMarkers]);

  return (
    <div
      ref={containerRef}
      dir="ltr"
      data-testid="leaflet-site-map"
      className={`w-full ${heightClassName} rounded-lg overflow-hidden border border-slate-700/80 bg-[#0b1222] ${className}`}
    />
  );
};

export default LeafletSiteMap;
