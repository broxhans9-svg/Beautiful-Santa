import * as THREE from '../../vendor/three.module.min.js';

/**
 * 第三幕：树顶精致半透明玫瑰水晶爱心 + 双环绕星尘微粒 + 呼吸式柔光
 * 采用修长高定珠宝切面比例（非卡通圆胖桃心），内外双层折射结构呈现通透水晶质感
 */
export class CrystalHeart {
  constructor(palette) {
    this.group = new THREE.Group();
    this.group.position.set(0, 3.04, 0);

    this.heartHolder = new THREE.Group();
    this.group.add(this.heartHolder);

    this._buildCrystalMeshes(palette);
    this._buildInnerAura(palette);
    this._buildOrbitingParticles(palette);

    this.reveal = 0;
  }

  /**
   * 生成修长优雅的三维心形参数曲面几何体
   */
  _createSculptedHeartGeometry(radialRings, angleSteps, thickness = 0.34) {
    const positions = [];
    const uvs = [];
    const indices = [];

    const spineY = -0.08;

    const contour = (t) => {
      const s = Math.sin(t);
      const x = 0.82 * s * s * s;
      const y =
        (12.2 * Math.cos(t) -
          4.45 * Math.cos(2 * t) -
          1.68 * Math.cos(3 * t) -
          0.54 * Math.cos(4 * t)) /
        15.0;
      return { x, y };
    };

    const ringStride = angleSteps + 1;

    // 前后对称拱形水晶冠面 (side = +1 与 side = -1)
    for (let sIdx = 0; sIdx < 2; sIdx++) {
      const side = sIdx === 0 ? 1 : -1;
      const baseVertexOffset = sIdx * (radialRings + 1) * ringStride;

      for (let r = 0; r <= radialRings; r++) {
        const u = r / radialRings; // 0 为中心脊线，1 为外轮廓边缘
        const zProfile = side * thickness * Math.pow(Math.max(0.0, 1.0 - u * u), 0.56);

        for (let a = 0; a <= angleSteps; a++) {
          const t = (a / angleSteps) * Math.PI * 2;
          const c = contour(t);

          const x = u * c.x;
          const y = spineY + u * (c.y - spineY);
          const z = zProfile;

          positions.push(x, y, z);
          uvs.push(u, a / angleSteps);
        }
      }

      for (let r = 0; r < radialRings; r++) {
        for (let a = 0; a < angleSteps; a++) {
          const i0 = baseVertexOffset + r * ringStride + a;
          const i1 = i0 + 1;
          const i2 = baseVertexOffset + (r + 1) * ringStride + a;
          const i3 = i2 + 1;

          if (side > 0) {
            indices.push(i0, i2, i1, i1, i2, i3);
          } else {
            indices.push(i0, i1, i2, i1, i3, i2);
          }
        }
      }
    }

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geometry.setIndex(indices);
    geometry.computeVertexNormals();
    return geometry;
  }

  _buildCrystalMeshes(palette) {
    // 1. 外层温润玫瑰石英半透明水晶壳（Fresnel 边缘折射 + 双高光反射）
    const outerGeo = this._createSculptedHeartGeometry(18, 72, 0.35);

    this.crystalUniforms = {
      uTime: { value: 0 },
      uOpacity: { value: 0.0 },
      uBreath: { value: 1.0 },
      uColorCore: { value: new THREE.Color(palette.roseGold || '#e59eae') },
      uColorRim: { value: new THREE.Color(palette.silverWhite || '#fff8fc') },
      uColorBlush: { value: new THREE.Color(palette.softPink || '#f6c6d8') }
    };

    const outerBackMat = new THREE.ShaderMaterial({
      uniforms: this.crystalUniforms,
      transparent: true,
      depthWrite: false,
      side: THREE.BackSide,
      blending: THREE.NormalBlending,
      vertexShader: /* glsl */ `
        varying vec3 vNormalWorld;
        varying vec3 vViewDir;
        varying vec3 vLocalPos;

        void main() {
          vLocalPos = position;
          vec4 worldPos = modelMatrix * vec4(position, 1.0);
          vNormalWorld = normalize(mat3(modelMatrix) * normal);
          vViewDir = normalize(cameraPosition - worldPos.xyz);
          gl_Position = projectionMatrix * viewMatrix * worldPos;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uTime;
        uniform float uOpacity;
        uniform float uBreath;
        uniform vec3 uColorCore;
        uniform vec3 uColorRim;
        uniform vec3 uColorBlush;

        varying vec3 vNormalWorld;
        varying vec3 vViewDir;
        varying vec3 vLocalPos;

        void main() {
          if (uOpacity <= 0.002) discard;

          vec3 N = normalize(vNormalWorld);
          if (!gl_FrontFacing) N = -N;
          vec3 V = normalize(vViewDir);

          // 菲涅尔水晶边缘折射感：中心半透明清透，边缘莹润高光
          float ndotv = clamp(dot(N, V), 0.0, 1.0);
          float fresnel = pow(1.0 - ndotv, 2.35);

          // 双虚拟柔光灯镜面高光
          vec3 L1 = normalize(vec3(0.55, 0.72, 0.65));
          vec3 L2 = normalize(vec3(-0.65, 0.38, 0.45));
          vec3 H1 = normalize(L1 + V);
          vec3 H2 = normalize(L2 + V);

          float spec1 = pow(max(dot(N, H1), 0.0), 42.0);
          float spec2 = pow(max(dot(N, H2), 0.0), 24.0) * 0.55;

          // 内部柔和焦散微光
          float internalGlow = exp(-length(vLocalPos.xy) * 1.45) * 0.55 * uBreath;
          float verticalTint = smoothstep(-0.9, 0.65, vLocalPos.y);

          vec3 bodyCol = mix(uColorCore, uColorBlush, verticalTint * 0.7 + 0.2);
          vec3 col = bodyCol * (0.55 + internalGlow * 0.85)
                   + mix(uColorBlush, uColorRim, 0.72) * fresnel * (0.95 * uBreath)
                   + uColorRim * (spec1 * 1.15 + spec2 * 0.7);

          float alpha = clamp((0.24 + fresnel * 0.62 + spec1 * 0.5 + internalGlow * 0.2) * uOpacity, 0.0, 0.95);
          gl_FragColor = vec4(col, alpha);
        }
      `
    });

    const outerFrontMat = outerBackMat.clone();
    outerFrontMat.uniforms = this.crystalUniforms;
    outerFrontMat.side = THREE.FrontSide;

    // 物理排序三层水晶渲染：背面折射壳(10) -> 内部棱晶切面(11) -> 正面高光壳(12)，任何旋转角度均零深度闪烁
    this.outerHeartBack = new THREE.Mesh(outerGeo, outerBackMat);
    this.outerHeartBack.scale.setScalar(0.28);
    this.outerHeartBack.renderOrder = 10;
    this.heartHolder.add(this.outerHeartBack);

    this.outerHeart = new THREE.Mesh(outerGeo, outerFrontMat);
    this.outerHeart.scale.setScalar(0.28);
    this.outerHeart.renderOrder = 12;
    this.heartHolder.add(this.outerHeart);

    // 2. 内部钻石切面棱晶层（低细分平面法线，随转动折射出细微的珠宝切面闪光）
    const innerFacetedGeo = this._createSculptedHeartGeometry(3, 22, 0.3).toNonIndexed();
    innerFacetedGeo.computeVertexNormals();

    this.facetMaterial = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(palette.softPink || '#f6c6d8'),
      emissive: new THREE.Color(palette.roseGold || '#e59eae'),
      emissiveIntensity: 0.42,
      roughness: 0.12,
      metalness: 0.1,
      transparent: true,
      opacity: 0,
      flatShading: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending
    });

    this.innerHeart = new THREE.Mesh(innerFacetedGeo, this.facetMaterial);
    this.innerHeart.scale.setScalar(0.225);
    this.innerHeart.renderOrder = 11;
    this.heartHolder.add(this.innerHeart);
  }

  _buildInnerAura(palette) {
    // 始终朝向镜头的柔和水晶心光晕层（Sprite + 径向衰减纹理）
    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 128;
    const ctx = canvas.getContext('2d');
    const grad = ctx.createRadialGradient(64, 64, 2, 64, 64, 64);
    grad.addColorStop(0.0, 'rgba(255, 248, 252, 0.95)');
    grad.addColorStop(0.26, 'rgba(246, 198, 216, 0.52)');
    grad.addColorStop(0.62, 'rgba(229, 158, 174, 0.14)');
    grad.addColorStop(1.0, 'rgba(229, 158, 174, 0.0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 128, 128);

    const texture = new THREE.CanvasTexture(canvas);
    this.auraMaterial = new THREE.SpriteMaterial({
      map: texture,
      color: new THREE.Color(palette.softPink || '#f6c6d8'),
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.AdditiveBlending
    });

    this.auraSprite = new THREE.Sprite(this.auraMaterial);
    this.auraSprite.scale.set(1.25, 1.25, 1);
    this.auraSprite.position.set(0, -0.02, 0);
    this.group.add(this.auraSprite);
  }

  _buildOrbitingParticles(palette) {
    const count = 280;
    const geometry = new THREE.BufferGeometry();
    const positions = new Float32Array(count * 3);
    const aOrbit = new Float32Array(count * 4); // radius, angle, speed, tiltGroup
    const aSize = new Float32Array(count);
    const colors = new Float32Array(count * 3);

    const cPink = new THREE.Color(palette.softPink || '#f6c6d8');
    const cSilver = new THREE.Color(palette.silverWhite || '#fff8fc');
    const cChampagne = new THREE.Color(palette.champagnePink || '#f3d6c6');
    const temp = new THREE.Color();

    for (let i = 0; i < count; i++) {
      const radius = 0.34 + Math.pow(Math.random(), 1.3) * 0.38;
      const angle = Math.random() * Math.PI * 2;
      const speed = (0.45 + Math.random() * 0.75) * (i % 2 === 0 ? 1 : -0.8);
      const tilt = (Math.random() - 0.5) * 0.95;

      aOrbit[i * 4] = radius;
      aOrbit[i * 4 + 1] = angle;
      aOrbit[i * 4 + 2] = speed;
      aOrbit[i * 4 + 3] = tilt;

      aSize[i] = 0.45 + Math.random() * 0.95;

      const pick = Math.random();
      temp.copy(pick < 0.5 ? cSilver : pick < 0.82 ? cPink : cChampagne);
      colors[i * 3] = temp.r;
      colors[i * 3 + 1] = temp.g;
      colors[i * 3 + 2] = temp.b;
    }

    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geometry.setAttribute('aOrbit', new THREE.BufferAttribute(aOrbit, 4));
    geometry.setAttribute('aSize', new THREE.BufferAttribute(aSize, 1));

    this.orbitUniforms = {
      uTime: { value: 0 },
      uOpacity: { value: 0.0 },
      uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) }
    };

    const material = new THREE.ShaderMaterial({
      uniforms: this.orbitUniforms,
      vertexColors: true,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexShader: /* glsl */ `
        attribute vec4 aOrbit;
        attribute float aSize;

        uniform float uTime;
        uniform float uPixelRatio;

        varying vec3 vColor;
        varying float vAlpha;

        void main() {
          vColor = color;
          float r = aOrbit.x;
          float ang = aOrbit.y + uTime * aOrbit.z;
          float tilt = aOrbit.w;

          vec3 pos = vec3(
            cos(ang) * r,
            sin(ang) * r * sin(tilt) + sin(uTime * 1.8 + aOrbit.y) * 0.03,
            sin(ang) * r * cos(tilt)
          );

          vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
          gl_Position = projectionMatrix * mvPosition;

          vAlpha = 0.48 + 0.52 * sin(uTime * 3.1 + aOrbit.y * 3.0);
          gl_PointSize = clamp(aSize * uPixelRatio * (21.0 / max(-mvPosition.z, 1.0)), 1.0, 10.0);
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
          float glow = pow(1.0 - d, 2.2);
          gl_FragColor = vec4(vColor, glow * vAlpha * uOpacity * 0.85);
        }
      `
    });

    this.orbitPoints = new THREE.Points(geometry, material);
    this.orbitPoints.frustumCulled = false;
    this.group.add(this.orbitPoints);
  }

  setReveal(val) {
    this.reveal = val;
    this.crystalUniforms.uOpacity.value = val;
    this.facetMaterial.opacity = val * 0.34;
    this.auraMaterial.opacity = val * 0.58;
    this.orbitUniforms.uOpacity.value = val;

    const scaleEase = 0.65 + 0.35 * val;
    this.heartHolder.scale.setScalar(scaleEase);
  }

  update(elapsed) {
    this.crystalUniforms.uTime.value = elapsed;
    this.orbitUniforms.uTime.value = elapsed;

    // 柔和的呼吸式明暗律动与微悬浮
    const breath = 0.88 + 0.14 * Math.sin(elapsed * 1.9);
    this.crystalUniforms.uBreath.value = breath;
    this.auraMaterial.opacity = this.reveal * (0.46 + 0.16 * Math.sin(elapsed * 1.9));
    this.auraSprite.scale.setScalar(1.18 + 0.12 * Math.sin(elapsed * 1.9));

    this.heartHolder.rotation.y = elapsed * 0.42;
    this.heartHolder.position.y = Math.sin(elapsed * 1.6) * 0.035;
  }

  setPixelRatio(dpr) {
    this.orbitUniforms.uPixelRatio.value = dpr;
  }
}
