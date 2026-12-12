import * as THREE from '../../vendor/three.module.min.js';

/**
 * 点击 / 轻触屏幕绽放的粉色星光粒子池
 * 采用固定容量环形缓冲区复用（零运行时对象创建，动画结束后零着色开销）
 */
export class ClickSparkles {
  constructor(palette, maxParticles = 384) {
    this.maxParticles = maxParticles;
    this.cursor = 0;
    this.elapsed = 0;

    const geometry = new THREE.BufferGeometry();
    this.origins = new Float32Array(maxParticles * 3);
    this.velocities = new Float32Array(maxParticles * 3);
    this.colors = new Float32Array(maxParticles * 3);
    this.births = new Float32Array(maxParticles).fill(-100);
    this.lifetimes = new Float32Array(maxParticles).fill(1.0);
    this.sizes = new Float32Array(maxParticles).fill(1.0);

    geometry.setAttribute('position', new THREE.BufferAttribute(this.origins, 3));
    geometry.setAttribute('aVelocity', new THREE.BufferAttribute(this.velocities, 3));
    geometry.setAttribute('color', new THREE.BufferAttribute(this.colors, 3));
    geometry.setAttribute('aBirth', new THREE.BufferAttribute(this.births, 1));
    geometry.setAttribute('aLife', new THREE.BufferAttribute(this.lifetimes, 1));
    geometry.setAttribute('aSize', new THREE.BufferAttribute(this.sizes, 1));

    this.paletteColors = [
      new THREE.Color(palette.softPink || '#f6c6d8'),
      new THREE.Color(palette.champagnePink || '#f3d6c6'),
      new THREE.Color(palette.roseGold || '#e59eae'),
      new THREE.Color(palette.silverWhite || '#fff8fc')
    ];

    this.uniforms = {
      uTime: { value: 0 },
      uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) }
    };

    const material = new THREE.ShaderMaterial({
      uniforms: this.uniforms,
      vertexColors: true,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexShader: /* glsl */ `
        attribute vec3 aVelocity;
        attribute float aBirth;
        attribute float aLife;
        attribute float aSize;

        uniform float uTime;
        uniform float uPixelRatio;

        varying vec3 vColor;
        varying float vAlpha;

        void main() {
          float age = uTime - aBirth;
          if (age < 0.0 || age > aLife) {
            vAlpha = 0.0;
            gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
            gl_PointSize = 0.0;
            return;
          }

          vColor = color;
          float t = age / aLife;
          float ease = 1.0 - pow(1.0 - t, 2.5);

          vec3 pos = position + aVelocity * ease;
          // 轻盈下沉与微颤
          pos.y -= t * t * 0.28;

          vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
          gl_Position = projectionMatrix * mvPosition;

          float fadeIn = smoothstep(0.0, 0.08, t);
          float fadeOut = pow(1.0 - t, 1.65);
          float twinkle = 0.65 + 0.35 * sin(age * 16.0 + aSize * 5.0);
          vAlpha = fadeIn * fadeOut * twinkle;

          gl_PointSize = clamp(aSize * (1.0 - t * 0.35) * uPixelRatio * (24.0 / max(-mvPosition.z, 1.0)), 1.0, 18.0);
        }
      `,
      fragmentShader: /* glsl */ `
        varying vec3 vColor;
        varying float vAlpha;

        void main() {
          if (vAlpha <= 0.002) discard;
          vec2 uv = gl_PointCoord - 0.5;
          float d = length(uv) * 2.0;
          if (d > 1.0) discard;

          float core = exp(-d * d * 5.5);
          float halo = pow(1.0 - d, 2.2) * 0.55;
          gl_FragColor = vec4(vColor * (0.95 + core * 0.4), (core + halo) * vAlpha);
        }
      `
    });

    this.points = new THREE.Points(geometry, material);
    this.points.frustumCulled = false;
  }

  emitAt(worldPos, burstSize = 32) {
    const geom = this.points.geometry;

    for (let i = 0; i < burstSize; i++) {
      const idx = this.cursor;
      this.cursor = (this.cursor + 1) % this.maxParticles;

      this.origins[idx * 3] = worldPos.x + (Math.random() - 0.5) * 0.08;
      this.origins[idx * 3 + 1] = worldPos.y + (Math.random() - 0.5) * 0.08;
      this.origins[idx * 3 + 2] = worldPos.z + (Math.random() - 0.5) * 0.08;

      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      const dist = 0.28 + Math.pow(Math.random(), 0.75) * 0.95;

      this.velocities[idx * 3] = Math.sin(phi) * Math.cos(theta) * dist;
      this.velocities[idx * 3 + 1] = Math.cos(phi) * dist + 0.16;
      this.velocities[idx * 3 + 2] = Math.sin(phi) * Math.sin(theta) * dist;

      const col = this.paletteColors[Math.floor(Math.random() * this.paletteColors.length)];
      this.colors[idx * 3] = col.r;
      this.colors[idx * 3 + 1] = col.g;
      this.colors[idx * 3 + 2] = col.b;

      this.births[idx] = this.elapsed;
      this.lifetimes[idx] = 1.05 + Math.random() * 0.75;
      this.sizes[idx] = 0.9 + Math.pow(Math.random(), 1.5) * 1.85;
    }

    geom.attributes.position.needsUpdate = true;
    geom.attributes.aVelocity.needsUpdate = true;
    geom.attributes.color.needsUpdate = true;
    geom.attributes.aBirth.needsUpdate = true;
    geom.attributes.aLife.needsUpdate = true;
    geom.attributes.aSize.needsUpdate = true;
  }

  update(elapsed) {
    this.elapsed = elapsed;
    this.uniforms.uTime.value = elapsed;
  }

  setPixelRatio(dpr) {
    this.uniforms.uPixelRatio.value = dpr;
  }
}
