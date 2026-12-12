# 交接给 Gemini：AFTER // NEON 体验优化（2026-12-11）

> 这份文件是给接手后续修改的 AI / 人看的。**动手之前先读完**，
> 里面有几处是「看起来像多余，其实是修 bug」的改动，回退会重新引入问题。

---

## 一、当前状态

- 项目：`C:\Users\Administrator\.gemini\antigravity\scratch\cyberpunk-blog`（Astro 7.0.2）
- 仓库**没有 git**，唯一回滚点：
  `C:\Users\Administrator\Documents\deepseek-harness\default-workspace\backups\cyberpunk-blog-src-20261211.zip`
- 已改 **17 个文件**（16 改 + 1 新增），明细见 `docs/ux-overhaul-20261211.md`
- 校验状态：`npx astro check` → **0 errors**；`npx astro build` → 通过
- 跑法：`npx astro dev`（已在 4321 端口运行）；生产预览 `npx astro build && npx astro preview`

---

## 二、不要回退的四处（改了是有原因的）

### 1. AI 摘要去掉了打字机

`src/layouts/MainGridLayout.astro` 里 `<p aria-live="polite">` 现在直接渲染 `{resolvedPostAiSummary}`。

**原因**：`TypewriterText` 的 span 初始为空，文字逐行撑开会把下方正文顶走，实测文章页 **CLS 0.1336**；改直接渲染后降到 **0.0046**。

**如果一定要动画**：用淡入（opacity），不要用逐字撑开。

### 2. 相册页宽屏依赖 `#main-grid` / `#right-sidebar` 这两个 id

`src/styles/gallery.css` 末尾：

```css
@media (min-width: 1280px) {
  body:has(.gallery-page) #main-grid { grid-template-columns: 17.5rem minmax(0,1fr) !important; }
  body:has(.gallery-page) #right-sidebar { display: none !important; }
  body:has(.gallery-page) #content-wrapper { padding-right: 10.5rem; }
  body:has(.gallery-page) .gp-pet { --gp-size: 132px; right: 12px; bottom: 12px; }
}
```

**前提**：`src/layouts/MainGridLayout.astro` 第 ~780 行的主网格必须有 `id="main-grid"`，右侧栏必须有 `id="right-sidebar"`（两个 id 是布局里原本就有的）。改布局结构时别把这俩删了。
另外 `padding-right: 10.5rem` 是给右下角桌宠留的安全带（约 168px），删了桌宠会压住卡片。

### 3. 沉浸阅读模式依赖 LivingBackground 暴露的 `setPaused`

`src/components/features/LivingBackground.astro` 里 `window.__afterneonLivingBg` 增加了：

```js
setPaused: function (paused) { setRotationPaused(!!paused); }
```

`src/components/controls/ImmersiveToggle.astro` 调它来暂停背景轮播。删掉会导致沉浸模式「只压暗、不停轮播」。

### 4. 沙盒是单文件应用，改的是 `public/aether-app/index.html`

不是 Astro 组件，是手写的内联 CSS+JS 单文件（97 KB，3084 行）。
`#dock-toggle`（折叠按钮）、`.hint-touch`（触控提示）、`#preset-bar` 横向滚动都在这个文件里。
**改完直接生效，不走 astro build 的组件编译**，但 `public/` 会被原样拷进 `dist/`。

---

## 三、验证方法（别只靠肉眼看截图）

用 CDP 精确测量，脚本在 DSH 工作区：

```bash
# 1. 起一个可调试的 Edge
"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe" \
  --headless=new --disable-gpu --remote-debugging-port=9333 \
  --user-data-dir=%TEMP%\edge-cdp about:blank

# 2. 起静态服务（对着 dist 测，最接近线上）
python -m http.server 8099 --directory C:\...\cyberpunk-blog\dist

# 3. 七断点测横向溢出 + 卡片尺寸
node tools\measure.mjs "http://127.0.0.1:8099/gallery/"

# 4. 测 LCP / CLS
node tools\perf.mjs "http://127.0.0.1:8099/posts/does-not-matter/" 1280

# 5. 测沉浸模式开关
node tools\check_immersive.mjs "http://127.0.0.1:8099/posts/midnight-discoveries/"
```

判定标准：`document.documentElement.scrollWidth === 视口宽`（相等才算没横向溢出）。
注意 `#living-bg-parallax` 等背景视差层会「越界」约 36px，那是设计上的 overscan，被父容器裁剪，**不算 bug**。

---

## 四、还没做的（按优先级）

1. **相册详情页 `/gallery/[album]/` 没做宽屏适配** —— 仍是 `grid grid-cols-2`，1280 下照片偏小
2. **文章页 LCP 1.5–2.0s** —— 横幅首图可加 `<link rel="preload" as="image">`，或降低首图质量档
3. **Cloudflare 没吃到边缘缓存** —— 实测响应头 `Cache-Control: public, max-age=0, must-revalidate` + `CF-Cache-Status: DYNAMIC`，静态站每次都回源
4. **中英混排只统一了功能性文案**（星期、AI 标识）；`SIGNAL LINKED`、`INTERACTIVE LAB` 这类是设计点缀，保留未动
5. **建议 `git init`** —— 现在所有改动只靠一个 zip 备份

---

## 五、给 Gemini 的一句话提示

在 Antigravity 里可以直接这么说：

> 先读 `docs/handoff-to-gemini.md` 和 `docs/ux-overhaul-20261211.md`，
> 里面列了 17 个已改文件和**不能回退的四处**。
> 这次只做第四节列出的遗留项，不要改动其他文件，改完跑 `npx astro check` 和 `node tools\measure.mjs` 验证。
