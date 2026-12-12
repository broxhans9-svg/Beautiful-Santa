import { gsap } from '../../vendor/gsap/index.js';

/**
 * 四幕式电影动画导演模块（GSAP Timeline）
 * 第一幕：粉色发光礼盒开启与星光扩散
 * 第二幕：光点汇聚、粉色光线螺旋上升、圣诞树由下向上逐层诞生
 * 第三幕：流光丝带缠绕、树顶水晶爱心点亮、星尘漂浮与背景柔光浮现
 * 第四幕：镜头构图过渡与衬线圣诞祝福语逐行优雅淡入
 */
export class StoryDirector {
  constructor({
    sceneManager,
    starfield,
    giftBox,
    particleTree,
    spiralRibbon,
    crystalHeart,
    groundGlow,
    config
  }) {
    this.sceneManager = sceneManager;
    this.starfield = starfield;
    this.giftBox = giftBox;
    this.particleTree = particleTree;
    this.spiralRibbon = spiralRibbon;
    this.crystalHeart = crystalHeart;
    this.groundGlow = groundGlow;
    this.config = config;

    this.state = 'waiting_gift'; // 'waiting_gift' | 'playing' | 'completed'
    this.timeline = null;

    this.dom = {
      ambientBg: document.getElementById('ambient-bg'),
      giftPrompt: document.getElementById('gift-prompt'),
      promptMain: document.getElementById('prompt-main'),
      promptSub: document.getElementById('prompt-sub'),
      wishPanel: document.getElementById('wish-panel'),
      wishRecipient: document.getElementById('wish-recipient'),
      wishEn: document.getElementById('wish-en'),
      wishDivider: document.getElementById('wish-divider'),
      wishZh: document.getElementById('wish-zh'),
      wishMessage: document.getElementById('wish-message'),
      wishSender: document.getElementById('wish-sender'),
      btnReplay: document.getElementById('btn-replay')
    };

    this._populateConfiguredText();
    this.resetToActOne(true);
  }

  _populateConfiguredText() {
    const g = this.config.greeting || {};

    if (this.dom.promptMain) {
      this.dom.promptMain.textContent = g.promptText || 'A little surprise for you';
    }
    if (this.dom.promptSub) {
      this.dom.promptSub.textContent = g.promptHint || '';
      this.dom.promptSub.style.display = g.promptHint ? '' : 'none';
    }

    const setField = (el, text) => {
      if (!el) return;
      const clean = (text || '').trim();
      el.textContent = clean;
      el.style.display = clean ? '' : 'none';
    };

    setField(this.dom.wishRecipient, g.recipient);
    setField(this.dom.wishEn, g.englishTitle || 'Merry Christmas');

    const zhClean = (g.chineseTitle || '').trim();
    if (this.dom.wishZh && this.dom.wishDivider) {
      this.dom.wishZh.textContent = zhClean;
      this.dom.wishDivider.style.display = zhClean ? '' : 'none';
    }

    // 支持数组或换行字符串，拆分为独立逐行淡入元素
    if (this.dom.wishMessage) {
      this.dom.wishMessage.innerHTML = '';
      const rawLines = Array.isArray(g.message)
        ? g.message
        : String(g.message || '')
            .split(/\r?\n/)
            .filter(Boolean);

      for (const line of rawLines) {
        const trimmed = String(line).trim();
        if (!trimmed) continue;
        const p = document.createElement('p');
        p.className = 'wish-line wish-message-line';
        p.textContent = trimmed;
        this.dom.wishMessage.appendChild(p);
      }
    }

    setField(this.dom.wishSender, g.sender);
  }

  _getVisibleWishLines() {
    if (!this.dom.wishPanel) return [];
    const nodes = this.dom.wishPanel.querySelectorAll('.wish-line');
    return Array.from(nodes).filter((el) => el.style.display !== 'none');
  }

  /**
   * 重置回第一幕：等待开启发光粉色礼物盒
   */
  resetToActOne(immediate = false) {
    if (this.timeline) {
      this.timeline.kill();
      this.timeline = null;
    }
    gsap.killTweensOf(this.sceneManager.baseCamPos);
    gsap.killTweensOf(this.sceneManager.baseLookAt);

    this.state = 'waiting_gift';

    // UI 状态恢复
    this.dom.ambientBg?.classList.remove('is-lit');
    this.dom.giftPrompt?.classList.remove('is-hidden');
    this.dom.btnReplay?.classList.add('is-hidden');
    this.dom.wishPanel?.setAttribute('aria-hidden', 'true');

    const wishLines = this._getVisibleWishLines();
    gsap.set(wishLines, { opacity: 0, y: 14 });

    // 3D 实体状态恢复
    this.giftBox.reset();

    this.starfield.uniforms.uOpacity.value = 0.24;
    this.starfield.uniforms.uDrift.value = 0.25;

    this.particleTree.uniforms.uVisibility.value = 0.0;
    this.particleTree.uniforms.uGatherProgress.value = 0.0;
    this.particleTree.uniforms.uGrowProgress.value = 0.0;
    this.particleTree.uniforms.uBrightness.value = 0.65;
    this.particleTree.beamUniforms.uOpacity.value = 0.0;
    this.particleTree.updateGuideBeam(0);

    this.spiralRibbon.setReveal(0);
    this.spiralRibbon.setOpacity(0);

    this.crystalHeart.setReveal(0);
    this.groundGlow.setOpacity(0);

    if (immediate) {
      this.sceneManager.applyStageFraming('gift', true);
    } else {
      const f = this.sceneManager.applyStageFraming('gift', false);
      gsap.to(this.sceneManager.baseCamPos, {
        x: f.camX,
        y: f.camY,
        z: f.camZ,
        duration: 1.2,
        ease: 'power2.inOut'
      });
      gsap.to(this.sceneManager.baseLookAt, {
        x: f.lookX,
        y: f.lookY,
        z: f.lookZ,
        duration: 1.2,
        ease: 'power2.inOut'
      });
    }
  }

  /**
   * 用户点击礼物盒后触发完整四幕叙事
   */
  openGiftAndPlay() {
    if (this.state !== 'waiting_gift') return;
    this.state = 'playing';

    this.dom.giftPrompt?.classList.add('is-hidden');

    const proxy = {
      giftOpen: 0,
      boxAlpha: 1,
      guideProgress: 0,
      ribbonReveal: 0,
      ribbonAlpha: 0,
      heartReveal: 0,
      groundAlpha: 0
    };

    const tl = gsap.timeline({
      onComplete: () => {
        this.state = 'completed';
        this.dom.btnReplay?.classList.remove('is-hidden');
      }
    });
    this.timeline = tl;

    // =====================================================
    // 第一幕：礼物盒缓缓开启，粉色星光向四周轻柔扩散
    // =====================================================
    tl.to(
      proxy,
      {
        giftOpen: 1,
        duration: 1.35,
        ease: 'power2.inOut',
        onUpdate: () => this.giftBox.setOpenProgress(proxy.giftOpen)
      },
      0.0
    );

    tl.to(
      this.giftBox.burstUniforms.uOpacity,
      { value: 0.95, duration: 0.32, ease: 'power1.out' },
      0.34
    );

    tl.to(
      this.giftBox.burstUniforms.uProgress,
      { value: 1.0, duration: 2.15, ease: 'power2.out' },
      0.34
    );

    tl.to(
      this.giftBox.burstUniforms.uOpacity,
      { value: 0.0, duration: 0.85, ease: 'power1.in' },
      1.65
    );

    // 实体礼盒化作漫天星尘消散，无缝衔接圣诞树初始散落星云
    tl.to(
      proxy,
      {
        boxAlpha: 0,
        duration: 0.95,
        ease: 'power2.inOut',
        onUpdate: () => this.giftBox.setBoxOpacity(proxy.boxAlpha)
      },
      0.92
    );

    tl.to(
      this.particleTree.uniforms.uVisibility,
      { value: 1.0, duration: 1.25, ease: 'power2.out' },
      0.78
    );

    // 镜头缓缓后拉至完整圣诞树全景机位
    tl.call(
      () => {
        const f = this.sceneManager.applyStageFraming('tree', false);
        gsap.to(this.sceneManager.baseCamPos, {
          x: f.camX,
          y: f.camY,
          z: f.camZ,
          duration: 2.5,
          ease: 'power2.inOut'
        });
        gsap.to(this.sceneManager.baseLookAt, {
          x: f.lookX,
          y: f.lookY,
          z: f.lookZ,
          duration: 2.5,
          ease: 'power2.inOut'
        });
      },
      null,
      0.85
    );

    // =====================================================
    // 第二幕：圣诞树诞生（光点向中心聚拢 + 粉色光线螺旋上升逐层凝树）
    // =====================================================
    tl.to(
      this.particleTree.uniforms.uGatherProgress,
      { value: 1.0, duration: 1.65, ease: 'power2.inOut' },
      1.75
    );

    tl.to(
      proxy,
      {
        groundAlpha: 0.52,
        duration: 1.8,
        ease: 'power2.out',
        onUpdate: () => this.groundGlow.setOpacity(proxy.groundAlpha)
      },
      2.3
    );

    // 底部粉色螺旋光线亮起并向上盘旋引导
    tl.to(
      this.particleTree.beamUniforms.uOpacity,
      { value: 0.92, duration: 0.45, ease: 'power1.out' },
      2.65
    );

    tl.to(
      proxy,
      {
        guideProgress: 1.0,
        duration: 4.3,
        ease: 'power1.inOut',
        onUpdate: () => this.particleTree.updateGuideBeam(proxy.guideProgress)
      },
      2.65
    );

    // 树体粒子紧随螺旋光线由下至上逐层生长，亮度同步柔和攀升
    tl.to(
      this.particleTree.uniforms.uGrowProgress,
      { value: 1.0, duration: 4.45, ease: 'power1.inOut' },
      2.78
    );

    tl.to(
      this.particleTree.uniforms.uBrightness,
      { value: 0.88, duration: 4.2, ease: 'sine.inOut' },
      2.9
    );

    // 引导光线抵达树顶后柔和隐去
    tl.to(
      this.particleTree.beamUniforms.uOpacity,
      { value: 0.0, duration: 0.7, ease: 'power2.in' },
      6.45
    );

    // =====================================================
    // 第三幕：点亮圣诞树（发光丝带向上缠绕 + 树顶水晶爱心点亮 + 星尘氛围苏醒）
    // =====================================================
    tl.to(
      proxy,
      {
        ribbonAlpha: 1.0,
        duration: 0.7,
        ease: 'power1.out',
        onUpdate: () => this.spiralRibbon.setOpacity(proxy.ribbonAlpha)
      },
      6.85
    );

    tl.to(
      proxy,
      {
        ribbonReveal: 1.0,
        duration: 2.85,
        ease: 'power2.inOut',
        onUpdate: () => this.spiralRibbon.setReveal(proxy.ribbonReveal)
      },
      6.85
    );

    // 丝带将抵树顶时，半透明玫瑰水晶爱心渐次绽放点亮
    tl.to(
      proxy,
      {
        heartReveal: 1.0,
        duration: 1.65,
        ease: 'power2.out',
        onUpdate: () => this.crystalHeart.setReveal(proxy.heartReveal)
      },
      8.85
    );

    // 树体整体亮度与地面光晕温润提升，背景星尘漂浮并浮现极轻柔粉色光晕
    tl.to(
      this.particleTree.uniforms.uBrightness,
      { value: 1.05, duration: 2.4, ease: 'sine.out' },
      7.4
    );

    tl.to(
      proxy,
      {
        groundAlpha: 1.0,
        duration: 2.2,
        ease: 'sine.out',
        onUpdate: () => this.groundGlow.setOpacity(proxy.groundAlpha)
      },
      7.4
    );

    tl.to(
      this.starfield.uniforms.uOpacity,
      { value: 0.56, duration: 2.6, ease: 'sine.inOut' },
      7.2
    );

    tl.to(
      this.starfield.uniforms.uDrift,
      { value: 1.0, duration: 2.6, ease: 'sine.inOut' },
      7.2
    );

    tl.call(
      () => {
        this.dom.ambientBg?.classList.add('is-lit');
      },
      null,
      7.5
    );

    // =====================================================
    // 第四幕：圣诞祝福（镜头优雅落位 + 衬线祝福文字逐行淡入）
    // =====================================================
    tl.call(
      () => {
        const f = this.sceneManager.applyStageFraming('wish', false);
        gsap.to(this.sceneManager.baseCamPos, {
          x: f.camX,
          y: f.camY,
          z: f.camZ,
          duration: 2.3,
          ease: 'power3.inOut'
        });
        gsap.to(this.sceneManager.baseLookAt, {
          x: f.lookX,
          y: f.lookY,
          z: f.lookZ,
          duration: 2.3,
          ease: 'power3.inOut'
        });
      },
      null,
      10.0
    );

    tl.call(
      () => {
        this.dom.wishPanel?.setAttribute('aria-hidden', 'false');
      },
      null,
      10.8
    );

    const wishLines = this._getVisibleWishLines();
    if (wishLines.length > 0) {
      tl.to(
        wishLines,
        {
          opacity: 1,
          y: 0,
          duration: 1.15,
          stagger: 0.42,
          ease: 'power2.out'
        },
        10.95
      );
    }
  }

  replay() {
    this.resetToActOne(false);
    // 简短停顿后自动或允许用户再次点击礼盒：重播保留完整仪式感，回到发光礼盒等待轻触开启
  }
}
