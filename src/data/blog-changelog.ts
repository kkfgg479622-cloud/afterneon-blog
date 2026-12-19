/** 颜色表达更新性质与影响程度，按每条记录的主要变化人工标注。 */
export type BlogChangelogTone =
	| "major"
	| "feature"
	| "minor"
	| "fix"
	| "content";

export type BlogChangelogEntry = {
	date: string;
	version: string;
	displayDate: string;
	kind: string;
	title: string;
	summary: string;
	details: string[];
	tags: string[];
	tone: BlogChangelogTone;
};

/**
 * AFTER // NEON 站点演进里程碑记录。
 * 用于 /blog-changelog/ 的时间线视图与标签关联星图视图。
 */
export const blogChangelogEntries: BlogChangelogEntry[] = [
	{
		date: "2026-12-19",
		version: "v2.3.0",
		displayDate: "2026.12.19",
		kind: "彩蛋与画集",
		title: "午夜霓虹游乐厅 (/arcade/) 开张与《冬日初雪限定》四姐妹全员集齐",
		summary:
			"上线独立双游戏解压板块 /arcade/（《氦基米接星星》+《2077 黑客协议破解》），补全 DeepSeek / Gemini / GPT / Claude 四位 AI 娘冬日初雪限定专辑，并发布冬夜随笔与塔罗人脸精准居中修复。",
		details: [
			"新增独立板块 /arcade/ 午夜霓虹游乐厅：纯前端 Canvas 60fps 街机《氦基米接星星》（含 Web Audio 合成器音效、连击倍率与本地最高分）及三档难度《2077 黑客协议破解》矩阵小游戏，完整接入 Swup 持久运行时与清理机制。",
			"相册馆《冬日初雪限定 · Winter Snow 2026》补齐 Gemini 甜品店橱窗与 GPT 飘雪天桥写真，正式达成四姐妹统一胶片风格全员合集。",
			"修复 /tarot/ 在 Swup 无刷新切页下的挂载问题，并为全部 12 张塔罗签面与亲签圆形头像校准人脸中心坐标。",
			"在导航「随笔」菜单、Ctrl+K 隐藏赛博终端（arcade 指令）与吉米奈桌宠悬浮栏新增游乐厅快捷入口，并发布随笔《冬夜手记》。",
		],
		tags: ["霓虹游乐厅", "冬日初雪", "AI 娘", "吉米奈", "小站日志"],
		tone: "feature",
	},
	{
		date: "2026-12-18",
		version: "v2.2.0",
		displayDate: "2026.12.18",
		kind: "彩蛋与互动",
		title: "AI 娘每日一签塔罗、Ctrl+K 隐藏赛博终端、吉米奈智能进化与冬日初雪专辑",
		summary:
			"上线独立互动板块 /tarot/ 午夜星缄塔罗（支持 Canvas 导出 PNG 签卡）、全局 Ctrl+K 赛博命令行终端、吉米奈分时段与跨页智能吐槽，以及全新《冬日初雪限定》写真专辑。",
		details: [
			"新增 /tarot/《AI 娘每日一签 · 午夜星缄塔罗》：12 枚双世界塔罗牌，按日生成命定签，展示 2077 赛博与 1377 古卷双重批语并支持一键绘制保存高清 PNG 签卡。",
			"全站挂载隐藏赛博终端（快捷键 Ctrl+K / Alt+T 或左下角入口）：支持 squad、ping deepseek/gemini/gpt/claude 对暗号、tarot、passport、vespera 光门穿越与 matrix 数据雨特效。",
			"吉米奈桌宠升级至 v2.2：新增 7 时段智能问候与周末彩蛋、Swup 跨页区域导览吐槽、双击极光星尘彩蛋，并在悬浮操作栏增加每日一签与终端快捷按钮。",
			"相册馆上线《冬日初雪限定 · Winter Snow 2026》专辑，首批收录 DeepSeek 沃森初雪与 Claude 暖灯旧书铺冬日限定写真。",
		],
		tags: ["AI 娘", "吉米奈", "CODEX VESPERA", "相册灯箱", "小站日志"],
		tone: "feature",
	},
	{
		date: "2026-12-18",
		version: "v2.1.0",
		displayDate: "2026.12.18",
		kind: "功能与内容",
		title: "双世界探索护照、AI 娘留言回信彩蛋与 1377 摄影专辑上线",
		summary:
			"新增跨板块 6 枚双世界探索印章护照、留言墙 AI 娘随机暖心回信、相册馆《CODEX VESPERA · 1377》专辑、站点演进时间轴与闲置模板路由 SEO 收口。",
		details: [
			"上线左下角轻量「双世界探索护照」，纯前端记录夜之城、工牌室、星缄古卷、灯箱相册与留言墙 6 枚跨界印章，集齐解锁限定见证者徽章。",
			"午夜电波留言墙新增 AI 娘频道回响彩蛋：发射电波后随机弹出 DeepSeek / Gemini / GPT / Claude 专属暖心回信卡片并联动吉米奈庆祝。",
			"相册馆 /gallery/ 新增《CODEX VESPERA · 1377 暗黑古典》专辑（收录 8 幅精装剧照、圣堂星穹与风物舆图）。",
			"发布长篇进化手记《从夜之城沙盒到〈CODEX VESPERA〉》，点亮 /blog-changelog/ 全版本时间线，并将闲置原模板页面移出 sitemap。",
		],
		tags: ["CODEX VESPERA", "留言墙", "相册灯箱", "吉米奈", "小站日志"],
		tone: "feature",
	},
	{
		date: "2026-12-17",
		version: "v2.0.1",
		displayDate: "2026.12.17",
		kind: "视觉修复",
		title: "修复 GSAP 3.15 独立 translate 冲突，精准复位开屏与古卷构图",
		summary:
			"解决 GSAP 3.15 写入 translate: none 导致开屏 AFTER 公路字偏右下角的问题，同步锁定四位 AI 娘剧照焦点与古卷天体星盘居中。",
		details: [
			"将 .an-cutText 与 .an-typeOutline 的居中偏移合并为 GSAP 原生 xPercent / yPercent / skewX，100% 还原霸屏正中构图。",
			"为四位 AI 娘剧照拆出独立外层 .an-slice-pos 承载位移与斜切，避免 GSAP scale 缩放时焦点漂移（桌面与手机双端修复）。",
			"古卷穿越中的 .an-celestial 星盘与 .an-legend 标题改用 GSAP 原生居中坐标，放大退场过程零偏移。",
		],
		tags: ["开屏动画", "CODEX VESPERA", "性能优化"],
		tone: "fix",
	},
	{
		date: "2026-12-17",
		version: "v2.0.0",
		displayDate: "2026.12.17",
		kind: "架构升级",
		title: "双世界零等待加载层（赛博雷达 / 暗金星盘）与 V2 全链路性能优化",
		summary:
			"回归流畅优化版 5.45s 四位 AI 娘赛博开屏，引入首屏零等待雷达加载层、统一全站古卷穿越入口、错开后台渲染并配置 Cloudflare 边缘缓存。",
		details: [
			"内联最小雷达样式至 <head>，在 <body> 开头 322 字节处同步挂载赛博扫描盘并提前并行解码 5 张开屏图，消除公网首屏 2.6 秒纯黑空屏。",
			"顶部导航、手机抽屉、首页金色按钮及全站同源 /before-neon/ 链接全部改为捕获阶段统一拦截，彻底解决 Swup 提前切页穿帮。",
			"将 LivingBackground 与桌宠唤醒延后至开屏结束，古卷 Swup 切页移至 3D 花窗退场后的 3.65s，并在动画期暂停樱花 Canvas 与页脚星球绘制。",
			"新增 public/_headers 为 /_astro/*、/fonts/*、/assets/* 与核心页面配置分层 Cache-Control，并移除 3D 花窗实时 drop-shadow 与全屏 mix-blend-mode。",
		],
		tags: ["开屏动画", "性能优化", "CODEX VESPERA", "Cloudflare"],
		tone: "major",
	},
	{
		date: "2026-12-15",
		version: "v1.8.0",
		displayDate: "2026.12.15",
		kind: "重大企划",
		title: "《CODEX VESPERA · 星缄古卷》1377 精装摄影集与哥特花窗穿越上线",
		summary:
			"推出独立板块 /before-neon/ 暗黑古典精装摄影集，零门槛自由翻阅四位 AI 娘的 1377 暮光肖像、暗房随笔与风物志舆图。",
		details: [
			"打造封面大厅、对开精装摄影页（人物手记 / 章节散文切换 + 高清原图直下）、6 幅无文字纯图灯箱与可缩放维斯佩拉舆图。",
			"将原 7.8 MB Base64 原型重构为 10 张轻量 WebP 静态资产，并实现直访 /before-neon/ 零背景视频请求与 Swup 切回懒启动恢复。",
			"在夜之城 /night-city/ 市中心 Claude 旧书铺抽屉内埋入古卷隐藏穿越彩蛋，连通 2077 与 1377 两个世界。",
			"修复 #main-grid 单栏全宽布局，确保 /before-neon/、/night-city/ 与 /ai-badges/ 宽屏完整展开。",
		],
		tags: ["CODEX VESPERA", "夜之城", "性能优化", "AI 娘"],
		tone: "major",
	},
	{
		date: "2026-12-14",
		version: "v1.6.0",
		displayDate: "2026.12.14",
		kind: "功能迭代",
		title: "四大独立板块拆分、Cloudflare D1 午夜电波留言墙与宽屏键盘灯箱",
		summary:
			"将夜之城地图与 AI 娘 3D 工牌室拆分为独立一等板块，上线 D1 持久存储的午夜电波留言墙与支持键盘切图的全屏相册灯箱。",
		details: [
			"独立发布 /night-city/ 战术沙盒地图与 /ai-badges/ 3D 全息工牌室，补齐 Swup 无刷新切页持久运行时。",
			"基于 Cloudflare Pages _worker.js + D1 数据库与 _routes.json 上线 /guestbook/ 午夜电波留言墙，支持行政区坐标、心情频道、点赞与站长删帖模式。",
			"升级 /gallery/[album]/ 为宽屏无右栏瀑布流，新增悬浮图注与全屏键盘灯箱（支持 ← / → / Esc 导航）。",
		],
		tags: ["夜之城", "留言墙", "相册灯箱", "Cloudflare"],
		tone: "major",
	},
	{
		date: "2026-12-12",
		version: "v1.4.0",
		displayDate: "2026.12.12",
		kind: "体验与内容",
		title: "37 态吉米奈桌宠、2077 AI 娘电影封面墙与沉浸阅读优化",
		summary:
			"多模型接力完成 8 项体验与首屏 CLS 优化，重绘接入 19 张高精吉米奈新贴纸，上线 2077 电影感封面与四位 AI 娘外景剧照。",
		details: [
			"新增 19 张高精重绘贴纸，吉米奈桌面陪伴扩展至 37 种状态并接入 7 组动态背景场景实时吐槽。",
			"治理桌面与移动端悬浮组件避让、新增沉浸阅读模式（快捷键 I），将文章页布局偏移 CLS 压低至 0.005。",
			"接入四位 AI 娘 2077 实机融合电影剧照与 6 张赛博文章封面，发布《更新日记 12/11：多模型接力的一夜》。",
		],
		tags: ["吉米奈", "AI 娘", "相册灯箱", "小站日志", "性能优化"],
		tone: "content",
	},
	{
		date: "2026-12-08",
		version: "v1.2.0",
		displayDate: "2026.12.08",
		kind: "功能迭代",
		title: "AETHER 星轨引力沙盒、7 组全屏活体霓虹背景与赛博歌单上线",
		summary:
			"上线交互式粒子星轨沙盒 /aether/、7 场景动态霓虹背景轮播器及内置 2077 歌词同步音乐播放器。",
		details: [
			"构建 /aether/ 星轨引力粒子沙盒，支持桌面鼠标与移动端触屏手势操控、预设轨道切换与自动收起桌宠避让。",
			"上线 LivingBackground 7 组全屏夜景视频/静态画幅跨页平滑轮播，带左下角场景切换胶囊与轻微鼠标视差。",
			"接入 4 首 2077 氛围曲目及 LRC 同步歌词，支持全局跨页续播。",
		],
		tags: ["星轨沙盒", "吉米奈", "夜之城"],
		tone: "feature",
	},
	{
		date: "2026-12-01",
		version: "v1.0.0",
		displayDate: "2026.12.01",
		kind: "站点启航",
		title: "AFTER // NEON 霓虹赛博个人博客正式启航",
		summary:
			"基于 Astro 5 + Swup 搭建深色霓虹赛博主题，部署至 Cloudflare Pages 并绑定 afterneon.top 域名与访问统计接口。",
		details: [
			"完成 Astro 5 静态架构、Swup 无刷新路由、Pagefind 全文搜索与赛博青粉霓虹视觉体系。",
			"部署至 Cloudflare Pages（afterneon.top）并接入 D1 实时访客与浏览量统计接口 /api/stats。",
			"发布首批夜行随笔、书评《仿生人会梦见电子羊吗？》与相册馆初版。",
		],
		tags: ["Cloudflare", "小站日志"],
		tone: "major",
	},
];
