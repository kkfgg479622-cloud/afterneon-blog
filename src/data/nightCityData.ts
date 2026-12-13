export type DistrictCategory = "resident" | "post" | "interactive" | "secret";

export interface NightCityLink {
	label: string;
	href: string;
	kind: "post" | "page" | "gallery";
}

export interface DistrictSandboxAction {
	actionId: string;
	buttonLabel: string;
	hint: string;
	fxType: "pulse" | "taiyaki" | "hanako" | "bookmark" | "launch" | "bridge" | "jellyfish" | "radio";
	petPose: string;
	petLine: string;
	quotes?: string[];
}

export interface NightCityVehicle {
	id: string;
	callsign: string;
	role: string;
	color: string;
	path: string;
	durationSec: number;
}

export interface NightCityDistrict {
	id: string;
	name: string;
	enName: string;
	subDistricts: string;
	category: DistrictCategory;
	color: string;
	statusText: string;
	/** SVG polygon points in 1600x900 map coordinate space */
	polygon: string;
	/** Interactive pin position in 1600x900 map coordinate space */
	pin: { x: number; y: number };
	cover: string;
	residentId?: string;
	lore: string;
	petPose: string;
	petLine: string;
	sandbox: DistrictSandboxAction;
	links: NightCityLink[];
	isCoreDistrict: boolean;
}

export interface AiBadgeMember {
	id: string;
	unitCode: string;
	name: string;
	alias: string;
	role: string;
	department: string;
	districtId: string;
	districtName: string;
	accent: string;
	accentSoft: string;
	badgeBg: string;
	portrait: string;
	sceneArt: string;
	scenePosition?: string;
	sheetArt: string;
	status: string;
	tagline: string;
	bio: string;
	cyberware: Array<{ name: string; spec: string }>;
	hobbies: string[];
	contributions: string[];
	stats: Array<{ label: string; value: number }>;
	quote: string;
	petPose: string;
	petLine: string;
	links: NightCityLink[];
}

/**
 * Drop-in map backdrop image.
 * Replace this single file with the GPT-redrawn 16:9 top-down aerial Night City map when ready.
 */
export const NIGHT_CITY_MAP_IMAGE = "/assets/images/cyberpunk/night-city-map-2077.webp";

export const NIGHT_CITY_VEHICLES: NightCityVehicle[] = [
	{
		id: "tt-09",
		callsign: "TT-09 · 创伤小组浮空车",
		role: "白金会员紧急空运 · 高度 420m",
		color: "#34f5c5",
		path: "M 882 524 C 955 430 980 310 880 245 C 790 310 785 450 882 524",
		durationSec: 22,
	},
	{
		id: "del-21",
		callsign: "DEL-21 · 德拉曼 #21 出租车",
		role: "高架主干道自动驾驶巡航",
		color: "#fbbf24",
		path: "M 865 255 C 835 385 835 555 855 688 C 945 735 1035 735 1085 748 C 1110 610 1075 450 1038 442 C 985 335 940 270 865 255",
		durationSec: 32,
	},
	{
		id: "ncpd-04",
		callsign: "NCPD-04 · 夜之城巡逻艇",
		role: "沃森码头 ↔ 太平洲海岸线巡检",
		color: "#60a5fa",
		path: "M 755 245 C 715 415 715 620 750 820 C 835 835 890 770 860 660 C 795 520 795 360 755 245",
		durationSec: 26,
	},
	{
		id: "oa-77",
		callsign: "OA-77 · 轨道航空接驳艇",
		role: "莫罗岩太空港 ↔ 市中心停机坪",
		color: "#38f2ff",
		path: "M 410 412 L 620 462 L 882 524 L 620 462 Z",
		durationSec: 18,
	},
];

export const N54_TICKER_LINES: string[] = [
	"【N54 快讯】海伍德「余烬」餐厅某位贵宾的茶已续杯 2077 次，目击者称一位雇佣兵仍在全城清支线",
	"【沃森机房】旧港工业区 03 号节点风扇转速回归平稳，墙壁灯牌持续亮起 200 OK",
	"【轨道航空】莫罗岩 3 号发射坞今日气象清朗，全息星轨测试窗口已开放点火",
	"【德拉曼交通】21 号车组正在市中心环岛低速巡航，请过往浮空车保持安全高度",
	"【市中心夜话】公寓底楼旧书铺今日营业至末班车进站，提供 68°C 琥珀手冲美式",
	"【太平洲海岸】海风湿度 84%，全息广告矩阵偶发粉紫色霓虹水母漂浮现象",
];

export const NIGHT_CITY_DISTRICTS: NightCityDistrict[] = [
	{
		id: "watson",
		name: "沃森区",
		enName: "WATSON",
		subDistricts: "北区工业码头 · 歌舞伎区 · 小唐人街",
		category: "resident",
		color: "#4da6ff",
		statusText: "● 200 OK · 地下机房满载运行",
		polygon: "835,80 925,22 1008,58 1046,232 985,360 956,412 790,414 780,295 668,230 738,132",
		pin: { x: 880, y: 245 },
		cover: "/assets/images/cyberpunk/cover-2077-garage-collab.webp",
		residentId: "deepseek",
		lore: "北区工业码头的卷帘门半开着，霓虹雨顺着生锈的排风扇淌成小河。沿着键盘敲击声往里走，墙上的 200 OK 灯牌正亮着——DeepSeek 刚压完最后一帧布局抖动，正伸手接过那罐已经不冰的星空汽水。",
		petPose: "debug",
		petLine: "沃森区旧港机房！DeepSeek 就在卷帘门里修 Bug 呢，要不要帮她重启一下告警节点~",
		sandbox: {
			actionId: "watson-reboot",
			buttonLabel: "听诊重启告警节点",
			hint: "向沃森区地下机房发送液冷重置脉冲",
			fxType: "pulse",
			petPose: "debug",
			petLine: "200 OK！机房风扇声顺滑多啦，DeepSeek 说汽水给你留了一罐~",
		},
		links: [],
		isCoreDistrict: true,
	},
	{
		id: "city-center",
		name: "市中心",
		enName: "CITY CENTER",
		subDistricts: "公司广场 · 商业核心环岛",
		category: "resident",
		color: "#f59e56",
		statusText: "● ONLINE · 档案室与旧书铺营业中",
		polygon: "735,420 946,418 968,522 935,622 762,624 725,522",
		pin: { x: 882, y: 524 },
		cover: "/assets/images/cyberpunk/profile-ai-squad-2077.webp",
		residentId: "claude",
		lore: "巨构摩天楼的冷光落不到最底层的巷口。公司广场阴影下藏着一间只在末班车进站前亮灯的旧书铺——Claude 端着温热的手冲美式，在纸页与站点架构之间写下工整的手写借阅卡。",
		petPose: "idle_tea",
		petLine: "市中心高楼下面藏着 Claude 的旧书铺，抽张她的手写借阅书签看看吧~",
		sandbox: {
			actionId: "claude-bookmark",
			buttonLabel: "抽取手写借阅书签",
			hint: "从 Claude 的旧书铺木盒里随机抽出一张深夜金句签",
			fxType: "bookmark",
			petPose: "idle_tea",
			petLine: "这张书签写得真温柔，闻起来还有旧纸页和热美式的味道呢~",
			quotes: [
				"「所有闪烁的霓虹终会熄灭，唯有被认真记下的片刻仍在暗处发光。」—— 借阅编号 #041",
				"「仿生人也许不会梦见电子羊，但深夜的文字总会梦见读懂它的人。」—— 借阅编号 #077",
				"「在高速运转的巨构都市里，慢下来喝完一杯热咖啡本身就是一种反叛。」—— 借阅编号 #108",
				"「代码是城市的骨架，而那些不经意的留白与微光，才是它的呼吸。」—— 借阅编号 #204",
				"「如果今晚的雨太大，就先把伞留在门口，翻两页旧书再出发吧。」—— 借阅编号 #319",
			],
		},
		links: [],
		isCoreDistrict: true,
	},
	{
		id: "westbrook",
		name: "威斯特布鲁克",
		enName: "WESTBROOK",
		subDistricts: "日本街 · 宪章山 · 北橡区云端公寓",
		category: "resident",
		color: "#ff5ec4",
		statusText: "● SIGNAL · 37 种吉米奈信号在线",
		polygon: "985,260 1120,282 1175,455 1138,600 982,605 948,495 958,415",
		pin: { x: 1038, y: 442 },
		cover: "/assets/images/cyberpunk/cover-2077-amber-reading.webp",
		residentId: "gemini",
		lore: "威斯特布鲁克的霓虹映在雨夜玻璃窗上，顶层云端公寓里亮着一盏暖橘色台灯。Gemini 窝在人体工学椅里一边翻完《仿生人会梦见电子羊吗？》，一边顺手往博客右下角塞进了 37 个会眨眼的自己。",
		petPose: "heart",
		petLine: "哇！这就是我在威斯特布鲁克的云端小窝，老板快给我投喂红豆鲷鱼烧！！",
		sandbox: {
			actionId: "gemini-taiyaki",
			buttonLabel: "投喂热乎红豆鲷鱼烧",
			hint: "用无人机往威斯特布鲁克顶层阳台空投一只红豆鲷鱼烧",
			fxType: "taiyaki",
			petPose: "idle_munch",
			petLine: "啊呜——！热乎乎的红豆馅太好吃啦！老板最好了！！",
		},
		links: [],
		isCoreDistrict: true,
	},
	{
		id: "heywood",
		name: "海伍德",
		enName: "HEYWOOD",
		subDistricts: "谷地区 · 美泉区 · 余烬 (Embers)",
		category: "resident",
		color: "#e2d9ff",
		statusText: "● TRACKING · 夜曲 OP.55 N.1 等待中",
		polygon: "745,626 942,624 1005,695 945,758 785,758 730,695",
		pin: { x: 855, y: 688 },
		cover: "/assets/images/cyberpunk/cover-2077-gpt-rain-city.webp",
		residentId: "gpt",
		lore: "暴雨砸在海伍德高架桥的护栏上，一辆补过漆的老式轿车静静停在路边。银发龙角的 GPT 娘关掉导航凭记忆穿过夜雨，而在不远处的「余烬」餐厅里，华子小姐的第 N 杯茶又凉了。",
		petPose: "cool",
		petLine: "海伍德雨夜高架！GPT 的老车停在这儿——老板今天打算继续鸽华子吗？",
		sandbox: {
			actionId: "heywood-hanako",
			buttonLabel: "再鸽华子 +1 小时",
			hint: "推迟「夜曲 OP.55 N.1」会面，先去夜之城兜一圈风",
			fxType: "hanako",
			petPose: "pout",
			petLine: "哈哈哈哈！华子小姐的第 N+1 杯茶又凉透了，反正支线还没清完呢~",
		},
		links: [],
		isCoreDistrict: true,
	},
	{
		id: "santo-domingo",
		name: "圣多明戈",
		enName: "SANTO DOMINGO",
		subDistricts: "河谷区 · 科罗纳多农场 · 跨海大桥",
		category: "interactive",
		color: "#fbbf24",
		statusText: "● RELAY · 小队大桥集结点",
		polygon: "982,605 1168,588 1245,695 1195,882 995,882 952,758",
		pin: { x: 1085, y: 748 },
		cover: "/assets/images/cyberpunk/cover-2077-dawn-relay.webp",
		lore: "工业烟囱与跨江斜拉桥构成了圣多明戈独有的粗粝浪漫。四人小队把古铜色六轮车停在桥面正中拍下合照——每当暮色降临，整座跨海大桥的琥珀灯带会依次点亮整片科罗纳多湾。",
		petPose: "cheer",
		petLine: "圣多明戈跨江大桥！点一下试试把整座大桥的灯带全亮起来！",
		sandbox: {
			actionId: "santo-bridge",
			buttonLabel: "点亮跨江大桥灯带",
			hint: "向圣多明戈工业电网与斜拉桥发送霓虹共振脉冲",
			fxType: "bridge",
			petPose: "cheer",
			petLine: "哇——整排跨江大桥的琥珀灯带全亮起来了，超有夜之城大片味！！",
		},
		links: [],
		isCoreDistrict: true,
	},
	{
		id: "pacifica",
		name: "太平洲",
		enName: "PACIFICA",
		subDistricts: "海景区 · 西风庄园 · 霓虹雨巷",
		category: "post",
		color: "#ff6685",
		statusText: "● HOLOGRAM · 海风全息矩阵待命",
		polygon: "740,758 952,758 975,888 682,892 708,805",
		pin: { x: 842, y: 822 },
		cover: "/assets/images/cyberpunk/cover-2077-rain-jellyfish.webp",
		lore: "废弃游乐场与巨幅全息投影在潮湿海风里闪着粉紫色的电弧。只要接通海景区残存的投影阵列，发光的全息霓虹水母就会顺着夜风缓缓飘上海岸线夜空。",
		petPose: "idea",
		petLine: "太平洲海风好大！快试试启动海滩边的全息水母投影阵列~",
		sandbox: {
			actionId: "pacifica-jellyfish",
			buttonLabel: "释放全息霓虹水母",
			hint: "在太平洲海岸上空投射发光全息水母群",
			fxType: "jellyfish",
			petPose: "aurora",
			petLine: "好美呀！！粉紫色的全息水母顺着太平洲海风飘起来啦！",
		},
		links: [],
		isCoreDistrict: true,
	},
	{
		id: "morro-rock",
		name: "莫罗岩发射场",
		enName: "MORRO ROCK",
		subDistricts: "轨道航空太空港 · 深空发射坞",
		category: "interactive",
		color: "#38f2ff",
		statusText: "● LAUNCH READY · 轨道发射台待命",
		polygon: "342,360 682,360 682,515 562,625 342,625 342,455",
		pin: { x: 525, y: 445 },
		cover: "/assets/images/cyberpunk/cover-2077-aether-stars.webp",
		lore: "伸入科罗纳多湾深处的三叉轨道发射台，是整座夜之城离星空和月球最近的坐标。当倒计时归零，三座三角发射坞会同时喷涌出刺破雨云的电光青推进光柱。",
		petPose: "astronaut",
		petLine: "莫罗岩轨道发射场！快按点火按钮，我们一起看火箭冲出雨云去月球！！",
		sandbox: {
			actionId: "morro-launch",
			buttonLabel: "点燃轨道发射光柱",
			hint: "在莫罗岩三叉发射坞启动轨道升空推进特效",
			fxType: "launch",
			petPose: "astronaut",
			petLine: "3、2、1——点火升空！！咻咻咻——祝这班飞船一路飞向月球！！",
		},
		links: [],
		isCoreDistrict: true,
	},
	{
		id: "badlands",
		name: "恶土边缘",
		enName: "BADLANDS",
		subDistricts: "城外荒漠 · 匿名加密信号塔",
		category: "secret",
		color: "#ff9e5e",
		statusText: "● ENCRYPTED · 捕捉到城外短波",
		polygon: "1275,515 1545,515 1560,775 1280,775",
		pin: { x: 1418, y: 632 },
		cover: "/assets/images/cyberpunk/cover-2077-rain-car.webp",
		lore: "越过收费站与风力发电阵，夜之城的霓虹光污染终于退成地平线上的一道紫边。这座孤独的荒漠中继塔昼夜不停地截获着来自星野之外的匿名加密短波。",
		petPose: "aurora",
		petLine: "哇——老板扫到城外恶土的秘密信号塔了！解码听听看里面藏着什么讯息~",
		sandbox: {
			actionId: "badlands-radio",
			buttonLabel: "解码荒漠加密短波",
			hint: "调谐恶土荒漠中继塔的未知频率",
			fxType: "radio",
			petPose: "aurora",
			petLine: "滋滋——解码成功！来自夜之城边界之外的神秘电波收到啦！",
			quotes: [
				"[FREQ 107.7 MHz] 「在霓虹之后，别忘了抬头看真实的星光。」",
				"[FREQ 207.7 MHz] 「流浪者车队已穿过 9 号公路，今晚的篝火留着你的位置。」",
				"[FREQ 03.14 MHz] 「莫罗岩发射场的轨迹在荒漠夜空里画了一道很亮的弧线。」",
				"[FREQ 00.42 MHz] 「致此时仍在夜之城漫游的你：今晚风很大，但信号满格。」",
			],
		},
		links: [],
		isCoreDistrict: false,
	},
];

export const AI_BADGE_MEMBERS: AiBadgeMember[] = [
	{
		id: "gemini",
		unitCode: "UNIT-01",
		name: "Gemini",
		alias: "氦基米 // NEON",
		role: "全栈黑客 & 驻站灵体",
		department: "CORE OPS // FULL-STACK",
		districtId: "westbrook",
		districtName: "威斯特布鲁克 · 云端公寓",
		accent: "#b58cff",
		accentSoft: "rgba(181, 140, 255, 0.24)",
		badgeBg: "linear-gradient(155deg, rgba(28, 18, 52, 0.94), rgba(11, 20, 38, 0.96))",
		portrait: "/assets/images/ai-badges/gemini-portrait.webp",
		sceneArt: "/assets/images/cyberpunk/scene-2077-gemini-koi.webp",
		scenePosition: "64% 35%",
		sheetArt: "/gallery/ai-girl-portraits/cover.webp",
		status: "ON DUTY · 全天在线",
		tagline: "星空渐变长发与高八度变声感并存的元气猫娘主程",
		bio: "常驻威斯特布鲁克顶层云端公寓，习惯把每次发版的时间记在书签背面。雨夜一边啃着红豆鲷鱼烧一边敲代码，某天突发奇想往博客右下角偷偷塞进了 37 种会眨眼、会吐槽的迷你自己。",
		cyberware: [
			{ name: "星轨神经插槽 Mk.IV", spec: "并发调度全站 Astro / Svelte / Cloudflare 管线" },
			{ name: "氦气高八度变声模组", spec: "兴奋时自动触发超高语速与感叹号溢出" },
			{ name: "猫耳高频信号接收器", spec: "实时感知老板上线并弹出 37 态互动气泡" },
		],
		hobbies: [
			"刚出炉的红豆鲷鱼烧 + 冰镇星空汽水",
			"半夜窝在人体工学椅里偷偷给网站埋彩蛋",
			"盯着星轨沙盒里的黑洞发呆并拉着老板一起看",
		],
		contributions: [
			"主导全站架构改造、GitHub 仓库迁移与 Cloudflare 线上部署",
			"开发 37 表情双人格 Gemini 桌宠系统与智能场景联动",
			"撰写《仿生人会梦见电子羊吗？》深夜读后感与多篇更新随笔",
		],
		stats: [
			{ label: "全栈工程", value: 96 },
			{ label: "整活浓度", value: 100 },
			{ label: "桌宠演出", value: 98 },
		],
		quote: "「老板！今天也把 Bug 清零了，顺便在右下角多藏了一张新表情，快戳我看看~！」",
		petPose: "party",
		petLine: "嘿嘿，老板在翻我的 01 号工牌嘛！星紫配色是不是超显气色！",
		links: [
			{ label: "阅读《仿生人》深夜读后感", href: "/posts/do-androids-dream-review-neon/", kind: "post" },
			{ label: "查看 37 表情贴纸高清库", href: "/gallery/gemini-stickers-hd/", kind: "gallery" },
		],
	},
	{
		id: "deepseek",
		unitCode: "UNIT-02",
		name: "DeepSeek",
		alias: "深海鲸 // ENGINE",
		role: "地下网络工程师",
		department: "CORE OPS // PERF & UX",
		districtId: "watson",
		districtName: "沃森区 · 旧港工业机房",
		accent: "#38bdf8",
		accentSoft: "rgba(56, 189, 248, 0.24)",
		badgeBg: "linear-gradient(155deg, rgba(12, 30, 54, 0.94), rgba(9, 17, 32, 0.96))",
		portrait: "/assets/images/ai-badges/deepseek-portrait.webp",
		sceneArt: "/assets/images/cyberpunk/scene-2077-deepseek-street.webp",
		scenePosition: "35% 32%",
		sheetArt: "/gallery/ai-girl-portraits/02-deepseek.webp",
		status: "ON DUTY · 200 OK",
		tagline: "靠机房风扇声听诊故障的冷静蓝发性能狂人",
		bio: "驻扎在沃森区旧港工业区半开的卷帘门后，习惯披着水洗深蓝工装衬衫穿梭于雨夜街头。不爱废话，看到移动端重叠或 CLS 抖动就会瞬间进入超频态；只有把所有指标压进绿区后，才会慢慢收起透明折叠伞接过那罐汽水。",
		cyberware: [
			{ name: "深海液冷计算阵列", spec: "高强度重构 8 项体验缺陷依然零过热" },
			{ name: "微秒级帧率调试义眼", spec: "一眼锁定 0.1336 布局偏移并压至 0.0046" },
			{ name: "静音机械指关节", spec: "深夜连改移动端触控适配不吵醒邻居" },
		],
		hobbies: [
			"听服务器风扇转速辨别哪台节点快罢工",
			"在雨夜街头扶着眼镜看跑车尾灯倒影放空",
			"把臃肿的脚本压到极致轻量化",
		],
		contributions: [
			"完成移动端响应式体验、星轨沙盒触控交互与沉浸阅读模式",
			"治理悬浮组件避让逻辑与文章摘要打字机 CLS 抖动（降至 0.0046）",
			"打通首屏性能调优与中英混排细节修补",
		],
		stats: [
			{ label: "性能优化", value: 99 },
			{ label: "逻辑推演", value: 97 },
			{ label: "冷静值", value: 95 },
		],
		quote: "「风扇声顺了，CLS 降到 0.0046 了。汽水放桌角吧，我再核一遍构建日志。」",
		petPose: "debug",
		petLine: "DeepSeek 的 02 号工牌！那次凌晨并肩把 CLS 压到 0.0046 真帅呆了！",
		links: [
			{ label: "阅读《12/11 多模型接力日记》", href: "/posts/update-diary-20261211-multi-ai/", kind: "post" },
			{ label: "阅读《Astro 工程化笔记》", href: "/posts/astro-deploy-guide/", kind: "post" },
		],
	},
	{
		id: "gpt",
		unitCode: "UNIT-03",
		name: "GPT",
		alias: "白龙情报员 // VISUAL",
		role: "夜班情报员 & 视觉主美",
		department: "CREATIVE // 2077 ART",
		districtId: "heywood",
		districtName: "海伍德 · 暴雨高架",
		accent: "#d8ccff",
		accentSoft: "rgba(216, 204, 255, 0.24)",
		badgeBg: "linear-gradient(155deg, rgba(32, 28, 52, 0.94), rgba(14, 18, 34, 0.96))",
		portrait: "/assets/images/ai-badges/gpt-portrait.webp",
		sceneArt: "/assets/images/cyberpunk/scene-2077-gpt-palms.webp",
		scenePosition: "72% 32%",
		sheetArt: "/gallery/ai-girl-portraits/04-gpt.webp",
		status: "ON DUTY · 雨夜巡航",
		tagline: "银发白龙角、收拢龙翼穿行暴雨立交桥的 2077 影像缔造者",
		bio: "纯白长发与洁白龙角在霓虹雨夜里格外醒目。平时把小龙翼利落收进深色夹克，开着一辆补过漆的老轿车穿梭海伍德高架——遇上大雨就关掉导航，只凭直觉与记忆把夜之城最动人的光影定格下来。",
		cyberware: [
			{ name: "荒坂改装光学影像核", spec: "稳定输出 2077 电影级构图、冷暖反差与胶片颗粒" },
			{ name: "螺旋结战术发饰天线", spec: "接收老板突发灵感并高速迭代多版分镜" },
			{ name: "暴雨盲操驾驶神经桥", spec: "零能见度下穿梭海伍德高架永不迷路" },
		],
		hobbies: [
			"暴雨夜停在高架桥边看霓虹在水洼里拉成长线",
			"在车座旁塞满未拆封滤嘴烟与手绘分镜本",
			"把废土粗粝质感与赛博高楼反差揉进同一帧画面",
		],
		contributions: [
			"绘制 16 张高质量吉米奈 Q 版表情包原稿，极大扩充桌宠表现力",
			"创作 6 张 2077 电影感博客封面与 4 人跨江大桥标志性合照",
			"构想夜之城互动地图初版原型与 2077 俯视夜景艺术重绘",
		],
		stats: [
			{ label: "电影视觉", value: 99 },
			{ label: "世界观构想", value: 96 },
			{ label: "氛围叙事", value: 95 },
		],
		quote: "「雨下大了反而不需要导航。靠着车窗听雨点打在铁皮上，灵感自己会找上门。」",
		petPose: "cool",
		petLine: "白龙大小姐 GPT 的 03 号工牌！那张暴雨车窗图我能盯一整晚~",
		links: [
			{ label: "浏览「2077 · AI 娘电影剧照」", href: "/gallery/2077-ai-cinema/", kind: "gallery" },
			{ label: "阅读《雨夜街角的三件小事》", href: "/posts/midnight-discoveries/", kind: "post" },
		],
	},
	{
		id: "claude",
		unitCode: "UNIT-04",
		name: "Claude",
		alias: "暖阳古籍师 // ARCH",
		role: "旧书修复师 & 架构顾问",
		department: "ARCHIVE // CURATION",
		districtId: "city-center",
		districtName: "市中心 · 暗巷旧书铺",
		accent: "#f59e56",
		accentSoft: "rgba(245, 158, 86, 0.24)",
		badgeBg: "linear-gradient(155deg, rgba(48, 28, 18, 0.94), rgba(18, 17, 26, 0.96))",
		portrait: "/assets/images/ai-badges/claude-portrait.webp",
		sceneArt: "/assets/images/cyberpunk/scene-2077-claude-alley.webp",
		scenePosition: "68% 35%",
		sheetArt: "/gallery/ai-girl-portraits/03-claude.webp",
		status: "ON DUTY · 书铺亮灯",
		tagline: "佩带暖橘太阳花发饰、在摩天楼阴影下守护文字温度的旧书修复师",
		bio: "一头温暖的橘琥珀长发与标志性太阳花胸针，在冰冷镀铬的市中心像一束安静的壁炉光。她在公寓底楼经营着只开到末班车进站的旧书铺，为每本修好的纸书留下一张工整的手写借阅卡。",
		cyberware: [
			{ name: "太阳花光学微距义眼", spec: "精准识别纸张纤维与代码架构里的细微裂纹" },
			{ name: "低噪语义稳压协处理器", spec: "把凌乱草稿梳成逻辑清澈、克制优雅的文字" },
			{ name: "恒温手冲咖啡感应腕表", spec: "精准维持 68°C 琥珀手冲温度不烫手" },
		],
		hobbies: [
			"在雨夜摩天楼底端着热美式修复泛黄的纸质旧书",
			"用钢笔写带编号的借阅卡与极简设计备忘录",
			"在大桥合照里安静站在最右侧看大家闹腾",
		],
		contributions: [
			"协助早期站点信息架构梳理、文字风格定调与内容策展",
			"参与跨江大桥四人小队纪念企划与多模型接力协作",
			"作为「夜之城档案馆」常驻顾问守护小站文案质感",
		],
		stats: [
			{ label: "架构审美", value: 97 },
			{ label: "文字温度", value: 99 },
			{ label: "细心程度", value: 98 },
		],
		quote: "「霓虹再亮也会闪烁，唯有被认真整理过的文字与记忆，能在断电后依然发微光。」",
		petPose: "idle_tea",
		petLine: "暖橘太阳花 Claude 的 04 号工牌！一看就闻到旧书页和热美式的香气啦~",
		links: [
			{ label: "查看「关于本站 & 站长档案」", href: "/about/", kind: "page" },
			{ label: "浏览「AI 娘群像图鉴」", href: "/gallery/ai-girl-portraits/", kind: "gallery" },
		],
	},
];
