import * as THREE from '../../vendor/three.module.min.js';

/**
 * 深空背景微光星尘系统
 * 缓慢漂浮、微弱闪烁、克制干净，绝不喧宾夺主
 */
export class Starfield {
  constructor(count, palette) {
    this.count = count;
    const geometry = new THREE.BufferGeometry();

    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);
    const sizes = new Float32Array(count);
    const phases = new Float32Array(count);
    const speeds = new Float32Array(count);

    const cPearl = new THREE.Color(palette.silverWhite || '#fff8fc');
    const cSoftPink = new THREE.Color(palette.softPink || '#f6c6d8');
    const cChampagne = new THREE.Color(palette.champagnePink || '#f3d6c6');
    const tempColor = new THREE.Color();

    for (let i = 0; i < count; i++) {
      // 分布在远离主体的球壳深空中（半径 9 ~ 28），防止贴近镜头抢夺视线
      const radius = 9.0 + Math.pow(Math.random(), 0.7) * 19.0;
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);

      positions[i * 3] = radius * Math.sin(phi) * Math.cos(theta);
      positions[i * 3 + 1] = (Math.random() - 0.46) * 20.0;
      positions[i * 3 + 2] = -Math.abs(radius * Math.sin(phi) * Math.sin(theta)) * 0.65 + (Math.random() - 0.6) * 10.0;

      const pick = Math.random();
      if (pick < 0.58) {
        tempColor.copy(cPearl);
      } else if (pick < 0.84) {
        tempColor.copy(cSoftPink);
      } else {
        tempColor.copy(cChampagne);
      }

      colors[i * 3] = tempColor.r;
      colors[i * 3 + 1] = tempColor.g;
      colors[i * 3 + 2] = tempColor.b;

      sizes[i] = 0.45 + Math.pow(Math.random(), 2.2) * 1.45;
      phases[i] = Math.random() * Math.PI * 2;
      speeds[i] = 0.4 + Math.random() * 1.3;
    }

    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geometry.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
    geometry.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));
    geometry.setAttribute('aSpeed', new THREE.BufferAttribute(speeds, 1));

    this.uniforms = {
      uTime: { value: 0 },
      uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
      uOpacity: { value: 0.28 },
      uDrift: { value: 0.35 }
    };

    const material = new THREE.ShaderMaterial({
      uniforms: this.uniforms,
      vertexColors: true,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexShader: /* glsl */ `
        attribute float aSize;
        attribute float aPhase;
        attribute float aSpeed;

        uniform float uTime;
        uniform float uPixelRatio;
        uniform float uDrift;

        varying vec3 vColor;
        varying float vAlpha;

        void main() {
          vColor = color;

          vec3 pos = position;
          float t = uTime * 0.18;
          pos.y += sin(t * aSpeed + aPhase) * 0.28 * uDrift;
          pos.x += cos(t * 0.7 * aSpeed + aPhase * 1.3) * 0.22 * uDrift;

          vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
          gl_Position = projectionMatrix * mvPosition;

          float twinkle = 0.52 + 0.48 * sin(uTime * aSpeed * 1.35 + aPhase);
          vAlpha = twinkle;

          gl_PointSize = clamp(aSize * uPixelRatio * (18.0 / max(-mvPosition.z, 1.0)), 1.0, 7.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uOpacity;
        varying vec3 vColor;
        varying float vAlpha;

        void main() {
          vec2 uv = gl_PointCoord - 0.5;
          float d = length(uv) * 2.0;
          if (d > 1.0) discard;

          float glow = pow(1.0 - d, 2.2);
          gl_FragColor = vec4(vColor, glow * vAlpha * uOpacity);
        }
      `
    });

    this.points = new THREE.Points(geometry, material);
    this.points.frustumCulled = false;
  }

  update(elapsed) {
    this.uniforms.uTime.value = elapsed;
    this.points.rotation.y = elapsed * 0.008;
  }

  setPixelRatio(dpr) {
    this.uniforms.uPixelRatio.value = dpr;
  }
}
