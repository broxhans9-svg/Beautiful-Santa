/**
 * 设备检测、WebGL 能力校验与性能自适应分级
 */
export function checkWebGLSupport() {
  try {
    const canvas = document.createElement('canvas');
    const gl =
      canvas.getContext('webgl2', { failIfMajorPerformanceCaveat: false }) ||
      canvas.getContext('webgl', { failIfMajorPerformanceCaveat: false }) ||
      canvas.getContext('experimental-webgl');
    return Boolean(gl);
  } catch {
    return false;
  }
}

export function getDeviceProfile() {
  const ua = navigator.userAgent || '';
  const isTouch =
    'ontouchstart' in window ||
    navigator.maxTouchPoints > 0;
  const isMobileUA = /Android|iPhone|iPad|iPod|Mobile|MicroMessenger/i.test(ua);
  const shortSide = Math.min(window.innerWidth, window.innerHeight);
  const isSmallScreen = shortSide <= 768;
  const isMobile = isMobileUA || (isTouch && isSmallScreen);

  const cores = navigator.hardwareConcurrency || 4;
  const memory = navigator.deviceMemory || 4;
  const isLowEnd = (isMobile && (cores <= 4 || memory <= 3)) || shortSide < 360;

  if (isLowEnd) {
    return {
      tier: 'mobile-lite',
      isMobile: true,
      isTouch,
      dpr: Math.min(window.devicePixelRatio || 1, 1.4),
      treeParticles: 16000,
      starParticles: 900,
      ribbonParticles: 850,
      groundParticles: 500,
      giftBurstParticles: 850,
      bloomEnabled: true,
      bloomResolutionScale: 0.5
    };
  }

  if (isMobile) {
    return {
      tier: 'mobile',
      isMobile: true,
      isTouch,
      dpr: Math.min(window.devicePixelRatio || 1, 1.75),
      treeParticles: 24000,
      starParticles: 1300,
      ribbonParticles: 1200,
      groundParticles: 700,
      giftBurstParticles: 1150,
      bloomEnabled: true,
      bloomResolutionScale: 0.6
    };
  }

  if (cores <= 4 || memory <= 4) {
    return {
      tier: 'medium',
      isMobile: false,
      isTouch,
      dpr: Math.min(window.devicePixelRatio || 1, 1.75),
      treeParticles: 34000,
      starParticles: 1800,
      ribbonParticles: 1500,
      groundParticles: 900,
      giftBurstParticles: 1400,
      bloomEnabled: true,
      bloomResolutionScale: 0.75
    };
  }

  return {
    tier: 'high',
    isMobile: false,
    isTouch,
    dpr: Math.min(window.devicePixelRatio || 1, 2.0),
    treeParticles: 48000,
    starParticles: 2400,
    ribbonParticles: 1900,
    groundParticles: 1200,
    giftBurstParticles: 1700,
    bloomEnabled: true,
    bloomResolutionScale: 0.85
  };
}

export function isPortraitLayout() {
  const w = window.innerWidth;
  const h = window.innerHeight;
  return w <= 768 && h >= w * 0.95;
}
