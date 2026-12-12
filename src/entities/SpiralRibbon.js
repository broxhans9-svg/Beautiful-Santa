import * as THREE from '../../vendor/three.module.min.js';

/**
 * 第三幕：缠绕圣诞树向上生长的发光螺旋丝带 + 伴随流光拖尾粒子
 * - 玫瑰粉与珍珠银白柔和渐变
 * - 支持从树底 (uReveal = 0) 向树顶 (uReveal = 1) 渐进生长，完成后持续流光涌动
 */
export class SpiralRibbon {
  constructor(trailParticleCount, palette) {
    this.group = new THREE.Group();

    this.yBottom = -2.52;
    this.yTop = 2.66;
    this.height = this.yTop - this.yBottom;
    this.baseRadius = 2.16;
    this.turns = 4.35;

    this._buildRibbonMesh(palette);
    this._buildTrailingParticles(trailParticleCount, palette);
  }

  _sampleSpiral(t, target) {
    const y = this.yBottom + t * this.height;
    const r = Math.pow(1.0 - t * 0.94, 0.85) * this.baseRadius + 0.07;
    const angle = t * Math.PI * 2.0 * this.turns;
    return target.set(Math.cos(angle) * r, y, Math.sin(angle) * r);
  }

  _buildRibbonMesh(palette) {
    const segments = 380;
    const positions = new Float32Array((segments + 1) * 2 * 3);
    const uvs = new Float32Array((segments + 1) * 2 * 2);
    const indices = [];

    const pCurr = new THREE.Vector3();
    const pNext = new THREE.Vector3();
    const tangent = new THREE.Vector3();
    const outward = new THREE.Vector3();
    const side = new THREE.Vector3();

    for (let i = 0; i <= segments; i++) {
      const t = i / segments;
      const dt = 1 / segments;
      this._sampleSpiral(t, pCurr);
      this._sampleSpiral(Math.min(1, t + dt), pNext);

      if (i === segments) {
        this._sampleSpiral(Math.max(0, t - dt), pNext);
        tangent.subVectors(pCurr, pNext).normalize();
      } else {
        tangent.subVectors(pNext, pCurr).normalize();
      }

      // 丝带法线朝外略微上扬，使各个角度观察都饱满通透
      outward.set(pCurr.x, 0.35, pCurr.z).normalize();
      side.crossVectors(tangent, outward).normalize();

      // 丝带宽度随树体由下至上优雅收窄
      const halfWidth = THREE.MathUtils.lerp(0.088, 0.034, Math.pow(t, 0.85));

      const v0 = i * 2;
      const v1 = i * 2 + 1;

      positions[v0 * 3] = pCurr.x - side.x * halfWidth;
      positions[v0 * 3 + 1] = pCurr.y - side.y * halfWidth;
      positions[v0 * 3 + 2] = pCurr.z - side.z * halfWidth;

      positions[v1 * 3] = pCurr.x + side.x * halfWidth;
      positions[v1 * 3 + 1] = pCurr.y + side.y * halfWidth;
      positions[v1 * 3 + 2] = pCurr.z + side.z * halfWidth;

      uvs[v0 * 2] = t;
      uvs[v0 * 2 + 1] = 0;
      uvs[v1 * 2] = t;
      uvs[v1 * 2 + 1] = 1;

      if (i < segments) {
        const a = i * 2;
        const b = i * 2 + 1;
        const c = (i + 1) * 2;
        const d = (i + 1) * 2 + 1;
        indices.push(a, b, c, b, d, c);
      }
    }

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    geometry.setIndex(indices);

    this.ribbonUniforms = {
      uTime: { value: 0 },
      uReveal: { value: 0.0 },
      uOpacity: { value: 0.0 },
      uColorRose: { value: new THREE.Color(palette.roseGold || '#e59eae') },
      uColorPink: { value: new THREE.Color(palette.softPink || '#f6c6d8') },
      uColorSilver: { value: new THREE.Color(palette.silverWhite || '#fff8fc') }
    };

    const material = new THREE.ShaderMaterial({
      uniforms: this.ribbonUniforms,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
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
        uniform float uReveal;
        uniform float uOpacity;
        uniform vec3 uColorRose;
        uniform vec3 uColorPink;
        uniform vec3 uColorSilver;

        varying vec2 vUv;

        void main() {
          if (uOpacity <= 0.002 || vUv.x > uReveal) discard;

          // 横截面丝绸羽化边缘 + 中心纤细高光丝芯
          float crossFeather = pow(sin(vUv.y * 3.14159265), 1.35);
          float centerCore = exp(-pow((vUv.y - 0.5) * 4.8, 2.0)) * 0.72;

          // 持续缓慢向上流动的光波
          float flow1 = 0.5 + 0.5 * sin(vUv.x * 20.0 - uTime * 2.1);
          float flow2 = 0.5 + 0.5 * sin(vUv.x * 38.0 - uTime * 3.4 + 1.2);
          float shimmer = mix(flow1, flow2, 0.38);

          // 玫瑰粉与珍珠银白渐变
          vec3 baseGrad = mix(uColorRose, uColorPink, smoothstep(0.0, 0.65, vUv.x));
          vec3 col = mix(baseGrad, uColorSilver, shimmer * 0.65 + centerCore * 0.45);

          // 首尾柔和渐隐，生长前端带有璀璨光尖
          float tailFade = smoothstep(0.0, 0.05, vUv.x);
          float headEdge = smoothstep(uReveal, max(0.0, uReveal - 0.045), vUv.x);
          float headSpark = exp(-pow((uReveal - vUv.x) * 36.0, 2.0)) * step(uReveal, 0.992);

          col += uColorSilver * headSpark * 0.85;

          float alpha = (crossFeather * (0.42 + shimmer * 0.36) + centerCore * 0.5)
                        * tailFade * headEdge * uOpacity;
          alpha += headSpark * crossFeather * uOpacity * 0.8;

          gl_FragColor = vec4(col, clamp(alpha, 0.0, 1.0));
        }
      `
    });

    this.ribbonMesh = new THREE.Mesh(geometry, material);
    this.group.add(this.ribbonMesh);
  }

  /**
   * 伴随螺旋丝带流动的微光拖尾星尘（在 GPU 中沿螺旋轨迹实时缓慢流淌）
   */
  _buildTrailingParticles(count, palette) {
    const geometry = new THREE.BufferGeometry();
    const dummyPos = new Float32Array(count * 3);
    const aT = new Float32Array(count);
    const aOffset = new Float32Array(count * 3);
    const aSize = new Float32Array(count);
    const aSpeed = new Float32Array(count);
    const aPhase = new Float32Array(count);
    const colors = new Float32Array(count * 3);

    const cPink = new THREE.Color(palette.softPink || '#f6c6d8');
    const cSilver = new THREE.Color(palette.silverWhite || '#fff8fc');
    const cRose = new THREE.Color(palette.roseGold || '#e59eae');
    const temp = new THREE.Color();

    for (let i = 0; i < count; i++) {
      aT[i] = Math.random();
      // 紧贴丝带周围细微散开的星尘偏移
      const spread = 0.04 + Math.pow(Math.random(), 1.6) * 0.19;
      const ang = Math.random() * Math.PI * 2;
      aOffset[i * 3] = Math.cos(ang) * spread;
      aOffset[i * 3 + 1] = (Math.random() - 0.5) * spread * 1.1;
      aOffset[i * 3 + 2] = Math.sin(ang) * spread;

      aSize[i] = 0.55 + Math.pow(Math.random(), 2.0) * 1.35;
      aSpeed[i] = 0.55 + Math.random() * 0.9;
      aPhase[i] = Math.random() * Math.PI * 2;

      const pick = Math.random();
      temp.copy(pick < 0.46 ? cSilver : pick < 0.8 ? cPink : cRose);
      colors[i * 3] = temp.r;
      colors[i * 3 + 1] = temp.g;
      colors[i * 3 + 2] = temp.b;
    }

    geometry.setAttribute('position', new THREE.BufferAttribute(dummyPos, 3));
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geometry.setAttribute('aT', new THREE.BufferAttribute(aT, 1));
    geometry.setAttribute('aOffset', new THREE.BufferAttribute(aOffset, 3));
    geometry.setAttribute('aSize', new THREE.BufferAttribute(aSize, 1));
    geometry.setAttribute('aSpeed', new THREE.BufferAttribute(aSpeed, 1));
    geometry.setAttribute('aPhase', new THREE.BufferAttribute(aPhase, 1));

    this.trailUniforms = {
      uTime: { value: 0 },
      uReveal: { value: 0.0 },
      uOpacity: { value: 0.0 },
      uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
      uYBottom: { value: this.yBottom },
      uHeight: { value: this.height },
      uBaseRadius: { value: this.baseRadius },
      uTurns: { value: this.turns }
    };

    const material = new THREE.ShaderMaterial({
      uniforms: this.trailUniforms,
      vertexColors: true,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexShader: /* glsl */ `
        attribute float aT;
        attribute vec3 aOffset;
        attribute float aSize;
        attribute float aSpeed;
        attribute float aPhase;

        uniform float uTime;
        uniform float uReveal;
        uniform float uPixelRatio;
        uniform float uYBottom;
        uniform float uHeight;
        uniform float uBaseRadius;
        uniform float uTurns;

        varying vec3 vColor;
        varying float vAlpha;

        void main() {
          vColor = color;

          // 粒子沿丝带螺旋曲线缓慢向上流淌循环
          float liveT = fract(aT + uTime * 0.018 * aSpeed);
          float y = uYBottom + liveT * uHeight;
          float r = pow(1.0 - liveT * 0.94, 0.85) * uBaseRadius + 0.07;
          float angle = liveT * 6.2831853 * uTurns;

          vec3 spiralPos = vec3(cos(angle) * r, y, sin(angle) * r);
          // 顶部偏移随树尖成比例收敛
          float taper = mix(1.0, 0.38, liveT);
          vec3 wobble = vec3(
            sin(uTime * 1.6 + aPhase) * 0.025,
            cos(uTime * 1.4 + aPhase) * 0.025,
            sin(uTime * 1.5 - aPhase) * 0.025
          );
          vec3 pos = spiralPos + aOffset * taper + wobble;

          vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
          gl_Position = projectionMatrix * mvPosition;

          float visibleMask = 1.0 - smoothstep(max(0.0, uReveal - 0.03), uReveal + 0.005, liveT);
          float edgeFade = smoothstep(0.0, 0.06, liveT) * (1.0 - smoothstep(0.93, 1.0, liveT));
          float twinkle = 0.45 + 0.55 * sin(uTime * 2.8 * aSpeed + aPhase);

          vAlpha = visibleMask * edgeFade * twinkle;
          gl_PointSize = clamp(aSize * uPixelRatio * (23.0 / max(-mvPosition.z, 1.0)), 1.0, 13.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uOpacity;
        varying vec3 vColor;
        varying float vAlpha;

        void main() {
          if (uOpacity <= 0.002 || vAlpha <= 0.002) discard;
          vec2 uv = gl_PointCoord - 0.5;
          float d = length(uv) * 2.0;
          if (d > 1.0) discard;

          float glow = pow(1.0 - d, 2.2);
          gl_FragColor = vec4(vColor, glow * vAlpha * uOpacity * 0.88);
        }
      `
    });

    this.trailPoints = new THREE.Points(geometry, material);
    this.trailPoints.frustumCulled = false;
    this.group.add(this.trailPoints);
  }

  setReveal(progress) {
    this.ribbonUniforms.uReveal.value = progress;
    this.trailUniforms.uReveal.value = progress;
  }

  setOpacity(opacity) {
    this.ribbonUniforms.uOpacity.value = opacity;
    this.trailUniforms.uOpacity.value = opacity;
  }

  update(elapsed, dt) {
    this.ribbonUniforms.uTime.value = elapsed;
    this.trailUniforms.uTime.value = elapsed;
    // 与圣诞树同步同向微转，保持缠绕一体感
    this.group.rotation.y += dt * 0.095;
  }

  setPixelRatio(dpr) {
    this.trailUniforms.uPixelRatio.value = dpr;
  }
}
