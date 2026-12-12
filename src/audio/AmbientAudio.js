/**
 * 圣诞氛围背景音乐模块
 * - 严格遵守不自动外放原则，仅在用户点击音乐开关时渐入播放
 * - 优先支持自定义外部音频（config.audio.customAudioUrl）；
 *   若未配置或加载失败，无缝启用内置的温暖八音盒 / 毡槌水晶钢琴合成曲（《平安夜》舒缓编曲），绝无突兀电子音
 */
export class AmbientAudio {
  constructor(audioConfig = {}) {
    this.enabled = audioConfig.enabled !== false;
    this.customUrl = (audioConfig.customAudioUrl || '').trim();
    this.targetVolume = audioConfig.volume ?? 0.36;

    this.isPlaying = false;
    this.wasPlayingBeforeHide = false;
    this.mode = this.customUrl ? 'html-audio' : 'music-box';

    this.htmlAudio = null;
    this.ctx = null;
    this.masterGain = null;
    this.warmFilter = null;
    this.schedulerTimer = null;
    this.stepIndex = 0;
    this.nextNoteTime = 0;

    // F 大调温暖八音盒《Silent Night / 平安夜》3/4 拍舒缓琶音与主旋律（单位：八分音符步进，6 步 = 1 小节）
    this.score = this._buildSilentNightScore();
  }

  _midiToFreq(midi) {
    return 440 * Math.pow(2, (midi - 69) / 12);
  }

  _buildSilentNightScore() {
    // MIDI 音高：C4=60, D4=62, E4=64, F4=65, G4=67, A4=69, Bb4=70, C5=72, D5=74, Eb5=75, F5=77
    // 每个元素为 [stepOffsetInMeasure, [melodyMidi, durationBeats], bassChordMidis]
    const measures = [
      // 1-2: 平安夜，圣善夜 (F maj)
      { bass: [53, 57, 60], notes: [[0, 65, 1.5], [3, 67, 0.5], [4, 65, 1.0]] },
      { bass: [53, 57, 60], notes: [[0, 62, 3.0]] },
      { bass: [53, 57, 60], notes: [[0, 65, 1.5], [3, 67, 0.5], [4, 65, 1.0]] },
      { bass: [53, 57, 60], notes: [[0, 62, 3.0]] },
      // 5-6: 万暗中，光华射 (C7 -> F)
      { bass: [48, 55, 58], notes: [[0, 72, 2.0], [4, 72, 1.0]] },
      { bass: [52, 55, 60], notes: [[0, 69, 3.0]] },
      { bass: [53, 57, 60], notes: [[0, 70, 2.0], [4, 70, 1.0]] },
      { bass: [53, 57, 60], notes: [[0, 65, 3.0]] },
      // 9-12: 照着圣母也照着圣婴 (Bb -> F)
      { bass: [46, 53, 58], notes: [[0, 67, 2.0], [4, 67, 1.0]] },
      { bass: [46, 53, 58], notes: [[0, 70, 1.5], [3, 69, 0.5], [4, 67, 1.0]] },
      { bass: [53, 57, 60], notes: [[0, 65, 1.5], [3, 67, 0.5], [4, 65, 1.0]] },
      { bass: [53, 57, 60], notes: [[0, 62, 3.0]] },
      // 13-16: Repeat gentle phrase
      { bass: [46, 53, 58], notes: [[0, 67, 2.0], [4, 67, 1.0]] },
      { bass: [46, 53, 58], notes: [[0, 70, 1.5], [3, 69, 0.5], [4, 67, 1.0]] },
      { bass: [53, 57, 60], notes: [[0, 65, 1.5], [3, 67, 0.5], [4, 65, 1.0]] },
      { bass: [53, 57, 60], notes: [[0, 62, 3.0]] },
      // 17-20: 多少慈祥也多少天真 (C7 -> F)
      { bass: [48, 55, 58], notes: [[0, 72, 2.0], [4, 72, 1.0]] },
      { bass: [52, 58, 60], notes: [[0, 75, 1.5], [3, 72, 0.5], [4, 69, 1.0]] },
      { bass: [53, 57, 60], notes: [[0, 70, 3.0]] },
      { bass: [53, 57, 60], notes: [[0, 74, 3.0]] },
      // 21-24: 静享天赐安眠 (F -> C7 -> F)
      { bass: [53, 57, 60], notes: [[0, 70, 1.0], [2, 65, 1.0], [4, 62, 1.0]] },
      { bass: [48, 55, 58], notes: [[0, 65, 1.5], [3, 64, 0.5], [4, 60, 1.0]] },
      { bass: [53, 57, 60], notes: [[0, 58, 0.0], [0, 65, 3.0]] },
      { bass: [53, 57, 60], notes: [] }
    ];

    const eventsByEighth = [];
    for (let m = 0; m < measures.length; m++) {
      const measure = measures[m];
      for (let s = 0; s < 6; s++) {
        const stepEvents = [];
        // 轻柔分解和弦伴奏（第 0、2、4 八分音符轻拨）
        if (s === 0 && measure.bass[0]) {
          stepEvents.push({ midi: measure.bass[0], dur: 2.6, vel: 0.22 });
        } else if (s === 2 && measure.bass[1]) {
          stepEvents.push({ midi: measure.bass[1], dur: 2.0, vel: 0.16 });
        } else if (s === 4 && measure.bass[2]) {
          stepEvents.push({ midi: measure.bass[2], dur: 1.6, vel: 0.15 });
        }

        for (const [offset, midi, beats] of measure.notes) {
          if (offset === s && beats > 0) {
            stepEvents.push({ midi, dur: beats * 0.95, vel: 0.44, isMelody: true });
          }
        }
        eventsByEighth.push(stepEvents);
      }
    }
    return eventsByEighth;
  }

  _initMusicBoxContext() {
    if (this.ctx) return;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;

    this.ctx = new AudioCtx();

    this.masterGain = this.ctx.createGain();
    this.masterGain.gain.value = 0.0001;
    this.masterGain.connect(this.ctx.destination);

    // 温暖低通滤波，滤除任何高频毛刺，保留木质八音盒与毛毡琴槌温润感
    this.warmFilter = this.ctx.createBiquadFilter();
    this.warmFilter.type = 'lowpass';
    this.warmFilter.frequency.value = 2150;
    this.warmFilter.Q.value = 0.5;

    // 生成柔和空间混响脉冲响应（营造冬夜水晶球质感）
    const convolver = this.ctx.createConvolver();
    const rate = this.ctx.sampleRate;
    const length = Math.floor(rate * 2.3);
    const impulse = this.ctx.createBuffer(2, length, rate);
    for (let ch = 0; ch < 2; ch++) {
      const data = impulse.getChannelData(ch);
      let lp = 0;
      for (let i = 0; i < length; i++) {
        const decay = Math.pow(1 - i / length, 2.8);
        const white = (Math.random() * 2 - 1) * decay;
        lp = lp * 0.82 + white * 0.18;
        data[i] = lp * 0.65;
      }
    }
    convolver.buffer = impulse;

    const dryGain = this.ctx.createGain();
    dryGain.gain.value = 0.62;
    const wetGain = this.ctx.createGain();
    wetGain.gain.value = 0.45;

    this.warmFilter.connect(dryGain);
    this.warmFilter.connect(convolver);
    convolver.connect(wetGain);

    dryGain.connect(this.masterGain);
    wetGain.connect(this.masterGain);
  }

  _playCelestaNote(time, midi, durationSec, velocity, isMelody = false) {
    if (!this.ctx || !this.warmFilter) return;
    const freq = this._midiToFreq(midi);

    // 主基音（柔和正弦波 + 毛毡缓起包络，绝无突兀电子滴答声）
    const osc1 = this.ctx.createOscillator();
    osc1.type = 'sine';
    osc1.frequency.setValueAtTime(freq, time);

    // 高八度极轻微泛音（赋予水晶音乐盒清透余韵）
    const osc2 = this.ctx.createOscillator();
    osc2.type = 'sine';
    osc2.frequency.setValueAtTime(freq * 2, time);

    const env1 = this.ctx.createGain();
    const attack = isMelody ? 0.018 : 0.028;
    const release = Math.max(1.2, durationSec * 1.45);

    env1.gain.setValueAtTime(0.0001, time);
    env1.gain.linearRampToValueAtTime(velocity, time + attack);
    env1.gain.exponentialRampToValueAtTime(velocity * 0.32, time + attack + 0.35);
    env1.gain.exponentialRampToValueAtTime(0.0001, time + release);

    const env2 = this.ctx.createGain();
    env2.gain.setValueAtTime(0.0001, time);
    env2.gain.linearRampToValueAtTime(velocity * (isMelody ? 0.14 : 0.06), time + 0.012);
    env2.gain.exponentialRampToValueAtTime(0.0001, time + 0.55);

    osc1.connect(env1);
    osc2.connect(env2);
    env1.connect(this.warmFilter);
    env2.connect(this.warmFilter);

    osc1.start(time);
    osc2.start(time);
    osc1.stop(time + release + 0.05);
    osc2.stop(time + 0.6);
  }

  _startScheduler() {
    if (!this.ctx) return;
    const eighthSec = 0.44; // ~68 BPM 舒缓节奏
    this.nextNoteTime = this.ctx.currentTime + 0.08;

    const tick = () => {
      if (!this.isPlaying || !this.ctx) return;
      while (this.nextNoteTime < this.ctx.currentTime + 0.25) {
        const events = this.score[this.stepIndex % this.score.length];
        for (const ev of events) {
          this._playCelestaNote(
            this.nextNoteTime,
            ev.midi,
            ev.dur * eighthSec * 2,
            ev.vel,
            ev.isMelody
          );
        }
        this.nextNoteTime += eighthSec;
        this.stepIndex = (this.stepIndex + 1) % this.score.length;
      }
      this.schedulerTimer = window.setTimeout(tick, 90);
    };

    tick();
  }

  async toggle() {
    if (!this.enabled) return false;
    if (this.isPlaying) {
      this.pause();
      return false;
    }
    await this.play();
    return this.isPlaying;
  }

  async play() {
    if (!this.enabled || this.isPlaying) return;

    if (this.mode === 'html-audio') {
      try {
        if (!this.htmlAudio) {
          this.htmlAudio = new Audio(this.customUrl);
          this.htmlAudio.loop = true;
          this.htmlAudio.volume = this.targetVolume;
        }
        await this.htmlAudio.play();
        this.isPlaying = true;
        return;
      } catch {
        // 自定义音频不存在或加载失败时，自动无缝回退到内置温暖八音盒旋律
        this.mode = 'music-box';
      }
    }

    this._initMusicBoxContext();
    if (!this.ctx) return;

    if (this.ctx.state === 'suspended') {
      await this.ctx.resume();
    }

    this.isPlaying = true;
    const now = this.ctx.currentTime;
    this.masterGain.gain.cancelScheduledValues(now);
    this.masterGain.gain.setValueAtTime(Math.max(0.0001, this.masterGain.gain.value), now);
    this.masterGain.gain.linearRampToValueAtTime(this.targetVolume, now + 0.85);

    if (!this.schedulerTimer) {
      this._startScheduler();
    }
  }

  pause() {
    if (!this.isPlaying) return;
    this.isPlaying = false;

    if (this.schedulerTimer) {
      clearTimeout(this.schedulerTimer);
      this.schedulerTimer = null;
    }

    if (this.mode === 'html-audio' && this.htmlAudio) {
      this.htmlAudio.pause();
      return;
    }

    if (this.ctx && this.masterGain) {
      const now = this.ctx.currentTime;
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setValueAtTime(Math.max(0.0001, this.masterGain.gain.value), now);
      this.masterGain.gain.linearRampToValueAtTime(0.0001, now + 0.45);
    }
  }

  handleVisibilityChange(hidden) {
    if (hidden) {
      if (this.isPlaying) {
        this.wasPlayingBeforeHide = true;
        this.pause();
      }
    } else if (this.wasPlayingBeforeHide) {
      this.wasPlayingBeforeHide = false;
      this.play();
    }
  }
}
