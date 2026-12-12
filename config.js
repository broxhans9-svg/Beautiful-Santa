/**
 * A Christmas Wish —— 个性化祝福与视觉配置文件
 * 修改此文件中的文字即可定制专属圣诞祝福，保存后刷新页面立即生效。
 */
export const WISH_CONFIG = {
  greeting: {
    // 第一幕：礼物盒下方的轻声引导语
    promptText: 'A little surprise for you',
    promptHint: '点击开启这份冬日惊喜',

    // 第四幕：祝福语内容（留空 '' 的字段会自动隐藏，保持排版优雅）
    recipient: 'TO. 特别的你',          // 称呼，例如：'TO. 小林'
    englishTitle: 'Merry Christmas',   // 英文主标题
    chineseTitle: '圣诞快乐',           // 中文副标题

    // 正文支持数组（逐行淡入）或单段字符串
    message: [
      '愿这个冬天，',
      '有温暖、有惊喜，',
      '也有值得期待的小美好。'
    ],

    sender: 'From 祝你开心的人'         // 落款，例如：'From 阿泽'
  },

  // 核心视觉调色盘（柔和玫瑰金、香槟粉与珍珠银白，避免刺眼霓虹色）
  palette: {
    background: '#040206',
    softPink: '#f6c6d8',       // 浅樱粉
    champagnePink: '#f3d6c6',  // 香槟粉
    roseGold: '#e59eae',       // 玫瑰金
    silverWhite: '#fff8fc',    // 珍珠银白
    deepRose: '#98506d'        // 树体内部景深暗玫瑰色
  },

  // 音乐配置（默认静音，不自动外放；点击右上角音乐按钮开启）
  audio: {
    enabled: true,
    // 如需使用自定义 MP3，将音频放入 assets/audio/ 并填写相对路径，如 './assets/audio/bgm.mp3'
    // 留空或加载失败时，将自动使用内置的温暖八音盒圣诞旋律，确保网页始终完整运行
    customAudioUrl: '',
    volume: 0.36
  }
};
