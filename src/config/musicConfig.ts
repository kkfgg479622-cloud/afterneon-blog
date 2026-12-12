import type { MusicPlayerConfig } from "../types/musicConfig";

// 音乐播放器配置
export const musicPlayerConfig: MusicPlayerConfig = {
	// 禁用音乐播放器方法：
	// 模板默认侧边栏和导航栏两个都显示
	// 1. 侧边栏：在sidebarConfig.ts侧边栏配置把音乐组件enable设为false禁用即可
	// 2. 导航栏：在本配置文件把showInNavbar设为false禁用即可

	// 是否在导航栏显示音乐播放器入口
	showInNavbar: true,

	// 使用方式："meting" 使用 Meting API，"local" 使用本地音乐列表
	mode: "local",

	// 默认音量 (0-1)，柔和背景音量
	volume: 0.22,

	// 播放模式：'list'=列表循环, 'one'=单曲循环, 'random'=随机播放（每次启动从两首歌中二选一随机开播）
	playMode: "random",

	// 是否显启用歌词
	showLyrics: true,

	// Meting API 配置
	meting: {
		// Meting API 地址
		// 默认使用官方 API，也可以使用自定义 API
		api: "https://api.i-meto.com/meting/api?server=:server&type=:type&id=:id&r=:r",
		// 音乐平台：netease=网易云音乐, tencent=QQ音乐, kugou=酷狗音乐, xiami=虾米音乐, baidu=百度音乐
		server: "netease",
		// 类型：song=单曲, playlist=歌单, album=专辑, search=搜索, artist=艺术家
		type: "playlist",
		// 歌单/专辑/单曲 ID 或搜索关键词
		id: "",
		// 认证 token（可选）
		auth: "",
		// 备用 API 配置（当主 API 失败时使用）
		fallbackApis: [
			"https://api.injahow.cn/meting/?server=:server&type=:type&id=:id",
			"https://api.moeyao.cn/meting/?server=:server&type=:type&id=:id",
		],
	},

	// 本地音乐配置（当 mode 为 'local' 时使用）
	// 1. 支持传入歌词文件的路径
	// lrc: "/assets/music/lrc/使一颗心免于哀伤-哼唱.lrc",
	// 2. 或者直接填入歌词字符串内容
	// lrc: "[00:00.00]歌词内容...",
	local: {
		playlist: [
			{
				name: "I Really Want to Stay at Your House",
				artist: "Samuel Kim / Lorien",
				url: "/assets/music/i-really-want-to-stay-at-your-house.mp3",
				cover: "/assets/images/cyberpunk/cover-2077-rain-car.webp",
				lrc: "/assets/music/lrc/i-really-want-to-stay-at-your-house.lrc",
			},
			{
				name: "Delicate Weapon",
				artist: "Grimes / Lizzy Wizzy",
				url: "/assets/music/delicate-weapon.mp3",
				cover: "/assets/images/cyberpunk/cover-2077-rain-jellyfish.webp",
				lrc: "/assets/music/lrc/delicate-weapon.lrc",
			},
			{
				name: "Antagonistic (纯音乐)",
				artist: "Chris Cardena / Pacific Dreams",
				url: "/assets/music/antagonistic.mp3",
				cover: "/assets/images/cyberpunk/cover-2077-gpt-rain-city.webp",
				lrc: "/assets/music/lrc/antagonistic.lrc",
			},
			{
				name: "Let You Down",
				artist: "Dawid Podsiadlo",
				url: "/assets/music/let-you-down.mp3",
				cover: "/assets/images/cyberpunk/cover-2077-dawn-relay.webp",
				lrc: "/assets/music/lrc/let-you-down.lrc",
			},
		],
	},
};
