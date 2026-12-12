import * as THREE from '../../vendor/three.module.min.js';

/**
 * 第一幕：精致三维丝绒粉色发光礼物盒 + 丝带蝴蝶结 + 开启迸发星光粒子
 */
export class GiftBox3D {
  constructor(burstCount, palette) {
    this.group = new THREE.Group();
    this.baseY = -0.46;
    this.group.position.set(0, this.baseY, 0);

    // 盒体旋转容器（便于整体悬浮摆动）
    this.boxRoot = new THREE.Group();
    this.boxRoot.rotation.set(0.12, 0.62, 0.0);
    this.group.add(this.boxRoot);

    this.materials = [];
    this.openProgress = 0;
    this.boxOpacity = 1;
    this.hoverBoost = 0;
    this.targetHoverBoost = 0;

    this._buildBoxAndRibbon(palette);
    this._buildInnerGlow(palette);
    this._buildIdleAuraParticles(palette);
    this._buildBurstParticles(burstCount, palette);
    this._buildHitTarget();
  }

  _registerMat(mat, baseOpacity = 1.0) {
    mat.transparent = true;
    mat.userData.baseOpacity = baseOpacity;
    this.materials.push(mat);
    return mat;
  }

  _buildBoxAndRibbon(palette) {
    const boxMat = this._registerMat(
      new THREE.MeshPhysicalMaterial({
        color: new THREE.Color('#c87692'),
        emissive: new THREE.Color('#3b1525'),
        emissiveIntensity: 0.45,
        roughness: 0.46,
        metalness: 0.08,
        sheen: 0.75,
        sheenRoughness: 0.38,
        sheenColor: new THREE.Color(palette.softPink || '#f6c6d8')
      })
    );

    const ribbonMat = this._registerMat(
      new THREE.MeshPhysicalMaterial({
        color: new THREE.Color(palette.champagnePink || '#f3d6c6'),
        emissive: new THREE.Color('#6e3549'),
        emissiveIntensity: 0.35,
        roughness: 0.24,
        metalness: 0.32,
        clearcoat: 0.4
      })
    );

    // 1. 盒身底座
    const bodyW = 0.78;
    const bodyH = 0.56;
    const bodyD = 0.78;
    const bodyMesh = new THREE.Mesh(new THREE.BoxGeometry(bodyW, bodyH, bodyD), boxMat);
    this.boxRoot.add(bodyMesh);

    // 盒身十字丝带
    const ribbonThickness = 0.012;
    const ribbonWidth = 0.125;
    const vRibbonZ = new THREE.Mesh(
      new THREE.BoxGeometry(ribbonWidth, bodyH + 0.006, bodyD + ribbonThickness),
      ribbonMat
    );
    const vRibbonX = new THREE.Mesh(
      new THREE.BoxGeometry(bodyW + ribbonThickness, bodyH + 0.006, ribbonWidth),
      ribbonMat
    );
    this.boxRoot.add(vRibbonZ, vRibbonX);

    // 2. 盒盖枢轴（位于后侧上沿，开启时先轻盈浮起再向后优雅掀开）
    this.lidPivot = new THREE.Group();
    this.lidPivot.position.set(0, bodyH * 0.5, -bodyD * 0.5);
    this.boxRoot.add(this.lidPivot);

    const lidW = 0.83;
    const lidH = 0.16;
    const lidD = 0.83;
    const lidGroup = new THREE.Group();
    lidGroup.position.set(0, lidH * 0.5 - 0.01, bodyD * 0.5);
    this.lidPivot.add(lidGroup);

    const lidMesh = new THREE.Mesh(new THREE.BoxGeometry(lidW, lidH, lidD), boxMat);
    lidGroup.add(lidMesh);

    // 盒盖十字丝带
    const lidRibZ = new THREE.Mesh(
      new THREE.BoxGeometry(ribbonWidth + 0.006, lidH + 0.01, lidD + ribbonThickness),
      ribbonMat
    );
    const lidRibX = new THREE.Mesh(
      new THREE.BoxGeometry(lidW + ribbonThickness, lidH + 0.01, ribbonWidth + 0.006),
      ribbonMat
    );
    lidGroup.add(lidRibZ, lidRibX);

    // 3. 盒盖顶部立体丝绸蝴蝶结（四瓣立体丝环 + 中心绸结）
    const bowGroup = new THREE.Group();
    bowGroup.position.set(0, lidH * 0.5 + 0.02, 0);
    lidGroup.add(bowGroup);

    const loopGeo = new THREE.TorusGeometry(0.125, 0.034, 14, 32);
    loopGeo.scale(1.25, 0.72, 0.68);

    const angles = [0.35, Math.PI - 0.35, -0.45, Math.PI + 0.45];
    angles.forEach((ang, idx) => {
      const loop = new THREE.Mesh(loopGeo, ribbonMat);
      const dist = idx < 2 ? 0.115 : 0.095;
      loop.position.set(Math.cos(ang) * dist, 0.055, Math.sin(ang) * dist);
      loop.rotation.y = -ang;
      loop.rotation.z = idx < 2 ? 0.36 : 0.48;
      if (idx >= 2) loop.scale.setScalar(0.84);
      bowGroup.add(loop);
    });

    const knot = new THREE.Mesh(new THREE.SphereGeometry(0.052, 16, 16), ribbonMat);
    knot.scale.set(1.1, 0.78, 1.1);
    knot.position.y = 0.042;
    bowGroup.add(knot);
  }

  _buildInnerGlow(palette) {
    // 礼盒内部隐藏的温暖粉色光源与辉光光核
    this.innerLight = new THREE.PointLight(palette.softPink || '#f6c6d8', 1.4, 4.5);
    this.innerLight.position.set(0, 0.22, 0);
    this.boxRoot.add(this.innerLight);

    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 128;
    const ctx = canvas.getContext('2d');
    const grad = ctx.createRadialGradient(64, 64, 2, 64, 64, 64);
    grad.addColorStop(0.0, 'rgba(255, 250, 253, 1.0)');
    grad.addColorStop(0.28, 'rgba(246, 198, 216, 0.65)');
    grad.addColorStop(0.65, 'rgba(229, 158, 174, 0.18)');
    grad.addColorStop(1.0, 'rgba(229, 158, 174, 0.0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 128, 128);

    const tex = new THREE.CanvasTexture(canvas);
    this.glowSpriteMat = new THREE.SpriteMaterial({
      map: tex,
      color: new THREE.Color(palette.softPink || '#f6c6d8'),
      transparent: true,
      opacity: 0.48,
      depthWrite: false,
      blending: THREE.AdditiveBlending
    });

    // 外部微弱背光光晕
    this.outerAura = new THREE.Sprite(this.glowSpriteMat);
    this.outerAura.scale.set(2.3, 2.3, 1);
    this.boxRoot.add(this.outerAura);

    // 盒内开启时涌出的高亮光团
    this.coreSpriteMat = this.glowSpriteMat.clone();
    this.coreSpriteMat.opacity = 0.15;
    this.coreGlow = new THREE.Sprite(this.coreSpriteMat);
    this.coreGlow.position.set(0, 0.26, 0);
    this.coreGlow.scale.set(0.95, 0.95, 1);
    this.boxRoot.add(this.coreGlow);
  }

  _buildIdleAuraParticles(palette) {
    // 开启前围绕礼物盒轻盈漂浮的微弱星点
    const count = 110;
    const geometry = new THREE.BufferGeometry();
    const positions = new Float32Array(count * 3);
    const phases = new Float32Array(count);
    const sizes = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      const r = 0.58 + Math.random() * 0.85;
      const theta = Math.random() * Math.PI * 2;
      const y = (Math.random() - 0.45) * 1.15;
      positions[i * 3] = Math.cos(theta) * r;
      positions[i * 3 + 1] = y;
      positions[i * 3 + 2] = Math.sin(theta) * r;
      phases[i] = Math.random() * Math.PI * 2;
      sizes[i] = 0.55 + Math.random() * 1.1;
    }

    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));
    geometry.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));

    this.idleUniforms = {
      uTime: { value: 0 },
      uOpacity: { value: 1.0 },
      uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
      uColor: { value: new THREE.Color(palette.softPink || '#f6c6d8') }
    };

    const mat = new THREE.ShaderMaterial({
      uniforms: this.idleUniforms,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexShader: /* glsl */ `
        attribute float aPhase;
        attribute float aSize;
        uniform float uTime;
        uniform float uPixelRatio;
        varying float vAlpha;

        void main() {
          vec3 pos = position;
          float ang = uTime * 0.25 + aPhase * 0.2;
          float c = cos(ang);
          float s = sin(ang);
          pos.xz = mat2(c, -s, s, c) * pos.xz;
          pos.y += sin(uTime * 1.3 + aPhase) * 0.08;

          vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
          gl_Position = projectionMatrix * mvPosition;
          vAlpha = 0.35 + 0.65 * sin(uTime * 2.2 + aPhase);
          gl_PointSize = clamp(aSize * uPixelRatio * (19.0 / max(-mvPosition.z, 1.0)), 1.0, 10.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uOpacity;
        uniform vec3 uColor;
        varying float vAlpha;

        void main() {
          if (uOpacity <= 0.002) discard;
          vec2 uv = gl_PointCoord - 0.5;
          float d = length(uv) * 2.0;
          if (d > 1.0) discard;
          float glow = pow(1.0 - d, 2.2);
          gl_FragColor = vec4(uColor, glow * vAlpha * uOpacity * 0.75);
        }
      `
    });

    this.idlePoints = new THREE.Points(geometry, mat);
    this.group.add(this.idlePoints);
  }

  /**
   * 礼物盒打开瞬间向四周迸发扩散的粉色星光粒子
   */
  _buildBurstParticles(count, palette) {
    const geometry = new THREE.BufferGeometry();
    const origins = new Float32Array(count * 3);
    const velocities = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);
    const sizes = new Float32Array(count);
    const randoms = new Float32Array(count);

    const cPink = new THREE.Color(palette.softPink || '#f6c6d8');
    const cChampagne = new THREE.Color(palette.champagnePink || '#f3d6c6');
    const cRose = new THREE.Color(palette.roseGold || '#e59eae');
    const cSilver = new THREE.Color(palette.silverWhite || '#fff8fc');
    const temp = new THREE.Color();

    for (let i = 0; i < count; i++) {
      // 从盒口内部涌出
      origins[i * 3] = (Math.random() - 0.5) * 0.42;
      origins[i * 3 + 1] = 0.15 + Math.random() * 0.16;
      origins[i * 3 + 2] = (Math.random() - 0.5) * 0.42;

      // 先向上喷涌再向四周球形柔和扩散
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(1 - Math.random() * 1.65);
      const speed = 1.2 + Math.pow(Math.random(), 0.7) * 3.4;

      velocities[i * 3] = Math.sin(phi) * Math.cos(theta) * speed;
      velocities[i * 3 + 1] = Math.cos(phi) * speed * 0.85 + 0.85;
      velocities[i * 3 + 2] = Math.sin(phi) * Math.sin(theta) * speed;

      const pick = Math.random();
      temp.copy(
        pick < 0.36 ? cPink : pick < 0.66 ? cChampagne : pick < 0.86 ? cSilver : cRose
      );
      colors[i * 3] = temp.r;
      colors[i * 3 + 1] = temp.g;
      colors[i * 3 + 2] = temp.b;

      sizes[i] = 0.85 + Math.pow(Math.random(), 1.6) * 1.9;
      randoms[i] = Math.random();
    }

    geometry.setAttribute('position', new THREE.BufferAttribute(origins, 3));
    geometry.setAttribute('aVelocity', new THREE.BufferAttribute(velocities, 3));
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geometry.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
    geometry.setAttribute('aRandom', new THREE.BufferAttribute(randoms, 1));

    this.burstUniforms = {
      uProgress: { value: 0.0 },
      uOpacity: { value: 0.0 },
      uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) }
    };

    const mat = new THREE.ShaderMaterial({
      uniforms: this.burstUniforms,
      vertexColors: true,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexShader: /* glsl */ `
        attribute vec3 aVelocity;
        attribute float aSize;
        attribute float aRandom;

        uniform float uProgress;
        uniform float uPixelRatio;

        varying vec3 vColor;
        varying float vAlpha;

        void main() {
          vColor = color;

          // 阻尼扩散曲线：初段轻快迸发，后段如羽毛般悬停在星空中
          float easeOut = 1.0 - pow(1.0 - uProgress, 2.6);
          vec3 pos = position + aVelocity * easeOut;

          // 轻微旋流与缓落感
          float spin = easeOut * (0.8 + aRandom * 0.9);
          float c = cos(spin);
          float s = sin(spin);
          pos.xz = mat2(c, -s, s, c) * pos.xz;
          pos.y -= uProgress * uProgress * 0.45;

          vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
          gl_Position = projectionMatrix * mvPosition;

          float fadeIn = smoothstep(0.0, 0.08, uProgress);
          float fadeOut = 1.0 - smoothstep(0.55, 1.0, uProgress);
          vAlpha = fadeIn * fadeOut * (0.65 + 0.35 * sin(uProgress * 18.0 + aRandom * 6.28));

          gl_PointSize = clamp(aSize * uPixelRatio * (25.0 / max(-mvPosition.z, 1.0)), 1.2, 20.0);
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

          float core = exp(-d * d * 5.0);
          float halo = pow(1.0 - d, 2.2) * 0.55;
          gl_FragColor = vec4(vColor * (0.95 + core * 0.35), (core + halo) * vAlpha * uOpacity);
        }
      `
    });

    this.burstPoints = new THREE.Points(geometry, mat);
    this.burstPoints.frustumCulled = false;
    this.group.add(this.burstPoints);
  }

  _buildHitTarget() {
    // 扩大一点透明点击碰撞球，确保手机端手指轻触即可精准命中
    const hitGeo = new THREE.SphereGeometry(0.88, 12, 12);
    const hitMat = new THREE.MeshBasicMaterial({ visible: false });
    this.hitMesh = new THREE.Mesh(hitGeo, hitMat);
    this.boxRoot.add(this.hitMesh);
  }

  setHovered(hovered) {
    this.targetHoverBoost = hovered ? 1.0 : 0.0;
  }

  setOpenProgress(p) {
    this.openProgress = p;
    // 盒盖先轻微上浮解封，随后向后掀开并悬浮消散
    const lift = THREE.MathUtils.smoothstep(p, 0.0, 0.35) * 0.14 + p * 0.22;
    const tilt = THREE.MathUtils.smoothstep(p, 0.08, 1.0) * 1.25;
    this.lidPivot.position.y = 0.28 + lift;
    this.lidPivot.rotation.x = -tilt;
  }

  setBoxOpacity(opacity) {
    this.boxOpacity = opacity;
    const visible = opacity > 0.004;
    this.boxRoot.visible = visible;
    this.idlePoints.visible = visible;
    this.idleUniforms.uOpacity.value = opacity;

    for (const mat of this.materials) {
      mat.opacity = mat.userData.baseOpacity * opacity;
    }
  }

  reset() {
    this.targetHoverBoost = 0;
    this.hoverBoost = 0;
    this.setOpenProgress(0);
    this.setBoxOpacity(1);
    this.burstUniforms.uProgress.value = 0;
    this.burstUniforms.uOpacity.value = 0;
  }

  update(elapsed, dt) {
    this.idleUniforms.uTime.value = elapsed;
    this.hoverBoost += (this.targetHoverBoost - this.hoverBoost) * Math.min(1, dt * 7);

    if (this.boxRoot.visible) {
      // 柔和悬浮呼吸与微转
      this.boxRoot.position.y = Math.sin(elapsed * 1.55) * 0.045 + this.hoverBoost * 0.035;
      this.boxRoot.rotation.y = 0.62 + Math.sin(elapsed * 0.75) * 0.1 + this.openProgress * 0.28;

      const breath = 0.85 + 0.15 * Math.sin(elapsed * 2.3);
      const openFlare = this.openProgress * 2.4;

      this.innerLight.intensity = (1.1 + this.hoverBoost * 0.7 + openFlare * 1.6) * this.boxOpacity * breath;
      this.glowSpriteMat.opacity = (0.42 + this.hoverBoost * 0.22 + this.openProgress * 0.3) * this.boxOpacity * breath;
      this.coreSpriteMat.opacity = (0.14 + this.hoverBoost * 0.14 + this.openProgress * 0.82) * this.boxOpacity;
      const coreScale = 0.9 + this.openProgress * 1.55;
      this.coreGlow.scale.set(coreScale, coreScale, 1);
    }
  }

  setPixelRatio(dpr) {
    this.idleUniforms.uPixelRatio.value = dpr;
    this.burstUniforms.uPixelRatio.value = dpr;
  }
}
