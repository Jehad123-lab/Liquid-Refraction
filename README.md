# PrismaHarmonics 3D

An interactive 3D WebGL glass xylophone helix with GPGPU fluid dynamics simulation, custom GLSL shaders, optical refraction, and polyphonic Web Audio.

## Features

- **Instanced Glass Helix & Parametric Layouts**: 64+ bars rendered in a single draw call, posed dynamically with custom instance transforms supporting Helix, DNA Double Helix, Wave, and Tower layouts.
- **Continuous Scroll Conveyor**: Smooth, endless scroll wrapping using phase offset calculations, providing seamless navigation through pitch scales.
- **Frosted Transmission & Custom Glass Shaders**: Real-time optical refraction, Fresnel reflectance, chromatic dispersion, and thin-film iridescence rendered in custom GLSL fragment shaders.
- **GPGPU Fluid Dynamics Simulation**: Interactive cursor-driven fluid velocity solver that injects fluid swirls into the glass shading and visual feedback.
- **Polyphonic Web Audio Engine**: Pitch-shifted pentatonic sampler with low-latency Web Audio API execution, iOS audio session handling, and auto-sweep demo mode.
- **Interactive Preset Selector & Live Tuning**: Switchable 3D geometries (Crystal Prism, Orb, Chime, Pyramid, Petal, Gem) with custom color gradients, layout modes, auto-scroll, and auto-sweep controls.

## Project Structure

```
src/
├── js/
│   ├── components/
│   │   ├── Stacks/          # Core 3D instanced geometry, helix transforms, audio & picking
│   │   ├── FluidSim.ts      # GPGPU fluid dynamics simulation engine
│   │   └── XylophoneBg.ts   # Dynamic background rendering
│   ├── configs/
│   │   ├── Presets.ts       # Preset configurations & color gradients
│   │   └── XylophoneConfig.ts # Quality settings & global parameters
│   ├── ui/
│   │   ├── PresetSelector.ts# Interactive control panel GUI
│   │   └── SoundToggle.ts   # Audio mute / unmute UI control
│   └── main.ts              # Scene setup, rendering loop, postprocessing pipeline
└── shaders/                 # GLSL shaders for fluid simulation & frosted glass materials
```

## Development

Start the development server:

```bash
npm run dev
```

Type-check and lint:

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

