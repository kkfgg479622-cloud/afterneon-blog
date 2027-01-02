/**
 * 首页开屏动画的访客偏好设置。
 *
 * 这些值只保存在访客自己的浏览器里，不会改变站点构建配置；这样每个人
 * 都可以选择是否播放开屏动画，以及自己喜欢的角色。
 */
export const homePortfolioIntroSettings = {
	enabledStorageKey: "rainzt.home-portfolio-intro-enabled.v1",
	characterStorageKey: "rainzt.home-portfolio-intro-character.v1",
	topBannerStorageKey: "rainzt.home-portfolio-intro-top-banner.v1",
	bottomBannerStorageKey: "rainzt.home-portfolio-intro-bottom-banner.v1",
	defaultEnabled: false,
	defaultCharacterId: "cyber-core",
	defaultTopBannerId: "cyberpunk-city",
	defaultBottomBannerId: "cyberpunk-city",
	defaultMobileTopBannerId: "cyberpunk-city",
	defaultMobileBottomBannerId: "cyberpunk-city",
	banners: {
		desktop: {
			top: [
				{
					id: "cyberpunk-city",
					label: "霓虹雨夜",
					src: "/assets/images/cyberpunk/hero-wallpaper.jpg",
				},
			],
			bottom: [
				{
					id: "cyberpunk-city",
					label: "霓虹雨夜",
					src: "/assets/images/cyberpunk/hero-wallpaper.jpg",
				},
			],
		},
		mobile: {
			top: [
				{
					id: "cyberpunk-city",
					label: "霓虹雨夜",
					src: "/assets/images/cyberpunk/hero-wallpaper.jpg",
				},
			],
			bottom: [
				{
					id: "cyberpunk-city",
					label: "霓虹雨夜",
					src: "/assets/images/cyberpunk/hero-wallpaper.jpg",
				},
			],
		},
	},
	characters: [
		{
			id: "cyber-core",
			label: "霓虹终端",
			src: "/assets/images/cyberpunk/avatar.svg",
			thumbnail: "/assets/images/cyberpunk/avatar.svg",
		},
	],
} as const;

export type HomePortfolioIntroCharacter =
	(typeof homePortfolioIntroSettings.characters)[number];

export const homePortfolioIntroCharacterIds: readonly string[] =
	homePortfolioIntroSettings.characters.map((character) => character.id);
