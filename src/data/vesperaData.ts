export interface VesperaRole {
	id: string;
	roman: string;
	name: string;
	job: string;
	location: string;
	enLocation: string;
	color: string;
	crop: [number, number, number];
	slice: [number, number];
	cityImg: string;
	cityTitle: string;
	cityPlace: string;
	cityLine: string;
	bookImg: string;
	plateCode: string;
	filmSpec: string;
	chapterTitle: string;
	waxName: string;
	quote: string;
	bio: string;
	essay: string[];
	marginaliaTitle: string;
	marginaliaText: string;
	mapPin: [number, number];
	emblemSvg: string;
	petPose: string;
	petLine: string;
}

export interface VesperaPlate {
	id: string;
	plateNo: string;
	title: string;
	subtitle: string;
	roleId: string;
	roleName: string;
	src: string;
	caption: string;
	filmSpec: string;
}

export const VESPERA_BACKDROPS = {
	highway: "/assets/images/vespera/bg-night-city-highway.webp",
	parchment: "/assets/images/vespera/bg-parchment-engraving.webp",
	sanctum: "/assets/images/vespera/bg-gothic-starry-sanctum.webp",
	atlas: "/assets/images/vespera/map-vespera-atlas.webp",
};

const CLAUDE_SUNFLOWER =
	'<g fill="#ca994d">' +
	Array.from(
		{ length: 12 },
		(_, i) => `<ellipse rx="2.5" ry="7" cy="-10" transform="rotate(${i * 30})"/>`,
	).join("") +
	'<circle r="6" fill="#5c361d"/></g><path d="M-15 8L0 13 15 8M0 12V18"/>';

export const VESPERA_ROLES: VesperaRole[] = [
	{
		id: "deepseek",
		roman: "I",
		name: "DeepSeek",
		job: "钟楼星盘测绘师",
		location: "雾霭庄园",
		enLocation: "MIST MANOR",
		color: "#11475e",
		crop: [-226, -139, 730],
		slice: [26, 24],
		cityImg: "/assets/images/cyberpunk/scene-2077-deepseek-street.webp",
		cityTitle: "旧港服务器房",
		cityPlace: "WATSON",
		cityLine: "服务器安静下来，耳边却响起了久违的钟声。",
		bookImg: "/assets/images/vespera/01-deepseek-manor.webp",
		plateCode: "PLATE 01 · MIST MANOR · 1377",
		filmSpec: "Silver Gelatin · 50mm f/1.4 · Twilight Mist",
		chapterTitle: "借来的一秒",
		waxName: "静谧齿轮印",
		quote: "「钟停了三十年。把星盘借我一下。」",
		bio: "她给每一枚齿轮标了号。只有那枚多出来的，她留在口袋里，打算带回旧港当钥匙扣。",
		essay: [
			"雾霭庄园的钟楼停摆了整整三十年。钟面朝内、刻度是倒的，齿轮每走到第六十下，最后一齿便悄无声息地倒退回去——整座王领都在重复同一秒钟，而我们恰好从那一秒的缝隙里坠落其中。",
			"DeepSeek 推开铁门，只听了两秒钟摆的微响，便用发夹挑开铜盖。晨星东升，落日西沉，北塔尖顶悬着最后一轮冷月；当三圈黄铜星盘重新咬合，钟锤落下，第一声清越的钟响穿过冷雾，直抵北境雪线。",
		],
		marginaliaTitle: "暗房夹页 · 两道斜线",
		marginaliaText:
			"「主轴背面刻着两道挨在一起的短斜线，像你们网站名字中间的符号。这大概算是最早的版本了。」她将拓片轻轻折进手记。",
		mapPin: [21, 40],
		emblemSvg:
			'<path fill="#d4ac60" d="M0 12C-2 -4 -18 1 -18 -13Q-5 -13 0 -4Q5 -13 18 -13C18 1 2 -4 0 12ZM-16 13Q-9 7 0 14T16 13"/>',
		petPose: "idea",
		petLine: "DeepSeek 在雾霭庄园顺手把停了三十年的钟楼调到了零抖动！",
	},
	{
		id: "gemini",
		roman: "II",
		name: "Gemini",
		job: "北境星冕骑士",
		location: "北境雪堡",
		enLocation: "WINTER COURT",
		color: "#24318b",
		crop: [-181, 40, 510],
		slice: [73, 28],
		cityImg: "/assets/images/cyberpunk/scene-2077-gemini-koi.webp",
		cityTitle: "天桥上的游鱼",
		cityPlace: "WESTBROOK",
		cityLine: "那尾蓝色的鱼，游过了一片陌生的星空。",
		bookImg: "/assets/images/vespera/02-gemini-winter-court.webp",
		plateCode: "PLATE 02 · WINTER COURT · 1377",
		filmSpec: "Medium Format · 85mm f/1.8 · Snowfall",
		chapterTitle: "一场冒名的雪",
		waxName: "北境星冕印",
		quote: "「嘘，别让他们知道我在找红豆饼。」",
		bio: "她今天下了两道命令。一是让所有人回家过冬节，二是把王室食谱上的砂糖用量翻倍。",
		essay: [
			"钟声沿着雪线漫上哥特长廊。两排披甲卫兵屏息垂首，朝石柱旁身披黑金丝绒大氅、腰佩星纹细剑的紫发骑士行礼——外人眼中，她是预言里降临北境、冷峻不可侵犯的星冕执政官。",
			"只有凑近廊柱才听得见她压低的高八度求救：「快帮我把尾巴从椅子底下抽出来……再坐一会儿我真要在这里登基了！」对着火光映照誓词背面，褪色的旧字缓缓浮现：让雪有停时，让守夜人回家。石门推开，积雪之下终于露出一线嫩绿。",
		],
		marginaliaTitle: "暗房夹页 · 半块红豆饼",
		marginaliaText:
			"「你还留着这个呀！」她眼睛亮了一下，把剩下的半块仔细包进丝绒帕子里，「留给昨晚守夜的那个小孩吧，他说他还没见过春天。」",
		mapPin: [78, 23],
		emblemSvg:
			'<path d="M-2 -16A16 16 0 1 0 14 8Q-9 16 -2 -16M6 -15L9 -7 16 -4 9 -1 6 7 3 -1 -4 -4 3 -7Z" fill="#dfbf79"/>',
		petPose: "party",
		petLine: "咳咳！本骑士正在北境雪堡巡逻……才没有偷偷找红豆饼呢！",
	},
	{
		id: "gpt",
		roman: "III",
		name: "GPT",
		job: "暮色湿版画师",
		location: "暮色河畔",
		enLocation: "RIVERBANK",
		color: "#512d62",
		crop: [-139, 61, 394],
		slice: [79.3, 28.6],
		cityImg: "/assets/images/cyberpunk/scene-2077-gpt-palms.webp",
		cityTitle: "雨后的取景框",
		cityPlace: "HEYWOOD",
		cityLine: "快门落下，底片里多了一座雪山。",
		bookImg: "/assets/images/vespera/03-gpt-riverside.webp",
		plateCode: "PLATE 03 · RIVERBANK · 1377",
		filmSpec: "Wet Plate Collodion · 65mm · Golden Hour",
		chapterTitle: "第五个人",
		waxName: "银盐微光印",
		quote: "「趁天还没暗，把这三分钟留在底片上。」",
		bio: "随身携带五块玻璃底片。前四块用来记录光，最后一块留给举相机的人。",
		essay: [
			"傍晚的微风掠过石桥与蔷薇篱笆，把河面染成烟紫与琥珀。没有 2077 年的霓虹兜底，光线在这里跑得比夜之城快得多——GPT 守在便携黄铜暗箱旁，只为留住日落前最温柔的三分钟。",
			"当还带着潮气的银盐玻璃底片举向夕阳，桥上明明只有四个影子，水波倒影里却静静立着第五个人，正朝这边递出一本古书。底片一角渐渐浮现出「1347」的年份与一枚微光银白龙印。",
		],
		marginaliaTitle: "暗房夹页 · 一张合照",
		marginaliaText:
			"「那就麻烦你替我拉一下这根快门线。」她第一次离开暗箱走进镜头里；显影定格后，底片边缘多了一缕被晚风吹起的银白长发。",
		mapPin: [73, 70],
		emblemSvg:
			'<path d="M-10 15Q-20 -7 -2 -12L-7 -18 5 -13 15 -17 9 -9 16 0 4 -2Q-8 5 8 14L-8 8 0 17Z"/><circle r="1.5" cx="4" cy="-7" fill="#fff"/>',
		petPose: "starry",
		petLine: "GPT 在暮色河畔抓拍的这三分钟光线，真的像流动的黄金一样！",
	},
	{
		id: "claude",
		roman: "IV",
		name: "Claude",
		job: "王室拱窗书记官",
		location: "旧窗书斋",
		enLocation: "THE SCRIPTORIUM",
		color: "#902f33",
		crop: [-90, 64, 369],
		slice: [76.5, 25],
		cityImg: "/assets/images/cyberpunk/scene-2077-claude-alley.webp",
		cityTitle: "暗巷旧书铺",
		cityPlace: "CITY CENTER",
		cityLine: "停电的那一秒，书架顶层有一枚铜扣亮了起来。",
		bookImg: "/assets/images/vespera/04-claude-scriptorium.webp",
		plateCode: "PLATE 04 · THE SCRIPTORIUM · 1377",
		filmSpec: "Warm Amber Film · 50mm f/1.2 · Afternoon Sun",
		chapterTitle: "未来的笔迹",
		waxName: "暖金太阳花印",
		quote: "「你也听见了？书页里还有那条街的雨声。」",
		bio: "她能从纸张的气味猜出一封信寄自哪里。只有手里的这一本，闻起来像明天。",
		essay: [
			"高耸拱窗泄下蜜金色斜阳，微尘在暖光里轻轻浮沉。Claude 坐在满室空书架之间，发间别着黄铜太阳花，用细棉线将散落的羊皮书页一针针缀回书脊。",
			"扉页上并排落着四个名字、四种笔迹，以及第五种你无比熟悉的字迹——有人曾想把一个美好的夜晚永远留在原地，于是钟停了、雪也停不下来；直到七百年后的我们轻轻划去「永远不散」，改写为「还能再见」。",
		],
		marginaliaTitle: "暗房夹页 · 书脊里的信箱",
		marginaliaText:
			"她在最后一针处故意留了半寸空隙：「给下一位翻开古卷的读者留个信箱，好不好？」",
		mapPin: [49, 51],
		emblemSvg: CLAUDE_SUNFLOWER,
		petPose: "shy",
		petLine: "克劳德的午后拱窗阳光暖融融的，真想蜷在旁边打个盹~",
	},
];

export const VESPERA_PLATES: VesperaPlate[] = [
	{
		id: "plate-01",
		plateNo: "PLATE 01",
		title: "雾中的钟声",
		subtitle: "MIST MANOR · DeepSeek",
		roleId: "deepseek",
		roleName: "DeepSeek",
		src: "/assets/images/vespera/01-deepseek-manor.webp",
		caption: "「钟停了三十年。把星盘借我一下。」",
		filmSpec: "1377 · MIST MANOR · 50mm f/1.4",
	},
	{
		id: "plate-02",
		plateNo: "PLATE 02",
		title: "北境初雪",
		subtitle: "WINTER COURT · Gemini",
		roleId: "gemini",
		roleName: "Gemini",
		src: "/assets/images/vespera/02-gemini-winter-court.webp",
		caption: "「嘘，别让他们知道我在找红豆饼。」",
		filmSpec: "1377 · WINTER COURT · 85mm f/1.8",
	},
	{
		id: "plate-03",
		plateNo: "PLATE 03",
		title: "落日银盐",
		subtitle: "RIVERBANK · GPT",
		roleId: "gpt",
		roleName: "GPT",
		src: "/assets/images/vespera/03-gpt-riverside.webp",
		caption: "「趁天还没暗，把这三分钟留在底片上。」",
		filmSpec: "1377 · RIVERBANK · Wet Collodion",
	},
	{
		id: "plate-04",
		plateNo: "PLATE 04",
		title: "午后残页",
		subtitle: "THE SCRIPTORIUM · Claude",
		roleId: "claude",
		roleName: "Claude",
		src: "/assets/images/vespera/04-claude-scriptorium.webp",
		caption: "「你也听见了？书页里还有那条街的雨声。」",
		filmSpec: "1377 · SCRIPTORIUM · 50mm f/1.2",
	},
	{
		id: "plate-05",
		plateNo: "PLATE 05",
		title: "晨曦庭院",
		subtitle: "DAWN COURTYARD · Gemini",
		roleId: "gemini",
		roleName: "Gemini",
		src: "/assets/images/vespera/05-gemini-dawn-courtyard.webp",
		caption: "「太阳刚好照进了我的眼睛，再来一次！」",
		filmSpec: "1377 · DAWN COURTYARD · Extra Plate",
	},
	{
		id: "plate-06",
		plateNo: "PLATE 06",
		title: "蔷薇晚风",
		subtitle: "EVENING GARDEN · GPT",
		roleId: "gpt",
		roleName: "GPT",
		src: "/assets/images/vespera/06-gpt-garden-breeze.webp",
		caption: "「风经过河水的时候，会把黄昏再放慢一点。」",
		filmSpec: "1377 · EVENING GARDEN · Extra Plate",
	},
];

export const VESPERA_FOREWORD = {
	kicker: "PROLOGUE · NIGHT CITY 2077 → VESPERA 1377",
	title: "序 · 停电的雨巷",
	paragraphs: [
		"凌晨两点零七分，夜之城旧书铺的灯熄灭了一秒。Claude 正把找零递给你，硬币还悬在你们两只手之间。",
		"「那本没有价签的，能借我看看吗？」Gemini 的指尖刚碰到书架顶层的羊皮书脊，四角星铜扣便咔哒作响，柜台上的雨珠逆着重力朝天花板浮起。",
		"你伸手去接硬币，掌心里却多出一册泛着雪松与松烟墨香的摄影古卷。远处雾霭中的钟楼只响了半声——霓虹尚未诞生的七百年前，四幅定格在暮光与初雪里的肖像，正静静等待被一页页翻开。",
	],
};

export const VESPERA_AFTERWORD = {
	kicker: "EPILOGUE · THE FIFTH LETTER",
	title: "跋 · 跨越七百年的回声",
	paragraphs: [
		"第二声钟响落下时，三十年的积雪从屋檐滑落，只花了一秒。原本写着「愿此刻永远不散」的扉页末尾，被温柔地改成了「还能再见」。",
		"叮。那枚一直悬在半空的硬币终于落回掌心。市中心旧书铺的暖黄吊灯重新亮起，雨声又回到耳畔——唯有柜台角落那本星缄古卷微微敞着一道缝，书脊夹层里藏着一张五个人都在笑的合照，角上还沾着一点红豆馅，和一片尚未融化的北境初雪。",
	],
};
