import * as THREE from '../../vendor/three.module.min.js';

/**
 * 鼠标与移动端触摸交互控制器
 * - 轻微视角视差跟随
 * - 靠近圣诞树粒子时的三维空间射线微扰动
 * - 第一幕礼盒悬停高亮与点击开启
 * - 屏幕轻触 / 点击释放粉色星光
 */
export class InputController {
  constructor({ canvas, sceneManager, giftBox, particleTree, clickSparkles, storyDirector }) {
    this.canvas = canvas;
    this.sceneManager = sceneManager;
    this.giftBox = giftBox;
    this.particleTree = particleTree;
    this.clickSparkles = clickSparkles;
    this.storyDirector = storyDirector;

    this.raycaster = new THREE.Raycaster();
    this.ndc = new THREE.Vector2(0, 0);
    this.pointerDownPos = new THREE.Vector2(0, 0);
    this.pointerActive = 0;
    this.targetPointerActive = 0;

    this.sparklePlane = new THREE.Plane(new THREE.Vector3(0, 0, 1), -0.9);
    this.intersectPoint = new THREE.Vector3();

    this._bindEvents();
  }

  _updateNDC(clientX, clientY) {
    const w = Math.max(window.innerWidth, 1);
    const h = Math.max(window.innerHeight, 1);
    this.ndc.x = (clientX / w) * 2 - 1;
    this.ndc.y = -(clientY / h) * 2 + 1;
  }

  _bindEvents() {
    const giftPrompt = document.getElementById('gift-prompt');
    if (giftPrompt) {
      giftPrompt.addEventListener('click', (e) => {
        e.stopPropagation();
        this.storyDirector.openGiftAndPlay();
      });
      giftPrompt.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          this.storyDirector.openGiftAndPlay();
        }
      });
    }

    this.canvas.addEventListener(
      'pointerdown',
      (e) => {
        this.pointerDownPos.set(e.clientX, e.clientY);
        this._updateNDC(e.clientX, e.clientY);
        this.targetPointerActive = 1.0;
        this.sceneManager.setParallax(this.ndc.x * 0.75, this.ndc.y * 0.75);
      },
      { passive: true }
    );

    window.addEventListener(
      'pointermove',
      (e) => {
        this._updateNDC(e.clientX, e.clientY);
        this.targetPointerActive = 1.0;
        this.sceneManager.setParallax(this.ndc.x, this.ndc.y);

        // 第一幕检测鼠标是否悬停在 3D 礼物盒上
        if (this.storyDirector.state === 'waiting_gift' && e.pointerType === 'mouse') {
          this.raycaster.setFromCamera(this.ndc, this.sceneManager.camera);
          const hit = this.raycaster.intersectObject(this.giftBox.hitMesh, false);
          const isHover = hit.length > 0;
          this.giftBox.setHovered(isHover);
          this.canvas.style.cursor = isHover ? 'pointer' : 'default';
        } else {
          this.canvas.style.cursor = 'default';
        }
      },
      { passive: true }
    );

    this.canvas.addEventListener(
      'pointerup',
      (e) => {
        const moveDist = Math.hypot(
          e.clientX - this.pointerDownPos.x,
          e.clientY - this.pointerDownPos.y
        );

        this._updateNDC(e.clientX, e.clientY);
        this.raycaster.setFromCamera(this.ndc, this.sceneManager.camera);

        if (this.storyDirector.state === 'waiting_gift') {
          if (moveDist < 24) {
            const hit = this.raycaster.intersectObject(this.giftBox.hitMesh, false);
            // 命中 3D 礼盒或点击画面中央区域均可顺畅开启
            if (hit.length > 0 || Math.hypot(this.ndc.x, this.ndc.y + 0.08) < 0.42) {
              this.canvas.style.cursor = 'default';
              this.storyDirector.openGiftAndPlay();
            }
          }
        } else if (moveDist < 18) {
          // 轻点屏幕任意位置释放一小片粉色星光
          const camDir = new THREE.Vector3();
          this.sceneManager.camera.getWorldDirection(camDir);
          this.sparklePlane.setFromNormalAndCoplanarPoint(
            camDir.negate(),
            new THREE.Vector3(0, 0, 0.85)
          );

          if (this.raycaster.ray.intersectPlane(this.sparklePlane, this.intersectPoint)) {
            this.clickSparkles.emitAt(this.intersectPoint, 30);
          }
        }

        if (e.pointerType !== 'mouse') {
          this.targetPointerActive = 0.0;
          this.sceneManager.setParallax(0, 0);
        }
      },
      { passive: true }
    );

    window.addEventListener(
      'pointerleave',
      () => {
        this.targetPointerActive = 0.0;
        this.sceneManager.setParallax(0, 0);
        this.giftBox.setHovered(false);
      },
      { passive: true }
    );
  }

  update(dt) {
    this.pointerActive += (this.targetPointerActive - this.pointerActive) * Math.min(1, dt * 6.0);

    if (this.storyDirector.state !== 'waiting_gift' && this.pointerActive > 0.002) {
      this.raycaster.setFromCamera(this.ndc, this.sceneManager.camera);
      this.particleTree.setPointerRay(
        this.raycaster.ray.origin,
        this.raycaster.ray.direction,
        this.pointerActive
      );
    } else {
      this.particleTree.uniforms.uPointerActive.value = 0;
    }
  }
}
