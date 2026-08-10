import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import gsap from 'gsap';

// Set up scene
const scene = new THREE.Scene();

// Camera
const camera = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 0.1, 100);
camera.position.set(0, 0, 8);

// Renderer
const container = document.getElementById('canvas-container')!;
const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;
container.appendChild(renderer.domElement);

// Post-processing
const composer = new EffectComposer(renderer);
const renderPass = new RenderPass(scene, camera);
composer.addPass(renderPass);

const bloomPass = new UnrealBloomPass(new THREE.Vector2(window.innerWidth, window.innerHeight), 0.2, 0.5, 0.9);
composer.addPass(bloomPass);

// Controls
const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.05;

// Lights (important for physical material)
const ambientLight = new THREE.AmbientLight(0xffffff, 0.8);
scene.add(ambientLight);

const dirLight = new THREE.DirectionalLight(0xffffff, 3.0);
dirLight.position.set(5, 5, 5);
scene.add(dirLight);

const dirLight2 = new THREE.DirectionalLight(0xaaddff, 1.5);
dirLight2.position.set(-5, -5, -5);
scene.add(dirLight2);

// Load Texture
const textureLoader = new THREE.TextureLoader();
const bgUrl = 'https://raw.githubusercontent.com/prinzipiell/tsl/main/garden-anomaly/equiRectGarden.jpg';

let envTexture: THREE.Texture;

// GLSL Chunks
const noiseChunk = `
// Simplex noise function
vec4 permute(vec4 x) { return mod(((x*34.0)+1.0)*x, 289.0); }
vec4 taylorInvSqrt(vec4 r) { return 1.79284291400159 - 0.85373472095314 * r; }
float snoise(vec3 v){
  const vec2  C = vec2(1.0/6.0, 1.0/3.0) ;
  const vec4  D = vec4(0.0, 0.5, 1.0, 2.0);
  vec3 i  = floor(v + dot(v, C.yyy) );
  vec3 x0 = v - i + dot(i, C.xxx) ;
  vec3 g = step(x0.yzx, x0.xyz);
  vec3 l = 1.0 - g;
  vec3 i1 = min( g.xyz, l.zxy );
  vec3 i2 = max( g.xyz, l.zxy );
  vec3 x1 = x0 - i1 + C.xxx;
  vec3 x2 = x0 - i2 + C.yyy;
  vec3 x3 = x0 - D.yyy;
  i = mod(i, 289.0 );
  vec4 p = permute( permute( permute(
             i.z + vec4(0.0, i1.z, i2.z, 1.0 ))
           + i.y + vec4(0.0, i1.y, i2.y, 1.0 ))
           + i.x + vec4(0.0, i1.x, i2.x, 1.0 ));
  float n_ = 0.142857142857;
  vec3  ns = n_ * D.wyz - D.xzx;
  vec4 j = p - 49.0 * floor(p * ns.z * ns.z);
  vec4 x_ = floor(j * ns.z);
  vec4 y_ = floor(j - 7.0 * x_ );
  vec4 x = x_ *ns.x + ns.yyyy;
  vec4 y = y_ *ns.x + ns.yyyy;
  vec4 h = 1.0 - abs(x) - abs(y);
  vec4 b0 = vec4( x.xy, y.xy );
  vec4 b1 = vec4( x.zw, y.zw );
  vec4 s0 = floor(b0)*2.0 + 1.0;
  vec4 s1 = floor(b1)*2.0 + 1.0;
  vec4 sh = -step(h, vec4(0.0));
  vec4 a0 = b0.xzyw + s0.xzyw*sh.xxyy ;
  vec4 a1 = b1.xzyw + s1.xzyw*sh.zzww ;
  vec3 p0 = vec3(a0.xy,h.x);
  vec3 p1 = vec3(a0.zw,h.y);
  vec3 p2 = vec3(a1.xy,h.z);
  vec3 p3 = vec3(a1.zw,h.w);
  vec4 norm = taylorInvSqrt(vec4(dot(p0,p0), dot(p1,p1), dot(p2, p2), dot(p3,p3)));
  p0 *= norm.x;
  p1 *= norm.y;
  p2 *= norm.z;
  p3 *= norm.w;
  vec4 m = max(0.6 - vec4(dot(x0,x0), dot(x1,x1), dot(x2,x2), dot(x3,x3)), 0.0);
  m = m * m;
  return 42.0 * dot( m*m, vec4( dot(p0,x0), dot(p1,x1), dot(p2,x2), dot(p3,x3) ) );
}
`;

const getDisplacementChunk = `
uniform float uTime;
uniform float uHover;
uniform vec3 uHoverPos;

float getDisplacement(vec3 p, vec3 worldP) {
    float noise = snoise(p * 1.5 + uTime * 0.4 + worldP * 0.1) * 0.12;
    float dist = distance(worldP, uHoverPos);
    float influence = smoothstep(2.5, 0.0, dist) * uHover;
    return noise + influence * 0.3;
}
`;

const customUniforms = {
    uTime: { value: 0 },
    uHover: { value: 0 },
    uHoverPos: { value: new THREE.Vector3() }
};

const material = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    transmission: 1.0,
    opacity: 1.0,
    metalness: 0.0,
    roughness: 0.0,
    ior: 1.33, // Water IOR
    thickness: 1.5,
    specularIntensity: 2.0,
    clearcoat: 1.0,
    clearcoatRoughness: 0.0,
    dispersion: 1.0,
    envMapIntensity: 1.2,
    transparent: true,
    attenuationColor: new THREE.Color(0x88ccff),
    attenuationDistance: 2.0,
});

material.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = customUniforms.uTime;
    shader.uniforms.uHover = customUniforms.uHover;
    shader.uniforms.uHoverPos = customUniforms.uHoverPos;

    shader.vertexShader = shader.vertexShader.replace(
        '#include <common>',
        `
        #include <common>
        ${noiseChunk}
        ${getDisplacementChunk}
        `
    );

    shader.vertexShader = shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
        vec3 pos = position;
        vec4 worldP = modelMatrix * vec4(pos, 1.0);
        
        float offset = 0.01;
        vec3 tangent = cross(normal, vec3(0.0, 1.0, 0.0));
        if (length(tangent) < 0.1) {
            tangent = cross(normal, vec3(1.0, 0.0, 0.0));
        }
        tangent = normalize(tangent);
        vec3 bitangent = normalize(cross(normal, tangent));
        
        vec3 p1 = pos + tangent * offset;
        vec3 p2 = pos + bitangent * offset;
        
        vec4 worldP1 = modelMatrix * vec4(p1, 1.0);
        vec4 worldP2 = modelMatrix * vec4(p2, 1.0);
        
        float d0 = getDisplacement(pos, worldP.xyz);
        float d1 = getDisplacement(p1, worldP1.xyz);
        float d2 = getDisplacement(p2, worldP2.xyz);
        
        vec3 pos0 = pos + normal * d0;
        vec3 pos1 = p1 + normal * d1;
        vec3 pos2 = p2 + normal * d2;
        
        objectNormal = normalize(cross(pos1 - pos0, pos2 - pos0));
        vec3 transformed = pos0;
        `
    );
};

const bubbles: THREE.Mesh[] = [];

textureLoader.load(bgUrl, (texture) => {
    texture.mapping = THREE.EquirectangularReflectionMapping;
    texture.colorSpace = THREE.SRGBColorSpace;
    envTexture = texture;
    
    scene.background = texture;
    scene.environment = texture;
    
    document.getElementById('loader')!.style.opacity = '0';
    setTimeout(() => {
        document.getElementById('loader')!.style.display = 'none';
    }, 500);
    
    initBubbles();
});

function initBubbles() {
    // Main bubble
    const geometry = new THREE.SphereGeometry(1.5, 128, 128);
    const mainBubble = new THREE.Mesh(geometry, material);
    scene.add(mainBubble);
    bubbles.push(mainBubble);
    
    // Satellite bubbles
    for(let i=0; i<15; i++) {
        const size = Math.random() * 0.25 + 0.1;
        const geom = new THREE.SphereGeometry(size, 64, 64);
        const mesh = new THREE.Mesh(geom, material);
        
        const radius = 2.0 + Math.random() * 1.5;
        const theta = Math.random() * Math.PI * 2;
        const phi = Math.acos((Math.random() * 2) - 1);
        
        mesh.position.set(
            radius * Math.sin(phi) * Math.cos(theta),
            radius * Math.sin(phi) * Math.sin(theta),
            radius * Math.cos(phi)
        );
        
        mesh.userData = {
            basePos: mesh.position.clone(),
            speed: Math.random() * 0.5 + 0.1,
            offset: Math.random() * Math.PI * 2
        };
        
        scene.add(mesh);
        bubbles.push(mesh);
    }
}

// Raycaster for interaction
const raycaster = new THREE.Raycaster();
const mouse = new THREE.Vector2();
let targetHover = 0;
let currentHoverPos = new THREE.Vector3();

let lastIntersected: THREE.Object3D | null = null;

window.addEventListener('mousemove', (e) => {
    mouse.x = (e.clientX / window.innerWidth) * 2 - 1;
    mouse.y = -(e.clientY / window.innerHeight) * 2 + 1;
    
    raycaster.setFromCamera(mouse, camera);
    const intersects = raycaster.intersectObjects(bubbles);
    
    if (intersects.length > 0) {
        targetHover = 1;
        gsap.to(currentHoverPos, {
            x: intersects[0].point.x,
            y: intersects[0].point.y,
            z: intersects[0].point.z,
            duration: 0.5,
            ease: "power2.out"
        });
        
        if (lastIntersected !== intersects[0].object) {
            playHoverSound(1.0);
            lastIntersected = intersects[0].object;
        }
    } else {
        targetHover = 0;
        lastIntersected = null;
    }
});

// Animation Loop
const clock = new THREE.Clock();

function animate() {
    requestAnimationFrame(animate);
    
    const elapsedTime = clock.getElapsedTime();
    
    // Update main uniforms
    customUniforms.uTime.value = elapsedTime;
    
    // Smooth hover interpolation
    customUniforms.uHover.value += (targetHover - customUniforms.uHover.value) * 0.1;
    customUniforms.uHoverPos.value.copy(currentHoverPos);
    
    // Animate smaller bubbles
    for (let i = 1; i < bubbles.length; i++) {
        const bubble = bubbles[i];
        const data = bubble.userData;
        
        bubble.position.x = data.basePos.x + Math.sin(elapsedTime * data.speed + data.offset) * 0.5;
        bubble.position.y = data.basePos.y + Math.cos(elapsedTime * data.speed * 1.2 + data.offset) * 0.5;
        bubble.position.z = data.basePos.z + Math.sin(elapsedTime * data.speed * 0.8 + data.offset) * 0.5;
    }
    
    controls.update();
    composer.render();
}

animate();

// Resize handler
window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
    composer.setSize(window.innerWidth, window.innerHeight);
});

// Sound
let audioContext: AudioContext;
let audioInitialized = false;

function initAudio() {
    if (!audioContext) {
        audioContext = new (window.AudioContext || (window as any).webkitAudioContext)();
    }
    if (audioContext.state === 'suspended') {
        audioContext.resume();
    }
    audioInitialized = true;
}

window.addEventListener('mousedown', () => {
    if (!audioInitialized) {
        initAudio();
    }
}, { once: true });

function playHoverSound(intensity: number) {
    if (!audioInitialized || !audioContext) return;
    const osc = audioContext.createOscillator();
    const gain = audioContext.createGain();
    
    osc.type = 'sine';
    osc.frequency.setValueAtTime(600 + Math.random() * 400, audioContext.currentTime);
    
    gain.gain.setValueAtTime(0, audioContext.currentTime);
    gain.gain.linearRampToValueAtTime(0.05 * intensity, audioContext.currentTime + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, audioContext.currentTime + 0.8);
    
    osc.connect(gain);
    gain.connect(audioContext.destination);
    
    osc.start();
    osc.stop(audioContext.currentTime + 0.8);
}
