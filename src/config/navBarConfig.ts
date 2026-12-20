import {
	type NavBarConfig,
	type NavBarLink,
	type NavBarSearchConfig,
	NavBarSearchMethod,
} from "../types/navBarConfig";

// ============================================================================
// 导航栏配置 - 根据顺序动态生成导航栏链接
// NavBar Configuration - Dynamically generate navigation bar links based on order
// ============================================================================
const getDynamicNavBarConfig = (): NavBarConfig => {
	// 基础导航栏链接
	const links: NavBarLink[] = [
		// 主页
		LinkPresets.Home,
	];

	// 随笔与文章及其子菜单
	links.push({
		name: "随笔",
		url: "#",
		icon: "material-symbols:article",
		activePaths: ["/posts/", "/archive/", "/categories/", "/tags/", "/blog-changelog/", "/tarot/", "/arcade/"],
		children: [
			// 归档
			LinkPresets.Archive,

			// 分类
			LinkPresets.Categories,

			// 标签
			LinkPresets.Tags,

			// AI 娘每日一签
			LinkPresets.Tarot,

			// 午夜霓虹游乐厅
			LinkPresets.Arcade,

			// 深海演化生态缸
			LinkPresets.Abyssal,

			// 站点演进日志
			LinkPresets.BlogChangelog,
		],
	});

	// 相册
	links.push(LinkPresets.Gallery);

	// 星轨互动沙盒
	links.push(LinkPresets.Aether);

	// 夜之城战术地图
	links.push(LinkPresets.NightCity);

	// AI 娘 3D 工牌陈列室
	links.push(LinkPresets.AiBadges);

	// 星缄古卷 · AI 娘古典摄影集
	links.push(LinkPresets.BeforeNeon);

	// 午夜电波留言墙
	links.push(LinkPresets.Guestbook);

	// 关于
	links.push(LinkPresets.About);

	return { links } as NavBarConfig;
};

// 导航搜索配置
export const navBarSearchConfig: NavBarSearchConfig = {
	method: NavBarSearchMethod.PageFind,
};

// ============================================================================
// 链接预设 - 可自由自定义导航栏链接的名称、图标和URL
// Link Presets - Allows free customization of the name, icon, and URL of navigation bar links
// ============================================================================
export const LinkPresets: Record<string, NavBarLink> = {
	Home: {
		name: "主页",
		url: "/",
		icon: "material-symbols:home",
	},
	Travellings: {
		name: "开往",
		url: "https://www.travellings.cn/go.html",
		external: true,
		iconImage: "https://www.travellings.cn/assets/travelling.png",
	},
	Archive: {
		name: "归档",
		url: "/archive/",
		icon: "material-symbols:archive",
	},
	Categories: {
		name: "分类",
		url: "/categories/",
		icon: "material-symbols:folder-open-rounded",
	},
	Tags: {
		name: "标签",
		url: "/tags/",
		icon: "material-symbols:tag-rounded",
	},
	Tools: {
		name: "工具",
		url: "/tools/",
		icon: "material-symbols:construction-rounded",
	},
	Changelog: {
		name: "项目更新日志",
		url: "/changelog/",
		icon: "material-symbols:history-edu-rounded",
	},
	Friends: {
		name: "友链",
		url: "/friends/",
		icon: "material-symbols:group",
		pageKey: "friends",
	},
	Moments: {
		name: "朋友圈",
		url: "/moments/",
		icon: "material-symbols:rss-feed-rounded",
	},
	Sponsor: {
		name: "打赏",
		url: "/sponsor/",
		icon: "material-symbols:favorite",
		pageKey: "sponsor",
	},
	Guestbook: {
		name: "留言",
		url: "/guestbook/",
		icon: "material-symbols:chat",
		pageKey: "guestbook",
	},
	About: {
		name: "关于我",
		url: "/about/",
		icon: "material-symbols:person",
	},
	Lottie: {
		name: "动态表情",
		url: "/lottie/",
		icon: "material-symbols:auto-awesome-rounded",
	},
	Analytics: {
		name: "站点统计",
		url: "/analytics/",
		icon: "material-symbols:monitoring-rounded",
	},
	BlogChangelog: {
		name: "博客日志",
		url: "/blog-changelog/",
		icon: "material-symbols:history-rounded",
	},
	Bangumi: {
		name: "番组计划",
		url: "/bangumi/",
		icon: "material-symbols:movie",
		pageKey: "bangumi",
	},
	Gallery: {
		name: "相册",
		url: "/gallery/",
		icon: "material-symbols:photo-library",
		pageKey: "gallery",
	},
	Aether: {
		name: "星轨沙盒",
		url: "/aether/",
		icon: "material-symbols:auto-awesome-rounded",
	},
	NightCity: {
		name: "夜之城",
		url: "/night-city/",
		icon: "material-symbols:map-rounded",
	},
	AiBadges: {
		name: "工牌室",
		url: "/ai-badges/",
		icon: "material-symbols:badge-rounded",
	},
	BeforeNeon: {
		name: "星缄古卷",
		url: "/before-neon/",
		icon: "material-symbols:auto-stories-rounded",
	},
	Tarot: {
		name: "每日一签",
		url: "/tarot/",
		icon: "material-symbols:auto-awesome-rounded",
	},
	Arcade: {
		name: "霓虹游乐厅",
		url: "/arcade/",
		icon: "material-symbols:sports-esports-rounded",
	},
	Abyssal: {
		name: "深海生态缸",
		url: "/abyssal/",
		external: true,
		icon: "material-symbols:water-drop-rounded",
	},
	Bills: {
		name: "账单",
		url: "/bills/",
		icon: "material-symbols:receipt-long-rounded",
	},
	Anime: {
		name: "追番",
		url: "/anime/",
		icon: "material-symbols:live-tv",
		pageKey: "anime",
	},
};

export const navBarConfig: NavBarConfig = getDynamicNavBarConfig();
