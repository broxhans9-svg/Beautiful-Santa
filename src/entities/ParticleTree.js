import * as THREE from '../../vendor/three.module.min.js';

/**
 * 核心三维粒子圣诞树 + 第二幕螺旋引导光束
 * - 由数万颗浅粉、香槟粉、玫瑰金与银白色粒子构建多层自然松枝锥体
 * - 全 GPU Shader 驱动：礼盒光点聚拢 -> 底部螺旋向上逐层生长 -> 星光闪烁 -> 鼠标/触摸三维微扰动
 */
export class ParticleTree {
  constructor(count, palette) {
    this.count = count;
    this.group = new THREE.Group();

    this.treeBottom = -2.62;
    this.treeTop = 2.68;
    this.treeHeight = this.treeTop - this.treeBottom;
    this.baseRadius = 2.05;

    this._buildTreeParticles(count, palette);
    this._buildGuideBeam(palette);
  }

  /**
   * 计算给定归一化高度 normY (0~1) 与方位角 theta 处的自然松枝包络半径
   * 让树体呈现有机的九层垂坠树冠，而非死板的几何圆锥点阵
   */
  getTreeRadiusAt(normY, theta = 0) {
    const coneEnvelope = Math.pow(1.0 - normY, 0.86) * this.baseRadius;
    // 9 层自然树枝层叠起伏
    const tiers = 9.0;
    const tierPhase = (normY * tiers) % 1.0;
    // 每层底部微向外舒展、上部内收，模仿真实冷杉枝叶层次
    const tierCurve = 0.8 + 0.26 * Math.pow(1.0 - tierPhase, 0.72);
    const tierIndex = Math.floor(normY * tiers);
    const lobes = 6 + (tierIndex % 3);
    const lobeWave = 1.0 + 0.08 * Math.sin(theta * lobes + tierIndex * 2.399);
    return Math.max(0.03, coneEnvelope * tierCurve * lobeWave);
  }

  _buildTreeParticles(count, palette) {
    const geometry = new THREE.BufferGeometry();

    const positions = new Float32Array(count * 3);
    const scatterPositions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);
    const sizes = new Float32Array(count);
    const normYs = new Float32Array(count);
    const phases = new Float32Array(count);
    const randoms = new Float32Array(count);

    const cSoftPink = new THREE.Color(palette.softPink || '#f6c6d8');
    const cChampagne = new THREE.Color(palette.champagnePink || '#f3d6c6');
    const cRoseGold = new THREE.Color(palette.roseGold || '#e59eae');
    const cSilver = new THREE.Color(palette.silverWhite || '#fff8fc');
    const cDeepRose = new THREE.Color(palette.deepRose || '#98506d');
    const tempColor = new THREE.Color();

    for (let i = 0; i < count; i++) {
      // 四层空间结构：内部浓密核心(25%) + 自然松枝主体(51%) + 外层柔和光晕与星芒尖端(17%) + 悬浮星雾(7%)
      const layerRoll = Math.random();
      // 底部枝叶更丰满，顶部精致收尖
      const u = Math.random();
      const normY = 1.0 - Math.pow(u, 0.64);
      const theta = Math.random() * Math.PI * 2;
      const maxR = this.getTreeRadiusAt(normY, theta);

      let r = 0;
      let yJitter = (Math.random() - 0.5) * 0.11;
      let size = 1.0;

      if (layerRoll < 0.25) {
        // 1. 内部暖色密集核心：赋予树体深邃的立体纵深感
        r = Math.pow(Math.random(), 0.72) * maxR * 0.65;
        tempColor.copy(cDeepRose).lerp(cRoseGold, Math.random() * 0.75);
        size = 0.75 + Math.random() * 0.85;
      } else if (layerRoll < 0.76) {
        // 2. 主体层叠松枝：自然随机簇拥分布 + 枝梢微微下垂弧度
        const branchT = 0.35 + Math.pow(Math.random(), 0.58) * 0.68;
        r = maxR * branchT;
        // 模拟真实松枝向外微垂的空间感
        yJitter -= Math.pow(branchT, 2.0) * 0.14 * (1.0 - normY * 0.6);

        const cPick = Math.random();
        if (cPick < 0.38) {
          tempColor.copy(cSoftPink);
        } else if (cPick < 0.7) {
          tempColor.copy(cChampagne);
        } else if (cPick < 0.9) {
          tempColor.copy(cRoseGold);
        } else {
          tempColor.copy(cSilver);
        }
        tempColor.offsetHSL((Math.random() - 0.5) * 0.018, 0, (Math.random() - 0.5) * 0.06);
        size = 0.82 + Math.pow(Math.random(), 1.8) * 1.45;
      } else if (layerRoll < 0.93) {
        // 3. 外层柔光晕与珍珠星芒亮点
        r = maxR * (0.88 + Math.random() * 0.24);
        const isDiamond = Math.random() < 0.42;
        tempColor.copy(isDiamond ? cSilver : cSoftPink);
        size = isDiamond
          ? 1.35 + Math.pow(Math.random(), 2.4) * 1.85
          : 1.55 + Math.random() * 1.4;
      } else {
        // 4. 树体周围轻柔萦绕的微尘
        r = maxR * (0.95 + Math.random() * 0.48) + 0.12;
        yJitter += (Math.random() - 0.5) * 0.25;
        tempColor.copy(Math.random() < 0.5 ? cChampagne : cSilver);
        size = 0.55 + Math.random() * 0.85;
      }

      const y = this.treeBottom + normY * this.treeHeight + yJitter;
      // 细微的三维有机扰动，彻底消除人工网格感
      const organicNoise = (Math.random() - 0.5) * 0.08;
      const x = Math.cos(theta) * r + organicNoise;
      const z = Math.sin(theta) * r + (Math.random() - 0.5) * 0.08;

      positions[i * 3] = x;
      positions[i * 3 + 1] = y;
      positions[i * 3 + 2] = z;

      // 第一幕礼盒开启后扩散在空中的星云初始位置（围绕礼盒中心 y = -0.55 散开）
      const sRadius = 0.9 + Math.pow(Math.random(), 0.65) * 3.8;
      const sTheta = Math.random() * Math.PI * 2;
      const sPhi = Math.acos(2 * Math.random() - 1);
      scatterPositions[i * 3] = sRadius * Math.sin(sPhi) * Math.cos(sTheta);
      scatterPositions[i * 3 + 1] = -0.55 + sRadius * Math.cos(sPhi) * 0.78;
      scatterPositions[i * 3 + 2] = sRadius * Math.sin(sPhi) * Math.sin(sTheta);

      colors[i * 3] = tempColor.r;
      colors[i * 3 + 1] = tempColor.g;
      colors[i * 3 + 2] = tempColor.b;

      sizes[i] = size;
      normYs[i] = normY;
      phases[i] = Math.random() * Math.PI * 2;
      randoms[i] = Math.random();
    }

    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute('aScatterPos', new THREE.BufferAttribute(scatterPositions, 3));
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geometry.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
    geometry.setAttribute('aNormY', new THREE.BufferAttribute(normYs, 1));
    geometry.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));
    geometry.setAttribute('aRandom', new THREE.BufferAttribute(randoms, 1));

    this.uniforms = {
      uTime: { value: 0 },
      uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
      uVisibility: { value: 0.0 },     // 0 -> 1 礼盒开启后显现星云
      uGatherProgress: { value: 0.0 }, // 0 -> 1 光点向中心漩涡聚拢
      uGrowProgress: { value: 0.0 },   // 0 -> 1 由下至上沿螺旋光线生长成树
      uBrightness: { value: 0.78 },    // 第三幕点亮时缓慢提升亮度
      uRayOrigin: { value: new THREE.Vector3(0, 0, 10) },
      uRayDir: { value: new THREE.Vector3(0, 0, -1) },
      uPointerActive: { value: 0.0 }
    };

    const material = new THREE.ShaderMaterial({
      uniforms: this.uniforms,
      vertexColors: true,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexShader: /* glsl */ `
        attribute vec3 aScatterPos;
        attribute float aSize;
        attribute float aNormY;
        attribute float aPhase;
        attribute float aRandom;

        uniform float uTime;
        uniform float uPixelRatio;
        uniform float uVisibility;
        uniform float uGatherProgress;
        uniform float uGrowProgress;
        uniform float uBrightness;
        uniform vec3 uRayOrigin;
        uniform vec3 uRayDir;
        uniform float uPointerActive;

        varying vec3 vColor;
        varying float vAlpha;
        varying float vSoftness;

        void main() {
          // 1. 第一阶段：扩散的光点向中心底部漩涡缓慢聚拢
          vec3 vortexPos = vec3(
            aScatterPos.x * (1.0 - 0.68 * uGatherProgress),
            mix(aScatterPos.y, -2.1 + aNormY * 1.4, uGatherProgress * 0.72),
            aScatterPos.z * (1.0 - 0.68 * uGatherProgress)
          );
          float gatherSpin = uGatherProgress * (1.6 + aRandom * 1.2);
          float cg = cos(gatherSpin);
          float sg = sin(gatherSpin);
          vortexPos.xz = mat2(cg, -sg, sg, cg) * vortexPos.xz;

          // 2. 第二阶段：沿上升的螺旋光线由下至上逐层凝聚成圣诞树
          float activationWindow = 0.28;
          float rawGrow = (uGrowProgress * (1.0 + activationWindow + 0.08) - aNormY - aRandom * 0.07) / activationWindow;
          float localGrow = clamp(rawGrow, 0.0, 1.0);
          float smoothGrow = localGrow * localGrow * (3.0 - 2.0 * localGrow);

          // 螺旋上升汇入目标松枝位置
          vec3 targetPos = position;
          float swirlAngle = (1.0 - smoothGrow) * 5.2;
          float cs = cos(swirlAngle);
          float ss = sin(swirlAngle);
          vec3 swirlingTarget = targetPos;
          swirlingTarget.xz = mat2(cs, -ss, ss, cs) * targetPos.xz;
          swirlingTarget.y -= (1.0 - smoothGrow) * 0.55;

          vec3 pos = mix(vortexPos, swirlingTarget, smoothGrow);

          // 细微的自然呼吸与星尘微浮动
          float floatAmp = mix(0.07, 0.022, smoothGrow);
          pos.x += sin(uTime * (0.9 + aRandom * 0.7) + aPhase) * floatAmp;
          pos.y += cos(uTime * (0.8 + aRandom * 0.6) + aPhase * 1.2) * floatAmp;
          pos.z += sin(uTime * (0.85 + aRandom * 0.65) + aPhase * 0.7) * floatAmp;

          // 3. 鼠标 / 触摸靠近时的三维空间微弱扰动（柔和避让并泛起星光）
          vec4 worldPos4 = modelMatrix * vec4(pos, 1.0);
          if (uPointerActive > 0.001 && smoothGrow > 0.25) {
            vec3 toPoint = worldPos4.xyz - uRayOrigin;
            float proj = dot(toPoint, uRayDir);
            vec3 closestOnRay = uRayOrigin + uRayDir * proj;
            vec3 diff = worldPos4.xyz - closestOnRay;
            float dist = length(diff);
            float radius = 0.92;
            if (dist < radius && dist > 0.0001) {
              float falloff = pow(1.0 - dist / radius, 2.0) * uPointerActive * smoothGrow;
              vec3 pushDir = normalize(diff);
              worldPos4.xyz += pushDir * falloff * 0.24;
              worldPos4.y += falloff * 0.06 * sin(uTime * 4.0 + aPhase);
            }
          }

          vec4 mvPosition = viewMatrix * worldPos4;
          gl_Position = projectionMatrix * mvPosition;

          // 4. 多频星光闪烁与生长波前高光
          float twinkleSlow = 0.72 + 0.28 * sin(uTime * (1.2 + aRandom * 1.8) + aPhase);
          float twinkleFast = 0.85 + 0.15 * cos(uTime * (3.2 + aRandom * 2.4) - aPhase * 1.7);
          float glint = pow(max(0.0, sin(uTime * (1.8 + aRandom * 1.5) + aPhase * 2.3)), 10.0) * 0.55;

          // 生长波前经过该高度层时产生温润的香槟粉流光脉冲
          float crest = sin(localGrow * 3.14159265);
          vColor = mix(color, vec3(1.0, 0.92, 0.96), crest * 0.55 + glint * 0.45);

          // 未生长到位前保持朦胧微光，成型后渐次明亮
          float stageAlpha = mix(0.24 * uGatherProgress + 0.12, 1.0, smoothGrow);
          vAlpha = uVisibility * stageAlpha * (twinkleSlow * twinkleFast + glint + crest * 0.38) * uBrightness;
          vSoftness = aSize > 1.6 ? 0.55 : 1.0;

          float crestScale = 1.0 + crest * 0.35;
          float pointPx = aSize * crestScale * uPixelRatio * (27.5 / max(-mvPosition.z, 1.0));
          gl_PointSize = clamp(pointPx, 1.2, 22.0);
        }
      `,
      fragmentShader: /* glsl */ `
        varying vec3 vColor;
        varying float vAlpha;
        varying float vSoftness;

        void main() {
          if (vAlpha <= 0.002) discard;

          vec2 uv = gl_PointCoord - 0.5;
          float d = length(uv) * 2.0;
          if (d > 1.0) discard;

          // 中心璀璨星核 + 外圈丝绒柔光晕，营造梦幻星芒质感而非生硬圆点
          float core = exp(-d * d * (6.2 * vSoftness + 2.2));
          float halo = pow(1.0 - d, 2.3) * 0.52;
          float intensity = core + halo;

          gl_FragColor = vec4(vColor * (0.9 + core * 0.35), clamp(intensity * vAlpha, 0.0, 1.0));
        }
      `
    });

    this.points = new THREE.Points(geometry, material);
    this.points.frustumCulled = false;
    this.group.add(this.points);
  }

  /**
   * 第二幕：从底部螺旋上升引导粒子凝聚的粉色光线（彗星光头 + 螺旋光迹）
   */
  _buildGuideBeam(palette) {
    this.beamTrailCount = 150;
    const geometry = new THREE.BufferGeometry();
    const positions = new Float32Array(this.beamTrailCount * 3);
    const ratios = new Float32Array(this.beamTrailCount);

    for (let i = 0; i < this.beamTrailCount; i++) {
      ratios[i] = i / (this.beamTrailCount - 1);
    }

    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute('aRatio', new THREE.BufferAttribute(ratios, 1));

    this.beamUniforms = {
      uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
      uOpacity: { value: 0.0 },
      uColorHead: { value: new THREE.Color(palette.silverWhite || '#fff8fc') },
      uColorTail: { value: new THREE.Color(palette.roseGold || '#e59eae') }
    };

    const material = new THREE.ShaderMaterial({
      uniforms: this.beamUniforms,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexShader: /* glsl */ `
        attribute float aRatio;
        uniform float uPixelRatio;
        varying float vRatio;

        void main() {
          vRatio = aRatio;
          vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
          gl_Position = projectionMatrix * mvPosition;
          float size = mix(0.8, 5.2, pow(aRatio, 1.8));
          gl_PointSize = clamp(size * uPixelRatio * (24.0 / max(-mvPosition.z, 1.0)), 1.0, 28.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uOpacity;
        uniform vec3 uColorHead;
        uniform vec3 uColorTail;
        varying float vRatio;

        void main() {
          if (uOpacity <= 0.002) discard;
          vec2 uv = gl_PointCoord - 0.5;
          float d = length(uv) * 2.0;
          if (d > 1.0) discard;

          float glow = pow(1.0 - d, 2.1);
          vec3 col = mix(uColorTail, uColorHead, pow(vRatio, 1.5));
          gl_FragColor = vec4(col, glow * pow(vRatio, 1.35) * uOpacity);
        }
      `
    });

    this.guideBeam = new THREE.Points(geometry, material);
    this.guideBeam.frustumCulled = false;
    this.guideProgress = 0;
    this.group.add(this.guideBeam);
  }

  updateGuideBeam(progress) {
    this.guideProgress = progress;
    if (this.beamUniforms.uOpacity.value <= 0.001) return;

    const posAttr = this.guideBeam.geometry.getAttribute('position');
    const arr = posAttr.array;
    const turns = 5.2;
    const trailSpan = 0.22;

    for (let i = 0; i < this.beamTrailCount; i++) {
      const ratio = i / (this.beamTrailCount - 1);
      const t = THREE.MathUtils.clamp(progress - (1.0 - ratio) * trailSpan, 0.0, 1.0);
      const y = this.treeBottom + t * (this.treeHeight + 0.12);
      const radius = Math.pow(1.0 - t * 0.96, 0.85) * (this.baseRadius + 0.14);
      const angle = t * Math.PI * 2 * turns;

      arr[i * 3] = Math.cos(angle) * radius;
      arr[i * 3 + 1] = y;
      arr[i * 3 + 2] = Math.sin(angle) * radius;
    }

    posAttr.needsUpdate = true;
  }

  setPointerRay(origin, direction, active) {
    this.uniforms.uRayOrigin.value.copy(origin);
    this.uniforms.uRayDir.value.copy(direction);
    this.uniforms.uPointerActive.value = active;
  }

  update(elapsed, dt) {
    this.uniforms.uTime.value = elapsed;
    // 圣诞树整体保持优雅缓慢的自转，展现三维纵深层次
    this.group.rotation.y += dt * 0.095;
  }

  setPixelRatio(dpr) {
    this.uniforms.uPixelRatio.value = dpr;
    this.beamUniforms.uPixelRatio.value = dpr;
  }
}
