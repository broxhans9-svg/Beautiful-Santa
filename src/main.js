import * as THREE from '../vendor/three.module.min.js';
import { gsap } from '../vendor/gsap/index.js';
import { WISH_CONFIG } from '../config.js';
import { checkWebGLSupport, getDeviceProfile } from './utils/device.js';
import { SceneManager } from './scene/SceneManager.js';
import { Starfield } from './entities/Starfield.js';
import { GiftBox3D } from './entities/GiftBox3D.js';
import { ParticleTree } from './entities/ParticleTree.js';
import { SpiralRibbon } from './entities/SpiralRibbon.js';
import { CrystalHeart } from './entities/CrystalHeart.js';
import { GroundGlow } from './entities/GroundGlow.js';
import { ClickSparkles } from './entities/ClickSparkles.js';
import { StoryDirector } from './animation/StoryDirector.js';
import { InputController } from './interaction/InputController.js';
import { AmbientAudio } from './audio/AmbientAudio.js';

/**
 * A Christmas Wish —— 主应用程序入口
 */
function showWebGLFallback() {
  const fallback = document.getElementById('webgl-fallback');
  const uiLayer = document.getElementById('ui-layer');
  if (uiLayer) uiLayer.style.display = 'none';
  if (!fallback) return;

  const g = WISH_CONFIG.greeting || {};
  const setTxt = (id, val) => {
    const el = document.getElementById(id);
    if (!el) return;
    const clean = (val || '').trim();
    el.textContent = clean;
    el.style.display = clean ? '' : 'none';
  };

  setTxt('fb-recipient', g.recipient);
  setTxt('fb-en', g.englishTitle || 'Merry Christmas');
  setTxt('fb-zh', g.chineseTitle);
  setTxt('fb-sender', g.sender);

  const msgEl = document.getElementById('fb-message');
  if (msgEl) {
    const lines = Array.isArray(g.message) ? g.message : [g.message || ''];
    msgEl.innerHTML = lines
      .map((l) => String(l).trim())
      .filter(Boolean)
      .map((l) => `<p>${l}</p>`)
      .join('');
  }

  fallback.hidden = false;
}

function bootstrap() {
  if (!checkWebGLSupport()) {
    showWebGLFallback();
    return;
  }

  const canvas = document.getElementById('webgl-canvas');
  const profile = getDeviceProfile();
  const palette = WISH_CONFIG.palette || {};

  let sceneManager;
  try {
    sceneManager = new SceneManager(canvas, profile, palette);
  } catch {
    showWebGLFallback();
    return;
  }

  // 防止切后台再切回时 GSAP 动画跳帧
  gsap.ticker.lagSmoothing(500, 33);

  // 初始化三维场景元素（全部复用 BufferGeometry 与 GPU ShaderMaterial）
  const starfield = new Starfield(profile.starParticles, palette);
  const giftBox = new GiftBox3D(profile.giftBurstParticles, palette);
  const particleTree = new ParticleTree(profile.treeParticles, palette);
  const spiralRibbon = new SpiralRibbon(profile.ribbonParticles, palette);
  const crystalHeart = new CrystalHeart(palette);
  const groundGlow = new GroundGlow(profile.groundParticles, palette);
  const clickSparkles = new ClickSparkles(palette);

  sceneManager.scene.add(
    starfield.points,
    groundGlow.group,
    particleTree.group,
    spiralRibbon.group,
    crystalHeart.group,
    giftBox.group,
    clickSparkles.points
  );

  // 四幕式动画叙事导演
  const storyDirector = new StoryDirector({
    sceneManager,
    starfield,
    giftBox,
    particleTree,
    spiralRibbon,
    crystalHeart,
    groundGlow,
    config: WISH_CONFIG
  });

  // 鼠标与移动端触摸交互控制
  const inputController = new InputController({
    canvas,
    sceneManager,
    giftBox,
    particleTree,
    clickSparkles,
    storyDirector
  });

  // 圣诞氛围音乐控制（默认不自动发声）
  const ambientAudio = new AmbientAudio(WISH_CONFIG.audio);
  const btnMusic = document.getElementById('btn-music');
  if (btnMusic) {
    if (WISH_CONFIG.audio?.enabled === false) {
      btnMusic.style.display = 'none';
    } else {
      btnMusic.addEventListener('click', async (e) => {
        e.stopPropagation();
        const active = await ambientAudio.toggle();
        btnMusic.classList.toggle('is-playing', active);
        btnMusic.setAttribute('aria-pressed', String(active));
      });
    }
  }

  // 重新播放按钮
  const btnReplay = document.getElementById('btn-replay');
  if (btnReplay) {
    btnReplay.addEventListener('click', (e) => {
      e.stopPropagation();
      storyDirector.replay();
    });
  }

  // 窗口与移动端旋转/地址栏伸缩自适应
  let resizeTimer = null;
  const handleResize = () => {
    const dpr = Math.min(window.devicePixelRatio || 1, profile.isMobile ? 1.75 : 2.0);
    sceneManager.resize();
    starfield.setPixelRatio(dpr);
    giftBox.setPixelRatio(dpr);
    particleTree.setPixelRatio(dpr);
    spiralRibbon.setPixelRatio(dpr);
    crystalHeart.setPixelRatio(dpr);
    groundGlow.setPixelRatio(dpr);
    clickSparkles.setPixelRatio(dpr);
  };

  window.addEventListener('resize', () => {
    handleResize();
    clearTimeout(resizeTimer);
    // 兼容 iOS Safari / 微信内置浏览器工具栏展开收起后的延迟视口稳定
    resizeTimer = setTimeout(handleResize, 180);
  });

  // 页面切到后台时自动降频节流并静音恢复，避免无谓耗电
  let isPageHidden = document.hidden;
  let lastHiddenRenderTime = 0;

  document.addEventListener('visibilitychange', () => {
    isPageHidden = document.hidden;
    ambientAudio.handleVisibilityChange(isPageHidden);
  });

  // 自适应帧率守护：在低算力移动设备上若持续低于 34 FPS，自动关闭后期 Bloom 保流畅
  let fpsSampleFrames = 0;
  let fpsSampleDuration = 0;
  let bloomDowngraded = false;

  const clock = new THREE.Clock();
  let elapsed = 0;

  function animate(now) {
    requestAnimationFrame(animate);

    if (isPageHidden) {
      // 后台状态降至极低心跳（约每 600ms 同步一次时钟），彻底释放 GPU 负载
      if (now - lastHiddenRenderTime < 600) return;
      lastHiddenRenderTime = now;
      clock.getDelta();
      return;
    }

    const rawDelta = clock.getDelta();
    const dt = Math.min(rawDelta, 0.05);
    elapsed += dt;

    // 动画播放期间进行性能监测与自动平滑降级
    if (!bloomDowngraded && sceneManager.useBloom && storyDirector.state === 'playing') {
      fpsSampleFrames++;
      fpsSampleDuration += rawDelta;
      if (fpsSampleFrames >= 90) {
        const avgFps = fpsSampleFrames / Math.max(fpsSampleDuration, 0.001);
        if (avgFps < 34) {
          sceneManager.setBloomEnabled(false);
          bloomDowngraded = true;
        }
        fpsSampleFrames = 0;
        fpsSampleDuration = 0;
      }
    }

    starfield.update(elapsed);
    giftBox.update(elapsed, dt);
    particleTree.update(elapsed, dt);
    spiralRibbon.update(elapsed, dt);
    crystalHeart.update(elapsed);
    groundGlow.update(elapsed);
    clickSparkles.update(elapsed);

    inputController.update(dt);
    sceneManager.update(dt);
    sceneManager.render();
  }

  requestAnimationFrame(animate);
}

bootstrap();
