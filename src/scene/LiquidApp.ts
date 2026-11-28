import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { SCENE_CONFIG } from '../config/sceneConfig';
import { applyLiquidDisplacement, createLiquidUniforms } from '../shaders/displacement';
import { SoundEngine } from '../audio/SoundEngine';
import { buildEnvironment, loadEnvironmentTexture } from './EnvironmentLoader';
import { BubbleField } from './BubbleField';

export class LiquidApp {
  private readonly scene: THREE.Scene;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly composer: EffectComposer;
  private readonly bloomPass: UnrealBloomPass;
  private readonly controls: OrbitControls;
  private readonly material: THREE.MeshPhysicalMaterial;
  private readonly uniforms = createLiquidUniforms();
  private readonly timer = new THREE.Timer();
  private readonly soundEngine = new SoundEngine();

  private bubbleField: BubbleField | null = null;
  private envTexture: THREE.Texture | null = null;
  private pmremTarget: THREE.WebGLRenderTarget | null = null;
  private animationFrameId: number | null = null;
  private disposed = false;

  private readonly onPointerMoveBound = (event: PointerEvent): void => {
    this.bubbleField?.handlePointerMove(event.clientX, event.clientY, this.camera);
  };

  private readonly onResizeBound = (): void => {
    this.handleResize();
  };

  constructor(
    private readonly container: HTMLElement,
    private readonly loaderElement: HTMLElement | null
  ) {
    this.scene = new THREE.Scene();

    const { fov, near, far, position } = SCENE_CONFIG.camera;
    this.camera = new THREE.PerspectiveCamera(
      fov,
      window.innerWidth / window.innerHeight,
      near,
      far
    );
    this.camera.position.set(...position);

    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
    this.renderer.setPixelRatio(
      Math.min(window.devicePixelRatio, SCENE_CONFIG.renderer.maxPixelRatio)
    );
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = SCENE_CONFIG.renderer.toneMappingExposure;
    this.container.appendChild(this.renderer.domElement);

    this.composer = new EffectComposer(this.renderer);
    this.composer.addPass(new RenderPass(this.scene, this.camera));

    const { strength, radius, threshold } = SCENE_CONFIG.bloom;
    this.bloomPass = new UnrealBloomPass(
      new THREE.Vector2(window.innerWidth, window.innerHeight),
      strength,
      radius,
      threshold
    );
    this.composer.addPass(this.bloomPass);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = SCENE_CONFIG.controls.enableDamping;
    this.controls.dampingFactor = SCENE_CONFIG.controls.dampingFactor;

    this.setupLights();

    this.material = this.createLiquidMaterial();
    applyLiquidDisplacement(this.material, this.uniforms);

    this.timer.connect(document);

    window.addEventListener('pointermove', this.onPointerMoveBound);
    window.addEventListener('resize', this.onResizeBound);

    void this.initScene();
    this.startLoop();
  }

  private setupLights(): void {
    const {
      ambientColor,
      ambientIntensity,
      keyColor,
      keyIntensity,
      keyPosition,
      fillColor,
      fillIntensity,
      fillPosition,
    } = SCENE_CONFIG.lights;

    this.scene.add(new THREE.AmbientLight(ambientColor, ambientIntensity));

    const keyLight = new THREE.DirectionalLight(keyColor, keyIntensity);
    keyLight.position.set(...keyPosition);
    this.scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight(fillColor, fillIntensity);
    fillLight.position.set(...fillPosition);
    this.scene.add(fillLight);
  }

  private createLiquidMaterial(): THREE.MeshPhysicalMaterial {
    const m = SCENE_CONFIG.material;
    return new THREE.MeshPhysicalMaterial({
      color: m.color,
      transmission: m.transmission,
      opacity: m.opacity,
      metalness: m.metalness,
      roughness: m.roughness,
      ior: m.ior,
      thickness: m.thickness,
      specularIntensity: m.specularIntensity,
      clearcoat: m.clearcoat,
      clearcoatRoughness: m.clearcoatRoughness,
      dispersion: m.dispersion,
      envMapIntensity: m.envMapIntensity,
      transparent: true,
      attenuationColor: new THREE.Color(m.attenuationColor),
      attenuationDistance: m.attenuationDistance,
    });
  }

  private async initScene(): Promise<void> {
    const texture = await loadEnvironmentTexture(SCENE_CONFIG.environmentUrl);
    if (this.disposed) {
      texture.dispose();
      return;
    }

    const { backgroundTexture, pmremTarget } = buildEnvironment(this.renderer, texture);
    if (this.disposed) {
      backgroundTexture.dispose();
      pmremTarget.dispose();
      return;
    }

    this.envTexture = backgroundTexture;
    this.pmremTarget = pmremTarget;
    this.scene.background = backgroundTexture;
    this.scene.environment = pmremTarget.texture;

    this.bubbleField = new BubbleField(this.scene, this.material, () => {
      this.soundEngine.playHoverChime(1.0);
    });

    this.dismissLoader();
  }

  private dismissLoader(): void {
    if (!this.loaderElement) return;
    this.loaderElement.style.opacity = '0';
    window.setTimeout(() => {
      if (this.loaderElement) {
        this.loaderElement.style.display = 'none';
      }
    }, 500);
  }

  private handleResize(): void {
    const width = window.innerWidth;
    const height = window.innerHeight;
    const pixelRatio = Math.min(
      window.devicePixelRatio,
      SCENE_CONFIG.renderer.maxPixelRatio
    );

    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();

    this.renderer.setPixelRatio(pixelRatio);
    this.renderer.setSize(width, height);

    this.composer.setPixelRatio(pixelRatio);
    this.composer.setSize(width, height);
    this.bloomPass.setSize(width, height);
  }

  private startLoop(): void {
    const animate = (timestamp: number): void => {
      if (this.disposed) return;
      this.animationFrameId = requestAnimationFrame(animate);

      this.timer.update(timestamp);
      const elapsedTime = this.timer.getElapsed();

      this.bubbleField?.update(elapsedTime, this.uniforms);
      this.controls.update();
      this.composer.render();
    };

    this.animationFrameId = requestAnimationFrame(animate);
  }

  public dispose(): void {
    this.disposed = true;
    if (this.animationFrameId !== null) {
      cancelAnimationFrame(this.animationFrameId);
    }

    window.removeEventListener('pointermove', this.onPointerMoveBound);
    window.removeEventListener('resize', this.onResizeBound);

    this.timer.dispose();
    this.bubbleField?.dispose();
    this.soundEngine.dispose();
    this.controls.dispose();
    this.material.dispose();
    this.pmremTarget?.dispose();
    this.envTexture?.dispose();
    this.composer.dispose();
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }
}
