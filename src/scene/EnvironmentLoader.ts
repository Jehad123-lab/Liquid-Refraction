import * as THREE from 'three';

export interface LoadedEnvironment {
  backgroundTexture: THREE.Texture;
  pmremTarget: THREE.WebGLRenderTarget;
}

function createFallbackEnvTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;

  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createLinearGradient(0, 0, 0, canvas.height);
    grad.addColorStop(0, '#1a3a5f');
    grad.addColorStop(0.5, '#3b7a9e');
    grad.addColorStop(1, '#122620');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.mapping = THREE.EquirectangularReflectionMapping;
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

export function loadEnvironmentTexture(url: string): Promise<THREE.Texture> {
  return new Promise((resolve) => {
    const loader = new THREE.TextureLoader();
    loader.setCrossOrigin('anonymous');

    loader.load(
      url,
      (texture) => {
        texture.mapping = THREE.EquirectangularReflectionMapping;
        texture.colorSpace = THREE.SRGBColorSpace;
        resolve(texture);
      },
      undefined,
      () => {
        resolve(createFallbackEnvTexture());
      }
    );
  });
}

/**
 * Pre-builds the CubeUV PMREM render target from an equirectangular texture.
 * Temporarily pauses renderer shader-log warnings during PMREMGenerator's
 * internal GGX convolution compile so ANGLE/FXC constant-folding precision
 * info logs (X4122) are not emitted to the console.
 */
export function buildEnvironment(
  renderer: THREE.WebGLRenderer,
  backgroundTexture: THREE.Texture
): LoadedEnvironment {
  const pmremGenerator = new THREE.PMREMGenerator(renderer);
  const prevCheckShaderErrors = renderer.debug.checkShaderErrors;
  renderer.debug.checkShaderErrors = false;

  try {
    const pmremTarget = pmremGenerator.fromEquirectangular(backgroundTexture);
    return { backgroundTexture, pmremTarget };
  } finally {
    renderer.debug.checkShaderErrors = prevCheckShaderErrors;
    pmremGenerator.dispose();
  }
}
