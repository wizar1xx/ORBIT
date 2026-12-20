# ORBIT — Space Intelligence Platform

A space monitoring dashboard built with React, TypeScript, Three.js and satellite.js.

## Features

- Interactive 3D Earth visualization
- Satellite tracking and orbital propagation
- Satellite search and filtering
- Favorite satellite collection
- Orbital analytics and charts
- Mission monitoring interface
- CSV reporting
- Responsive dashboard interface

## Technology

- React 19
- TypeScript
- Vite
- Three.js
- React Three Fiber
- React Three Drei
- satellite.js
- Recharts
- Lucide React

## Getting started

```bash
npm install
npm run dev
```

## Production build

```bash
npm run build
npm run preview
```

## Satellite data

The application uses CelesTrak orbital element data where available.
Live availability depends on the external data provider and network access.
Fallback demonstration records must not be treated as current operational data.

## Data limitations

Orbital positions are calculated from TLE data using satellite.js.
Accuracy depends on TLE freshness and propagation conditions.
Space weather and illustrative analytics should be treated as demonstration
content unless connected to a verified operational data provider.

## Project structure

```text
src/
  components/
    Globe.tsx
  data/
    satellites.ts
  App.tsx
  main.tsx
  style.css
```

## License

Add your preferred project license before public distribution.