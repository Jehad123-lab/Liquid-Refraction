import * as THREE from 'three';
import gsap from 'gsap';
import { SCENE_CONFIG } from '../config/sceneConfig';
import type { LiquidUniforms } from '../shaders/displacement';

interface SatelliteData {
  basePos: THREE.Vector3;
  speed: number;
  offset: number;
}

export class BubbleField {
  private readonly meshes: THREE.Mesh[] = [];
  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly raycaster = new THREE.Raycaster();
  private readonly pointer = new THREE.Vector2();
  private readonly currentHoverPos = new THREE.Vector3();

  private targetHover = 0;
  private lastIntersected: THREE.Object3D | null = null;

  constructor(
    private readonly scene: THREE.Scene,
    private readonly material: THREE.Material,
    private readonly onHoverBubble: () => void
  ) {
    this.buildBubbles();
  }

  private buildBubbles(): void {
    const {
      mainRadius,
      mainSegments,
      satelliteCount,
      satelliteMinRadius,
      satelliteMaxRadius,
      satelliteSegments,
      orbitMinRadius,
      orbitMaxRadius,
    } = SCENE_CONFIG.bubbles;

    const mainGeometry = new THREE.SphereGeometry(mainRadius, mainSegments, mainSegments);
    this.geometries.push(mainGeometry);
    const mainBubble = new THREE.Mesh(mainGeometry, this.material);
    this.scene.add(mainBubble);
    this.meshes.push(mainBubble);

    const radiusSpan = satelliteMaxRadius - satelliteMinRadius;
    const orbitSpan = orbitMaxRadius - orbitMinRadius;

    for (let i = 0; i < satelliteCount; i++) {
      const size = satelliteMinRadius + Math.random() * radiusSpan;
      const geometry = new THREE.SphereGeometry(size, satelliteSegments, satelliteSegments);
      this.geometries.push(geometry);

      const mesh = new THREE.Mesh(geometry, this.material);
      const radius = orbitMinRadius + Math.random() * orbitSpan;
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(Math.random() * 2 - 1);

      mesh.position.set(
        radius * Math.sin(phi) * Math.cos(theta),
        radius * Math.sin(phi) * Math.sin(theta),
        radius * Math.cos(phi)
      );

      const userData: SatelliteData = {
        basePos: mesh.position.clone(),
        speed: Math.random() * 0.5 + 0.1,
        offset: Math.random() * Math.PI * 2,
      };
      mesh.userData = userData;

      this.scene.add(mesh);
      this.meshes.push(mesh);
    }
  }

  public handlePointerMove(clientX: number, clientY: number, camera: THREE.Camera): void {
    this.pointer.x = (clientX / window.innerWidth) * 2 - 1;
    this.pointer.y = -(clientY / window.innerHeight) * 2 + 1;

    this.raycaster.setFromCamera(this.pointer, camera);
    const intersects = this.raycaster.intersectObjects(this.meshes);

    if (intersects.length > 0) {
      const hit = intersects[0];
      this.targetHover = 1;

      gsap.to(this.currentHoverPos, {
        x: hit.point.x,
        y: hit.point.y,
        z: hit.point.z,
        duration: SCENE_CONFIG.bubbles.hoverTweenDuration,
        ease: 'power2.out',
        overwrite: 'auto',
      });

      if (this.lastIntersected !== hit.object) {
        this.onHoverBubble();
        this.lastIntersected = hit.object;
      }
    } else {
      this.targetHover = 0;
      this.lastIntersected = null;
    }
  }

  public update(elapsedTime: number, uniforms: LiquidUniforms): void {
    uniforms.uTime.value = elapsedTime;
    uniforms.uHover.value +=
      (this.targetHover - uniforms.uHover.value) * SCENE_CONFIG.bubbles.hoverSmoothness;
    uniforms.uHoverPos.value.copy(this.currentHoverPos);

    for (let i = 1; i < this.meshes.length; i++) {
      const bubble = this.meshes[i];
      const data = bubble.userData as SatelliteData;

      bubble.position.x =
        data.basePos.x + Math.sin(elapsedTime * data.speed + data.offset) * 0.5;
      bubble.position.y =
        data.basePos.y + Math.cos(elapsedTime * data.speed * 1.2 + data.offset) * 0.5;
      bubble.position.z =
        data.basePos.z + Math.sin(elapsedTime * data.speed * 0.8 + data.offset) * 0.5;
    }
  }

  public dispose(): void {
    gsap.killTweensOf(this.currentHoverPos);
    for (const mesh of this.meshes) {
      this.scene.remove(mesh);
    }
    for (const geometry of this.geometries) {
      geometry.dispose();
    }
    this.meshes.length = 0;
    this.geometries.length = 0;
  }
}
