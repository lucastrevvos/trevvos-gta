import type { StyleSpecification } from 'maplibre-gl'
import { createBuildingsLayer } from './buildings3d'

// Estilo original Trevvos; a camada 3D só é habilitada por ação explícita.
export function createUrbanStyle(): StyleSpecification {
  return {
    version: 8,
    name: 'Trevvos — Noite Atlântica',
    light: { anchor: 'viewport', color: '#f0e4cb', intensity: 0.45, position: [1.5, 210, 35] },
    glyphs: 'https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf',
    sources: { city: { type: 'vector', url: 'https://tiles.openfreemap.org/planet' } },
    layers: [
      { id: 'night', type: 'background', paint: { 'background-color': '#161d27' } },
      {
        id: 'green-areas', type: 'fill', source: 'city', 'source-layer': 'landcover',
        paint: { 'fill-color': '#1d3436', 'fill-opacity': 0.65 },
      },
      {
        id: 'parks', type: 'fill', source: 'city', 'source-layer': 'park',
        paint: { 'fill-color': '#234342', 'fill-opacity': 0.65 },
      },
      {
        id: 'water', type: 'fill', source: 'city', 'source-layer': 'water',
        paint: { 'fill-color': '#0a1421' },
      },
      {
        id: 'waterways', type: 'line', source: 'city', 'source-layer': 'waterway',
        paint: { 'line-color': '#22404e', 'line-width': 1.5 },
      },
      {
        id: 'road-casing', type: 'line', source: 'city', 'source-layer': 'transportation',
        filter: ['in', ['get', 'class'], ['literal', ['motorway', 'trunk', 'primary', 'secondary', 'tertiary', 'minor', 'service']]],
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: { 'line-color': '#111820', 'line-width': ['interpolate', ['linear'], ['zoom'], 10, 1.5, 16, 8] },
      },
      {
        id: 'local-roads', type: 'line', source: 'city', 'source-layer': 'transportation',
        filter: ['in', ['get', 'class'], ['literal', ['tertiary', 'minor', 'service']]],
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: { 'line-color': '#626c79', 'line-width': ['interpolate', ['linear'], ['zoom'], 10, 0.3, 16, 3] },
      },
      {
        id: 'main-roads', type: 'line', source: 'city', 'source-layer': 'transportation',
        filter: ['in', ['get', 'class'], ['literal', ['motorway', 'trunk', 'primary', 'secondary']]],
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: { 'line-color': '#d5b576', 'line-width': ['interpolate', ['linear'], ['zoom'], 8, 0.5, 13, 2, 17, 6] },
      },
      {
        id: 'paths', type: 'line', source: 'city', 'source-layer': 'transportation', minzoom: 14,
        filter: ['in', ['get', 'class'], ['literal', ['path', 'track']]],
        paint: { 'line-color': '#7c8c87', 'line-width': 1, 'line-dasharray': [2, 2] },
      },
      createBuildingsLayer(),
      {
        id: 'street-names', type: 'symbol', source: 'city', 'source-layer': 'transportation_name', minzoom: 12,
        layout: {
          'symbol-placement': 'line',
          'text-field': ['coalesce', ['get', 'name:latin'], ['get', 'name']],
          'text-font': ['Noto Sans Regular'],
          'text-size': ['interpolate', ['linear'], ['zoom'], 12, 10, 17, 13],
        },
        paint: { 'text-color': '#c9cdd0', 'text-halo-color': '#171e29', 'text-halo-width': 1.5 },
      },
      {
        id: 'places', type: 'symbol', source: 'city', 'source-layer': 'place',
        layout: {
          'text-field': ['coalesce', ['get', 'name:latin'], ['get', 'name']],
          'text-font': ['Noto Sans Regular'],
          'text-size': ['interpolate', ['linear'], ['zoom'], 8, 12, 15, 17],
          'text-letter-spacing': 0.1, 'text-max-width': 9,
        },
        paint: { 'text-color': '#eee8d6', 'text-halo-color': '#111a25', 'text-halo-width': 2 },
      },
      {
        id: 'points-of-interest', type: 'symbol', source: 'city', 'source-layer': 'poi', minzoom: 15,
        layout: {
          'text-field': ['coalesce', ['get', 'name:latin'], ['get', 'name']],
          'text-font': ['Noto Sans Regular'], 'text-size': 11, 'text-max-width': 8,
        },
        paint: { 'text-color': '#8bc8c5', 'text-halo-color': '#111a25', 'text-halo-width': 1.5 },
      },
    ],
  }
}
