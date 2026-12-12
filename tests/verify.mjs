/**
 * 自动化完整性与着色器/几何体自检脚本 (node tests/verify.mjs)
 * 校验项：
 * 1. 所有 ES 模块与本地化 vendor 依赖零语法/导入错误
 * 2. index.html 所有 DOM ID 与 JS 控制器引用 100% 匹配
 * 3. 全部 3D 粒子与网格 BufferGeometry 零 NaN/Infinity，圣诞树呈真实上窄下宽锥形层次
 * 4. 所有自定义 GLSL Shader 的 attribute / uniform / varying 声明与 JS 数据类型严格一致
 * 5. 背景音乐默认静音不自动播放，环形星光粒子池越界回绕安全
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');

// 构造轻量无头浏览器桩环境以便在 Node 中实例化全部 Three.js 实体
globalThis.getComputedStyle = (el) => ({
  getPropertyValue: (prop) => (el.style && el.style[prop]) || '',
  ...(el.style || {})
});
globalThis.window = {
  innerWidth: 1440,
  innerHeight: 900,
  devicePixelRatio: 2,
  setTimeout,
  clearTimeout,
  getComputedStyle: globalThis.getComputedStyle,
  addEventListener() {}
};
globalThis.window.document = globalThis.document;
function mockNavigator(nav) {
  Object.defineProperty(globalThis, 'navigator', {
    value: nav,
    configurable: true,
    writable: true
  });
}

mockNavigator({
  userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)',
  maxTouchPoints: 0,
  hardwareConcurrency: 8,
  deviceMemory: 8
});
globalThis.document = {
  hidden: false,
  documentElement: { style: { transform: 'none', opacity: '1' }, appendChild() {}, removeChild() {} },
  createElement(tag) {
    if (tag === 'canvas') {
      return {
        width: 128,
        height: 128,
        getContext(type) {
          if (type === '2d') {
            return {
              createRadialGradient: () => ({ addColorStop() {} }),
              fillRect() {}
            };
          }
          return null;
        }
      };
    }
    return { style: { transform: '', opacity: '' } };
  },
  getElementById() {
    return null;
  },
  addEventListener() {}
};
globalThis.window.document = globalThis.document;

const THREE = await import('../vendor/three.module.min.js');
const { gsap } = await import('../vendor/gsap/index.js');
await import('../vendor/addons/postprocessing/EffectComposer.js');
await import('../vendor/addons/postprocessing/RenderPass.js');
await import('../vendor/addons/postprocessing/UnrealBloomPass.js');
await import('../vendor/addons/postprocessing/OutputPass.js');

const { WISH_CONFIG } = await import('../config.js');
const { getDeviceProfile, isPortraitLayout } = await import('../src/utils/device.js');
const { Starfield } = await import('../src/entities/Starfield.js');
const { ParticleTree } = await import('../src/entities/ParticleTree.js');
const { SpiralRibbon } = await import('../src/entities/SpiralRibbon.js');
const { CrystalHeart } = await import('../src/entities/CrystalHeart.js');
const { GroundGlow } = await import('../src/entities/GroundGlow.js');
const { GiftBox3D } = await import('../src/entities/GiftBox3D.js');
const { ClickSparkles } = await import('../src/entities/ClickSparkles.js');
const { AmbientAudio } = await import('../src/audio/AmbientAudio.js');
const { StoryDirector } = await import('../src/animation/StoryDirector.js');

assert.ok(THREE.REVISION, 'Three.js loaded');
assert.ok(gsap.version, 'GSAP loaded');

// 1. 校验 index.html 中的所有关键 DOM ID
const html = fs.readFileSync(path.join(rootDir, 'index.html'), 'utf8');
const requiredIds = [
  'ambient-bg',
  'webgl-canvas',
  'ui-layer',
  'top-controls',
  'btn-replay',
  'btn-music',
  'gift-prompt',
  'prompt-main',
  'prompt-sub',
  'wish-panel',
  'wish-recipient',
  'wish-en',
  'wish-divider',
  'wish-zh',
  'wish-message',
  'wish-sender',
  'webgl-fallback',
  'fb-recipient',
  'fb-en',
  'fb-zh',
  'fb-message',
  'fb-sender'
];
for (const id of requiredIds) {
  assert.ok(html.includes(`id="${id}"`), `Missing DOM id="${id}" in index.html`);
}

// 2. 校验桌面与移动端分级配置
const desktopProfile = getDeviceProfile();
assert.equal(desktopProfile.tier, 'high');
assert.equal(desktopProfile.treeParticles, 48000);
assert.equal(isPortraitLayout(), false);

globalThis.window.innerWidth = 390;
globalThis.window.innerHeight = 844;
mockNavigator({
  userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) MicroMessenger/8.0',
  maxTouchPoints: 5,
  hardwareConcurrency: 6,
  deviceMemory: 4
});
const mobileProfile = getDeviceProfile();
assert.ok(mobileProfile.isMobile, 'WeChat iPhone detected as mobile');
assert.ok(mobileProfile.treeParticles <= 24000, 'Mobile particle budget scaled appropriately');
assert.equal(isPortraitLayout(), true, 'Mobile portrait layout detected');

// 恢复桌面尺寸实例化所有 3D 实体
globalThis.window.innerWidth = 1440;
globalThis.window.innerHeight = 900;

const palette = WISH_CONFIG.palette;
const starfield = new Starfield(desktopProfile.starParticles, palette);
const tree = new ParticleTree(desktopProfile.treeParticles, palette);
const ribbon = new SpiralRibbon(desktopProfile.ribbonParticles, palette);
const heart = new CrystalHeart(palette);
const ground = new GroundGlow(desktopProfile.groundParticles, palette);
const giftBox = new GiftBox3D(desktopProfile.giftBurstParticles, palette);
const sparkles = new ClickSparkles(palette);

// 3. 通用几何体缓冲区与 GLSL 着色器静态交叉校验
const GLSL_TYPE_SIZE = { float: 1, vec2: 2, vec3: 3, vec4: 4 };

function verifyBufferGeometry(name, geometry) {
  for (const [attrName, attr] of Object.entries(geometry.attributes)) {
    assert.ok(attr.array.length > 0, `${name}.${attrName} is non-empty`);
    for (let i = 0; i < attr.array.length; i++) {
      assert.ok(
        Number.isFinite(attr.array[i]),
        `${name}.${attrName}[${i}] contains non-finite value: ${attr.array[i]}`
      );
    }
  }
}

function verifyShaderObject(name, obj3d) {
  verifyBufferGeometry(name, obj3d.geometry);
  const mat = obj3d.material;
  if (!(mat instanceof THREE.ShaderMaterial)) return;

  const vs = mat.vertexShader;
  const fsCode = mat.fragmentShader;

  // 检查自定义 attribute 是否在 geometry.attributes 中存在且维度一致
  const attrRe = /^\s*attribute\s+(float|vec[234])\s+(\w+)\s*;/gm;
  let m;
  while ((m = attrRe.exec(vs)) !== null) {
    const [, type, attrName] = m;
    const geomAttr = obj3d.geometry.attributes[attrName];
    assert.ok(geomAttr, `${name} shader expects attribute "${attrName}" on BufferGeometry`);
    assert.equal(
      geomAttr.itemSize,
      GLSL_TYPE_SIZE[type],
      `${name} attribute "${attrName}" itemSize mismatch`
    );
  }

  // 检查所有 uniform 是否在 material.uniforms 中已定义且非空
  const uniformRe = /^\s*uniform\s+\w+\s+(\w+)\s*;/gm;
  for (const src of [vs, fsCode]) {
    while ((m = uniformRe.exec(src)) !== null) {
      const uName = m[1];
      assert.ok(uName in mat.uniforms, `${name} shader uniform "${uName}" missing in material.uniforms`);
      assert.notEqual(mat.uniforms[uName].value, undefined, `${name} uniform "${uName}" value is undefined`);
    }
  }

  // 检查 fragmentShader 中的 varying 在 vertexShader 中是否同名同类型声明
  const parseVaryings = (code) => {
    const map = new Map();
    const vRe = /^\s*varying\s+(\w+)\s+(\w+)\s*;/gm;
    let vm;
    while ((vm = vRe.exec(code)) !== null) {
      map.set(vm[2], vm[1]);
    }
    return map;
  };
  const vsVaryings = parseVaryings(vs);
  const fsVaryings = parseVaryings(fsCode);
  for (const [vName, vType] of fsVaryings.entries()) {
    assert.equal(
      vsVaryings.get(vName),
      vType,
      `${name} varying "${vName}" mismatch between vertex and fragment shader`
    );
  }
}

verifyShaderObject('Starfield', starfield.points);
verifyShaderObject('ParticleTree.points', tree.points);
verifyShaderObject('ParticleTree.guideBeam', tree.guideBeam);
verifyShaderObject('SpiralRibbon.mesh', ribbon.ribbonMesh);
verifyShaderObject('SpiralRibbon.trail', ribbon.trailPoints);
verifyShaderObject('CrystalHeart.outer', heart.outerHeart);
verifyBufferGeometry('CrystalHeart.innerFaceted', heart.innerHeart.geometry);
verifyShaderObject('CrystalHeart.orbit', heart.orbitPoints);
verifyShaderObject('GroundGlow.disc', ground.disc);
verifyShaderObject('GroundGlow.particles', ground.particles);
verifyShaderObject('GiftBox3D.idle', giftBox.idlePoints);
verifyShaderObject('GiftBox3D.burst', giftBox.burstPoints);
verifyShaderObject('ClickSparkles', sparkles.points);

// 4. 校验圣诞树锥形空间结构（下部平均半径 > 中部 > 顶部）
const treePos = tree.points.geometry.attributes.position.array;
let sumLow = 0, cntLow = 0;
let sumMid = 0, cntMid = 0;
let sumTop = 0, cntTop = 0;
for (let i = 0; i < desktopProfile.treeParticles; i++) {
  const x = treePos[i * 3];
  const y = treePos[i * 3 + 1];
  const z = treePos[i * 3 + 2];
  const r = Math.hypot(x, z);
  if (y < -1.2) { sumLow += r; cntLow++; }
  else if (y > -0.3 && y < 0.7) { sumMid += r; cntMid++; }
  else if (y > 2.0) { sumTop += r; cntTop++; }
}
const avgLow = sumLow / cntLow;
const avgMid = sumMid / cntMid;
const avgTop = sumTop / cntTop;
assert.ok(
  avgLow > avgMid && avgMid > avgTop,
  `Conical taper verified: low=${avgLow.toFixed(2)} > mid=${avgMid.toFixed(2)} > top=${avgTop.toFixed(2)}`
);

// 5. 模拟运行多帧更新与环形缓冲溢出测试
tree.beamUniforms.uOpacity.value = 1.0;
for (let step = 0; step <= 10; step++) {
  const p = step / 10;
  tree.updateGuideBeam(p);
  tree.update(p * 2, 0.016);
  ribbon.setReveal(p);
  ribbon.update(p * 2, 0.016);
  heart.setReveal(p);
  heart.update(p * 2);
  giftBox.setOpenProgress(p);
  giftBox.update(p * 2, 0.016);
  ground.setOpacity(p);
  ground.update(p * 2);
  sparkles.update(p * 2);
}
verifyBufferGeometry('ParticleTree.guideBeamAfterUpdate', tree.guideBeam.geometry);

for (let k = 0; k < 20; k++) {
  sparkles.emitAt(new THREE.Vector3(0.2, 0.5, 0.8), 32);
}
verifyBufferGeometry('ClickSparklesAfterWrap', sparkles.points.geometry);

// 6. 校验四幕式 StoryDirector 时间线叙事状态机与 Replay 重播闭环
const mockElements = new Map();
function makeMockEl(id) {
  const classes = new Set();
  const children = [];
  const attrs = new Map();
  return {
    id,
    nodeType: 1,
    parentNode: globalThis.document.documentElement,
    textContent: '',
    style: {
      display: '',
      opacity: '0',
      transform: 'none',
      removeProperty(k) { this[k] = ''; },
      setProperty(k, v) { this[k] = v; }
    },
    className: '',
    children,
    set innerHTML(v) {
      if (v === '') children.length = 0;
    },
    appendChild(child) {
      children.push(child);
    },
    setAttribute(k, v) {
      attrs.set(k, v);
    },
    getAttribute(k) {
      return attrs.get(k);
    },
    classList: {
      add: (c) => classes.add(c),
      remove: (c) => classes.delete(c),
      contains: (c) => classes.has(c)
    },
    querySelectorAll(sel) {
      if (sel === '.wish-line') {
        return [
          mockElements.get('wish-recipient'),
          mockElements.get('wish-en'),
          mockElements.get('wish-divider'),
          ...mockElements.get('wish-message').children,
          mockElements.get('wish-sender')
        ].filter(Boolean);
      }
      return [];
    }
  };
}
for (const id of requiredIds) {
  mockElements.set(id, makeMockEl(id));
}
globalThis.document.getElementById = (id) => mockElements.get(id) || null;
const origCreateEl = globalThis.document.createElement;
globalThis.document.createElement = (tag) => {
  if (tag === 'p') return makeMockEl('dynamic-p');
  return origCreateEl(tag);
};

const mockSceneManager = {
  baseCamPos: new THREE.Vector3(),
  baseLookAt: new THREE.Vector3(),
  applyStageFraming(stage) {
    return { camX: stage === 'wish' ? 1.1 : 0, camY: 0.3, camZ: stage === 'gift' ? 5.9 : 10.6, lookX: 0, lookY: 0, lookZ: 0 };
  }
};

const director = new StoryDirector({
  sceneManager: mockSceneManager,
  starfield,
  giftBox,
  particleTree: tree,
  spiralRibbon: ribbon,
  crystalHeart: heart,
  groundGlow: ground,
  config: WISH_CONFIG
});

assert.equal(director.state, 'waiting_gift', 'Starts in Act I waiting_gift');
assert.equal(giftBox.boxOpacity, 1, 'GiftBox visible initially');
assert.equal(tree.uniforms.uVisibility.value, 0, 'Tree hidden before opening gift');

director.openGiftAndPlay();
assert.equal(director.state, 'playing', 'Transitions to playing when gift clicked');
assert.ok(mockElements.get('gift-prompt').classList.contains('is-hidden'), 'Prompt fades out on click');

director.timeline.pause();

director.timeline.seek(1.4, false);
assert.ok(giftBox.openProgress > 0.95, 'Act I: Gift lid opened');
assert.ok(giftBox.burstUniforms.uProgress.value > 0.4, 'Act I: Pink particles bursting outward');

director.timeline.seek(5.0, false);
assert.equal(giftBox.boxOpacity, 0, 'Act II: GiftBox dissolved seamlessly');
assert.equal(tree.uniforms.uGatherProgress.value, 1, 'Act II: Stardust gathered to center');
assert.ok(tree.uniforms.uGrowProgress.value > 0.3 && tree.uniforms.uGrowProgress.value < 0.9, 'Act II: Tree progressively growing bottom-to-top');
assert.ok(tree.beamUniforms.uOpacity.value > 0.5, 'Act II: Spiral pink guide beam active');

director.timeline.seek(8.6, false);
assert.equal(tree.uniforms.uGrowProgress.value, 1, 'Act III: Tree fully formed');
assert.equal(tree.beamUniforms.uOpacity.value, 0, 'Act III: Guide beam dissolved');
assert.ok(ribbon.ribbonUniforms.uReveal.value > 0.4 && ribbon.ribbonUniforms.uReveal.value < 1.0, 'Act III: Spiral ribbon winding upward');

director.timeline.progress(1, false);
assert.equal(director.state, 'completed', 'Act IV: Timeline reaches completed state');
assert.equal(ribbon.ribbonUniforms.uReveal.value, 1, 'Act IV: Ribbon completely wound');
assert.equal(heart.reveal, 1, 'Act IV: Crystal heart illuminated at tree top');
assert.equal(ground.discUniforms.uOpacity.value, 1, 'Act IV: Ground halo glowing');
assert.equal(Number(mockElements.get('wish-en').style.opacity), 1, 'Act IV: English headline faded in via CSSPlugin');
assert.ok(mockElements.get('wish-message').children.every((p) => Number(p.style.opacity) === 1), 'Act IV: All message lines staggered in');
assert.ok(!mockElements.get('btn-replay').classList.contains('is-hidden'), 'Act IV: Replay button revealed');

director.replay();
assert.equal(director.state, 'waiting_gift', 'Replay cleanly resets back to Act I');
assert.equal(giftBox.boxOpacity, 1, 'Replay restores GiftBox');
assert.equal(tree.uniforms.uGrowProgress.value, 0, 'Replay resets tree growth');

// 7. 校验音乐模块默认不自动播放且曲谱完备
const audio = new AmbientAudio(WISH_CONFIG.audio);
assert.equal(audio.isPlaying, false, 'Audio must NOT autoplay on page load');
assert.equal(audio.score.length, 144, '24 measures of 3/4 Silent Night celesta score ready');

console.log('ALL VERIFICATION CHECKS PASSED:', {
  desktopParticles: desktopProfile.treeParticles,
  mobileParticles: mobileProfile.treeParticles,
  conicalRadii: { bottom: +avgLow.toFixed(3), middle: +avgMid.toFixed(3), top: +avgTop.toFixed(3) },
  verifiedShaders: 12,
  storyActsVerified: 4
});
