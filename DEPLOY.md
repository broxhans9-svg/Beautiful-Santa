# 线上 HTTPS 部署与手机分享指南（Vercel / GitHub Pages）

本项目已采用**全静态本地化模块架构**（Three.js、Bloom 辉光模块与 GSAP 均已内置于 `./vendor/` 目录，所有路径均为相对路径 `./`）：
- **无需构建打包步骤（Zero-Build）**：推上去即可直接访问，后期即使在 GitHub 网页端直接编辑 `config.js` 修改文字，保存后也无需重新打包即可生效。
- **对方零门槛打开**：接收链接的女生**不需要安装任何软件、不需要登录、不需要下载文件**，在微信、QQ、iMessage、Safari 或 Chrome 中点击链接即可直接进入体验。

---

## 部署前准备：先把项目设为 VS Code 工作区并改好昵称

1. 打开 `config.js`，确认 `recipient`（称呼）、`message`（祝福正文）与 `sender`（落款）已修改为你想对她说的话。
2. **重要**：由于 `node_modules/` 仅用于本地命令行辅助，项目中已预置 `.gitignore` 自动忽略 `node_modules/`，上传或推送代码时无需上传 `node_modules/`（真正的运行依赖已在轻量的 `vendor/` 文件夹中）。

---

## 方案一：GitHub Pages 部署（永久免费、稳定可靠）

### 第 1 步：创建 GitHub 仓库并上传代码
1. 登录 [GitHub](https://github.com/)，点击右上角 **`+` -> `New repository`**。
2. 仓库名建议填写浪漫简洁的英文名（它会出现在最终链接中），例如：`a-christmas-wish` 或 `for-you-xmas`。
3. 仓库可见性选择 **`Public`**（免费账号开启 GitHub Pages 需为 Public），点击 **`Create repository`**。
4. 在项目目录 `a-christmas-wish` 打开 VS Code 终端，依次执行以下命令推送代码（将 `<你的GitHub用户名>` 替换为实际用户名）：
   ```powershell
   git init
   git add .
   git commit -m "feat: A Christmas Wish interactive particle tree"
   git branch -M main
   git remote add origin https://github.com/<你的GitHub用户名>/a-christmas-wish.git
   git push -u origin main
   ```
   *(如果你没有配置 Git 命令行，也可以直接在新建的 GitHub 仓库网页上点击 **uploading an existing file**，把除 `node_modules` 以外的所有文件和文件夹拖进去提交即可。)*

### 第 2 步：开启 GitHub Pages HTTPS 访问
1. 进入该 GitHub 仓库页面，点击顶部导航栏的 **`Settings`**。
2. 在左侧菜单点击 **`Pages`**。
3. 在 **Build and deployment -> Source** 下选择 **`Deploy from a branch`**。
4. 在 **Branch** 下拉框选择 **`main`**，右侧目录保持 **`/ (root)`**，点击 **`Save`**。
5. 等待约 **40 ~ 90 秒**后刷新当前 Settings 页面，顶部会出现你的专属 HTTPS 链接：
   ```text
   https://<你的GitHub用户名>.github.io/a-christmas-wish/
   ```
6. 确保下方 **`Enforce HTTPS`** 处于勾选状态。

> **路径与刷新保障**：项目根目录已预置 `.nojekyll` 且全部静态资源均采用 `./` 相对路径，因此在 `/a-christmas-wish/` 子路径下直接打开或多次刷新页面均不会出现资源 404。

---

## 方案二：Vercel 部署（速度更快、全球边缘加速）

如果你希望更快的全球 CDN 加载速度或更简洁的顶级二级域名（如 `https://christmas-wish-xxx.vercel.app`）：

1. 先按方案一第 1 步将代码上传到你的 GitHub 仓库（此时仓库甚至可以设为 **Private** 私密仓库，保护你们的专属祝福不被公开检索！）。
2. 访问 [Vercel 官网](https://vercel.com/) 并使用 GitHub 账号一键登录。
3. 点击 **`Add New...` -> `Project`**，找到刚才的 `a-christmas-wish` 仓库，点击 **`Import`**。
4. 配置项保持默认即可（无需任何修改）：
   - **Framework Preset**: `Other`
   - **Build Command**: 留空
   - **Output Directory**: 留空（自动使用根目录 `.`，配合内置 `vercel.json`）
5. 点击 **`Deploy`**，约 **15 秒**即可生成正式的 `https://...vercel.app` 链接！

> **国内微信访问小贴士**：
> - `*.github.io` 在绝大多数地区手机流量（4G/5G）下均可直接流畅打开；`*.vercel.app` 默认域名在部分运营商网络下偶尔受 DNS 影响，若你拥有任意个人域名（哪怕是最便宜的 `.xyz` / `.love` / `.top`），在 Vercel 的 `Settings -> Domains` 绑定自定义域名后，国内微信秒开且链接更具专属仪式感（例如 `https://wish.yourdomain.com`）。

---

## 分享前手机端自查清单

在正式把链接发给她之前，建议先发到自己的微信「文件传输助手」点开自测一次：
1. **竖屏构图**：确认第一幕粉色发光礼盒居中悬浮，下方显示 *"A little surprise for you"*。
2. **四幕动画**：轻触礼盒后，确认星光扩散 -> 螺旋光线由下至上逐层凝树 -> 流光丝带与树顶水晶爱心点亮 -> 祝福文案在圣诞树下方逐行优雅浮现，无横向滚动条、不遮挡树体。
3. **音乐与交互**：默认安静不吓人；点击右上角 `Music` 按钮响起轻柔八音盒旋律；手指轻点屏幕任意夜空可绽放小片粉色星光；点击 `Replay` 可完整重温。
