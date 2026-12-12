# 自定义背景音乐说明（可选）

网页已内置柔和的**八音盒/水晶钢琴圣诞旋律**（基于 Web Audio 实时合成），无需任何音频文件即可完整播放。

如果你想替换成自己喜欢的圣诞背景音乐：

1. 将 `.mp3` 或 `.m4a` 音频文件放到当前 `assets/audio/` 目录（例如 `bgm.mp3`）。
2. 打开项目根目录的 `config.js`，将 `customAudioUrl` 修改为：
   ```js
   customAudioUrl: './assets/audio/bgm.mp3'
   ```
3. 保存后刷新页面，点击右上角的 `Music` 按钮即可播放。
