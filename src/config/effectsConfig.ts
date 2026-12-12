import type { SakuraConfig } from "../types/effectsConfig";

// 特效配置 - 集中管理所有动画特效

export const sakuraConfig: SakuraConfig = {
	// 默认关闭额外 Canvas 雨滴，将视觉舞台完整留给全屏 1080p 微动态壁纸（访客仍可在外观面板手动开启）
	enable: false,

	// 是否允许用户在设置中切换
	switchable: true,

	// 霓虹雨滴数量
	sakuraNum: 65,

	// 越界限制次数，-1为无限循环
	limitTimes: -1,

	// 雨滴尺寸倍数
	size: {
		min: 0.65,
		max: 1.25,
	},

	// 雨滴不透明度
	opacity: {
		min: 0.35,
		max: 0.85,
	},

	// 樱花移动速度
	speed: {
		// 水平移动
		horizontal: {
			// 水平移动速度最小值
			min: -1.7,
			// 水平移动速度最大值
			max: -1.2,
		},
		// 垂直移动
		vertical: {
			// 垂直移动速度最小值
			min: 1.5,
			// 垂直移动速度最大值
			max: 2.2,
		},
		// 旋转速度
		rotation: 0.03,
		// 消失速度，不应大于最小不透明度
		fadeSpeed: 0.03,
	},

	// 层级，确保樱花在合适的层级显示
	zIndex: 100,
};
