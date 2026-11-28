# Liquid Refraction

An interactive 3D WebGL experiment featuring realistic liquid refractions, procedural GLSL Simplex noise displacement, optical transmission with chromatic dispersion, post-processing bloom, and responsive Web Audio chimes.

## Features

- **Physical Liquid Refraction**: `MeshPhysicalMaterial` configured with water-like IOR (`1.33`), transmission, thickness, clearcoat, and chromatic dispersion.
- **Custom GLSL Vertex Displacement**: 3D Simplex noise ripples with real-time analytical normal recalculation and cursor-reactive surface bulging.
- **Orbiting Bubble Field**: Central hero sphere surrounded by smoothly drifting satellite liquid droplets with raycast hover detection.
- **Post-Processing Pipeline**: `EffectComposer` with `RenderPass`, `UnrealBloomPass`, and ACES Filmic tone mapping.
- **Responsive Web Audio**: Synthesized sine chimes triggered cleanly on bubble hover transitions.

## Project Structure

```text
src/
├── audio/
│   └── SoundEngine.ts       # Web Audio API unlock & hover chime synthesis
├── config/
│   └── sceneConfig.ts       # Centralized camera, lighting, material, and audio settings
├── scene/
│   ├── BubbleField.ts       # Hero + satellite spheres, raycasting, and motion updates
│   ├── EnvironmentLoader.ts # Equirectangular environment loader with procedural fallback
│   └── LiquidApp.ts         # Three.js scene, post-processing, timer, and lifecycle
├── shaders/
│   └── displacement.ts      # GLSL Simplex noise & surface displacement shader hook
├── styles/
│   └── main.css             # Canvas and loading overlay styles
└── main.ts                  # Application entry point
```

## Development

Start the development server:

```bash
npm run dev
```

Type-check:

```bash
npm run lint
```

## Production Build

Build for production:

```bash
npm run build
```

Preview production build:

```bash
npm run preview
```

## License

[MIT](LICENSE)
