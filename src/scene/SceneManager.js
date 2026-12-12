import * as THREE from '../../vendor/three.module.min.js';
import { EffectComposer } from '../../vendor/addons/postprocessing/EffectComposer.js';
import { RenderPass } from '../../vendor/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from '../../vendor/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from '../../vendor/addons/postprocessing/OutputPass.js';
import { isPortraitLayout } from '../utils/device.js';

/**
 * Three.js 场景、电影感透视相机与柔和辉光后期管线管理
 */
export class SceneManager {
  constructor(canvas, profile, palette) {
    this.canvas = canvas;
    this.profile = profile;
    this.palette = palette;
    this.stage = 'gift';

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(palette.background || '#040206');
    this.scene.fog = new THREE.FogExp2(palette.background || '#040206', 0.026);

    const width = window.innerWidth;
    const height = window.innerHeight;

    // 42° 中长焦透视镜头，避免广角畸变，呈现优雅高级的电影构图
    this.camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 100);

    this.baseCamPos = new THREE.Vector3();
    this.baseLookAt = new THREE.Vector3();
    this.currentLookAt = new THREE.Vector3();
    this.parallaxOffset = new THREE.Vector2(0, 0);

    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: !profile.isMobile,
      powerPreference: 'high-performance',
      alpha: false,
      stencil: false
    });
    this.renderer.setPixelRatio(profile.dpr);
    this.renderer.setSize(width, height);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.04;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;

    this._setupLights();
    this._setupPostProcessing(width, height);
    this.applyStageFraming('gift', true);
  }

  _setupLights() {
    const hemi = new THREE.HemisphereLight('#ffe6f0', '#180a16', 1.15);
    this.scene.add(hemi);

    // 温暖玫瑰金主光（用于 3D 礼盒与树顶水晶爱心折射高光）
    const keyLight = new THREE.DirectionalLight('#ffd8e6', 1.85);
    keyLight.position.set(3.6, 5.5, 5.2);
    this.scene.add(keyLight);

    // 珍珠银冷调轮廓光，塑造立体边缘质感
    const rimLight = new THREE.DirectionalLight('#eef2ff', 1.1);
    rimLight.position.set(-4.2, 3.2, -3.5);
    this.scene.add(rimLight);
  }

  _setupPostProcessing(width, height) {
    this.useBloom = Boolean(this.profile.bloomEnabled);
    this.composer = new EffectComposer(this.renderer);
    this.composer.setPixelRatio(this.profile.dpr);
    this.composer.setSize(width, height);

    const renderPass = new RenderPass(this.scene, this.camera);
    this.composer.addPass(renderPass);

    const bloomScale = this.profile.bloomResolutionScale || 0.75;
    this.bloomPass = new UnrealBloomPass(
      new THREE.Vector2(Math.floor(width * bloomScale), Math.floor(height * bloomScale)),
      0.54, // strength：克制柔和的电影级辉光，绝不刺眼过曝
      0.68, // radius
      0.56  // threshold
    );
    this.composer.addPass(this.bloomPass);

    const outputPass = new OutputPass();
    this.composer.addPass(outputPass);
  }

  /**
   * 根据叙事阶段（gift / tree / wish）与横竖屏比例计算最佳构图机位
   */
  getFramingForStage(stage) {
    const w = window.innerWidth;
    const h = Math.max(window.innerHeight, 1);
    const aspect = w / h;
    const portrait = isPortraitLayout();
    const shortLandscape = h <= 500 && w > h;

    if (stage === 'gift') {
      const z = portrait ? Math.max(6.4, 3.6 / Math.max(aspect, 0.42)) : 5.9;
      return {
        camX: 0,
        camY: 0.42,
        camZ: z,
        lookX: 0,
        lookY: -0.48,
        lookZ: 0
      };
    }

    if (stage === 'tree') {
      if (portrait) {
        const z = Math.max(12.2, 5.75 / Math.max(aspect, 0.42));
        return {
          camX: 0,
          camY: 0.35,
          camZ: z,
          lookX: 0,
          lookY: -0.25,
          lookZ: 0
        };
      }
      return {
        camX: 0,
        camY: 0.35,
        camZ: shortLandscape ? 11.4 : 10.6,
        lookX: 0,
        lookY: 0.05,
        lookZ: 0
      };
    }

    // stage === 'wish'：第四幕展示祝福文字
    if (portrait) {
      // 竖屏模式：圣诞树水平严格居中，整体微微上移，留出下方优雅文字区，不挤压树体
      const z = Math.max(13.0, 6.0 / Math.max(aspect, 0.42));
      return {
        camX: 0,
        camY: 0.18,
        camZ: z,
        lookX: 0,
        lookY: -0.82,
        lookZ: 0
      };
    }

    // 桌面/横屏模式：镜头视角轻微右移，让圣诞树优雅落位在画面左侧黄金分割位，右侧留白呈现祝福语
    const offset = shortLandscape ? 1.35 : Math.min(1.62, Math.max(1.05, aspect * 0.92));
    return {
      camX: offset * 0.76,
      camY: 0.3,
      camZ: shortLandscape ? 11.5 : 10.7,
      lookX: offset,
      lookY: 0.02,
      lookZ: 0
    };
  }

  applyStageFraming(stage, immediate = false) {
    this.stage = stage;
    const f = this.getFramingForStage(stage);
    if (immediate) {
      this.baseCamPos.set(f.camX, f.camY, f.camZ);
      this.baseLookAt.set(f.lookX, f.lookY, f.lookZ);
      this.currentLookAt.copy(this.baseLookAt);
      this.camera.position.copy(this.baseCamPos);
      this.camera.lookAt(this.currentLookAt);
    }
    return f;
  }

  setBloomEnabled(enabled) {
    this.useBloom = enabled;
    this.renderer.toneMappingExposure = enabled ? 1.04 : 1.16;
  }

  setParallax(nx, ny) {
    this.parallaxOffset.set(nx, ny);
  }

  update(dt) {
    const damp = 1 - Math.exp(-dt * 3.8);
    // 非常克制的电影级微视差偏移
    const targetX = this.baseCamPos.x + this.parallaxOffset.x * 0.52;
    const targetY = this.baseCamPos.y + this.parallaxOffset.y * 0.28;
    const targetZ = this.baseCamPos.z;

    this.camera.position.x += (targetX - this.camera.position.x) * damp;
    this.camera.position.y += (targetY - this.camera.position.y) * damp;
    this.camera.position.z += (targetZ - this.camera.position.z) * damp;

    this.currentLookAt.lerp(this.baseLookAt, Math.min(1, dt * 5.0));
    this.camera.lookAt(this.currentLookAt);
  }

  render() {
    if (this.useBloom) {
      this.composer.render();
    } else {
      this.renderer.render(this.scene, this.camera);
    }
  }

  resize() {
    const width = window.innerWidth;
    const height = Math.max(window.innerHeight, 1);

    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();

    this.renderer.setSize(width, height);
    this.composer.setSize(width, height);

    const bloomScale = this.profile.bloomResolutionScale || 0.75;
    this.bloomPass.resolution.set(
      Math.floor(width * bloomScale),
      Math.floor(height * bloomScale)
    );

    const f = this.getFramingForStage(this.stage);
    this.baseCamPos.set(f.camX, f.camY, f.camZ);
    this.baseLookAt.set(f.lookX, f.lookY, f.lookZ);
  }
}
