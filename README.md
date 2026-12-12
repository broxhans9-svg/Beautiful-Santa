# A Christmas Wish —— 交互式圣诞粒子树

一份具有电影级视觉质感的交互式三维粒子圣诞节惊喜网页。由数万颗浅樱粉、香槟粉、玫瑰金与珍珠银白粒子构建九层自然垂坠松枝圣诞树，完整演绎**「开启发光礼盒 -> 星光螺旋凝树 -> 流光丝带与水晶爱心点亮 -> 衬线祝福语逐行浮现」**的四幕式冬日仪式。

## 一、项目目录结构

```text
a-christmas-wish/
├── index.html                      # 页面入口、字体与无障碍降级卡片
├── config.js                       # ★ 个性化祝福语、称呼、配色与音乐配置文件
├── css/
│   └── style.css                   # 电影感极简排版与移动端竖屏/横屏专属响应式布局
├── src/
│   ├── main.js                     # 主控制器（生命周期、后台降频节流、低帧率自动平滑降级）
│   ├── utils/
│   │   └── device.js               # 设备能力检测与桌面/移动端粒子数量自适应分级
│   ├── scene/
│   │   └── SceneManager.js         # Three.js 场景、42° 电影镜头构图与 UnrealBloom 柔和辉光管线
│   ├── entities/
│   │   ├── Starfield.js            # 深空微光星尘背景
│   │   ├── GiftBox3D.js            # 第一幕：三维丝绒发光礼盒、蝴蝶结与开启星光迸发粒子
│   │   ├── ParticleTree.js         # 核心：数万颗多层空间粒子圣诞树 + 螺旋引导光束 (GLSL)
│   │   ├── SpiralRibbon.js         # 第三幕：玫瑰粉-银白渐变螺旋丝带 + GPU 伴随流光拖尾星尘
│   │   ├── CrystalHeart.js         # 第三幕：树顶三层物理排序半透明玫瑰水晶爱心 + 双环绕星尘
│   │   ├── GroundGlow.js           # 树底悬浮柔光光斑与涟漪星雾
│   │   └── ClickSparkles.js        # 点击/轻触屏幕绽放粉色星光（环形对象池复用，零运行时分配）
│   ├── animation/
│   │   └── StoryDirector.js        # GSAP 四幕式动画叙事导演与重播状态机
│   ├── interaction/
│   │   └── InputController.js      # 鼠标/触摸柔和视差、粒子三维射线微扰动与点击交互
│   └── audio/
│       └── AmbientAudio.js         # 温暖八音盒/水晶钢琴《平安夜》合成曲 + 支持自定义 MP3
├── vendor/                         # 本地化 Three.js、后期辉光插件与 GSAP（零外部 CDN 失效风险）
├── assets/audio/README.md          # 自定义背景音乐替换说明
├── tests/verify.mjs                # 自动化几何体、着色器与四幕时间线完整性自检脚本
├── vercel.json                     # Vercel 静态部署与长效缓存配置
├── .nojekyll                       # GitHub Pages 静态资源透传标记
└── DEPLOY.md                       # 详细 HTTPS 线上部署与微信分享指南
```

## 二、30 秒定制专属祝福语

打开根目录的 [`config.js`](./config.js)，按需修改 `greeting` 字段即可：

```js
greeting: {
  promptText: 'A little surprise for you',
  promptHint: '点击开启这份冬日惊喜',

  recipient: 'TO. 她的昵称',          // 留空 '' 则自动隐藏该行
  englishTitle: 'Merry Christmas',
  chineseTitle: '圣诞快乐',
  message: [
    '愿这个冬天，',
    '有温暖、有惊喜，',
    '也有值得期待的小美好。'
  ],
  sender: 'From 你的昵称'             // 留空 '' 则自动隐藏该行
}
```

> **关于背景音乐**：网页默认静音、不自动外放；点击右上角 `Music` 按钮会渐入播放内置的温暖八音盒《平安夜》旋律。如需换成你准备的 MP3，把音频放入 `assets/audio/bgm.mp3` 并在 `config.js` 中设置 `customAudioUrl: './assets/audio/bgm.mp3'` 即可。

## 三、在 VS Code 中本地运行

1. 在 VS Code 中将本项目目录 `a-christmas-wish` 设为当前工作区（`File -> Open Folder...`）。
2. **方式一（推荐 · Live Server 插件）**：安装 VS Code 插件 **Live Server**（项目已内置 `.vscode/extensions.json` 推荐），右键 `index.html` 选择 **Open with Live Server**（或点击右下角状态栏 **Go Live**）。
3. **方式二（终端命令）**：在 VS Code 终端运行：
   ```bash
   npm start
   ```
   然后在浏览器访问终端提示的本地地址（默认 `http://localhost:3000`）。

## 四、线上 HTTPS 部署

请查阅 [`DEPLOY.md`](./DEPLOY.md)，按照步骤即可在 3 分钟内发布到 **Vercel** 或 **GitHub Pages**，获取可直接发给她的 HTTPS 专属链接。
