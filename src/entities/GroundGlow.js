import * as THREE from '../../vendor/three.module.min.js';

/**
 * 圣诞树底部柔和光晕与悬浮星尘倒影
 * 营造树体轻盈悬浮于深邃星空中的空间感
 */
export class GroundGlow {
  constructor(particleCount, palette) {
    this.group = new THREE.Group();
    this.group.position.y = -2.76;

    this._buildGlowDisc(palette);
    this._buildGroundParticles(particleCount, palette);
  }

  _buildGlowDisc(palette) {
    const geometry = new THREE.PlaneGeometry(8.2, 8.2);
    geometry.rotateX(-Math.PI / 2);

    this.discUniforms = {
      uTime: { value: 0 },
      uOpacity: { value: 0.0 },
      uColorInner: { value: new THREE.Color(palette.softPink || '#f6c6d8') },
      uColorOuter: { value: new THREE.Color(palette.deepRose || '#98506d') }
    };

    const material = new THREE.ShaderMaterial({
      uniforms: this.discUniforms,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uTime;
        uniform float uOpacity;
        uniform vec3 uColorInner;
        uniform vec3 uColorOuter;
        varying vec2 vUv;

        void main() {
          if (uOpacity <= 0.002) discard;

          vec2 p = (vUv - 0.5) * 2.0;
          float r = length(p);
          if (r > 1.0) discard;

          // 中心柔和漫反射光斑 + 两道极淡的同心微弱光晕环
          float centerPool = exp(-r * r * 5.2) * 0.42;
          float softHalo = pow(1.0 - r, 2.8) * 0.22;
          float subtleRipple = sin(r * 16.0 - uTime * 1.1) * 0.5 + 0.5;
          float ring = exp(-pow((r - 0.44) * 7.5, 2.0)) * 0.08 * subtleRipple;

          vec3 col = mix(uColorInner, uColorOuter, smoothstep(0.08, 0.75, r));
          float alpha = (centerPool + softHalo + ring) * uOpacity;

          gl_FragColor = vec4(col, alpha);
        }
      `
    });

    this.disc = new THREE.Mesh(geometry, material);
    this.group.add(this.disc);
  }

  _buildGroundParticles(count, palette) {
    const geometry = new THREE.BufferGeometry();
    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);
    const sizes = new Float32Array(count);
    const phases = new Float32Array(count);

    const cSoftPink = new THREE.Color(palette.softPink || '#f6c6d8');
    const cChampagne = new THREE.Color(palette.champagnePink || '#f3d6c6');
    const cSilver = new THREE.Color(palette.silverWhite || '#fff8fc');
    const temp = new THREE.Color();

    for (let i = 0; i < count; i++) {
      const radius = 0.35 + Math.pow(Math.random(), 0.78) * 3.45;
      const angle = Math.random() * Math.PI * 2;
      positions[i * 3] = Math.cos(angle) * radius;
      positions[i * 3 + 1] = (Math.random() - 0.5) * 0.14;
      positions[i * 3 + 2] = Math.sin(angle) * radius;

      const pick = Math.random();
      temp.copy(pick < 0.45 ? cSoftPink : pick < 0.8 ? cChampagne : cSilver);
      colors[i * 3] = temp.r;
      colors[i * 3 + 1] = temp.g;
      colors[i * 3 + 2] = temp.b;

      sizes[i] = 0.55 + Math.random() * 1.15;
      phases[i] = Math.random() * Math.PI * 2;
    }

    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geometry.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
    geometry.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));

    this.particleUniforms = {
      uTime: { value: 0 },
      uOpacity: { value: 0.0 },
      uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) }
    };

    const material = new THREE.ShaderMaterial({
      uniforms: this.particleUniforms,
      vertexColors: true,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexShader: /* glsl */ `
        attribute float aSize;
        attribute float aPhase;
        uniform float uTime;
        uniform float uPixelRatio;
        varying vec3 vColor;
        varying float vAlpha;

        void main() {
          vColor = color;
          vec3 pos = position;
          float r = length(pos.xz);
          float rot = uTime * (0.12 / (0.6 + r * 0.4));
          float c = cos(rot);
          float s = sin(rot);
          pos.xz = mat2(c, -s, s, c) * pos.xz;
          pos.y += sin(uTime * 1.1 + aPhase) * 0.04;

          vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
          gl_Position = projectionMatrix * mvPosition;

          float radialFade = 1.0 - smoothstep(1.2, 3.8, r);
          vAlpha = radialFade * (0.55 + 0.45 * sin(uTime * 1.6 + aPhase));
          gl_PointSize = clamp(aSize * uPixelRatio * (20.0 / max(-mvPosition.z, 1.0)), 1.0, 9.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uOpacity;
        varying vec3 vColor;
        varying float vAlpha;

        void main() {
          if (uOpacity <= 0.002) discard;
          vec2 uv = gl_PointCoord - 0.5;
          float d = length(uv) * 2.0;
          if (d > 1.0) discard;
          float glow = pow(1.0 - d, 2.3);
          gl_FragColor = vec4(vColor, glow * vAlpha * uOpacity * 0.72);
        }
      `
    });

    this.particles = new THREE.Points(geometry, material);
    this.particles.frustumCulled = false;
    this.group.add(this.particles);
  }

  setOpacity(val) {
    this.discUniforms.uOpacity.value = val;
    this.particleUniforms.uOpacity.value = val;
  }

  update(elapsed) {
    this.discUniforms.uTime.value = elapsed;
    this.particleUniforms.uTime.value = elapsed;
  }

  setPixelRatio(dpr) {
    this.particleUniforms.uPixelRatio.value = dpr;
  }
}
