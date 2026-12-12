import type { ProfileConfig } from "../types/profileConfig";

export const profileConfig: ProfileConfig = {
	avatar: "/assets/images/cyberpunk/avatar.svg",
	name: "CyberRunner",
	bio: "在霓虹雨夜里记录日常微光与片刻感悟",
	links: [
		{
			name: "相册",
			icon: "material-symbols:photo-library-outline-rounded",
			url: "/gallery/",
			showName: false,
		},
		{
			name: "归档",
			icon: "material-symbols:archive-outline-rounded",
			url: "/archive/",
			showName: false,
		},
		{
			name: "关于",
			icon: "material-symbols:person-outline-rounded",
			url: "/about/",
			showName: false,
		},
	],
};
