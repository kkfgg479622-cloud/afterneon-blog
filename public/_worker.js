const SCHEMA_STATEMENTS = [
	"CREATE TABLE IF NOT EXISTS totals (id INTEGER PRIMARY KEY CHECK (id = 1), visitors INTEGER NOT NULL DEFAULT 0, pageviews INTEGER NOT NULL DEFAULT 0)",
	"INSERT OR IGNORE INTO totals (id, visitors, pageviews) VALUES (1, 0, 0)",
	"CREATE TABLE IF NOT EXISTS daily_stats (day TEXT PRIMARY KEY, visitors INTEGER NOT NULL DEFAULT 0, pageviews INTEGER NOT NULL DEFAULT 0)",
	"CREATE TABLE IF NOT EXISTS seen_visitors (visitor_hash TEXT PRIMARY KEY, last_day TEXT NOT NULL)",
	"CREATE TABLE IF NOT EXISTS guestbook_messages (id INTEGER PRIMARY KEY AUTOINCREMENT, nickname TEXT NOT NULL, sector TEXT NOT NULL DEFAULT '威斯特布鲁克', channel TEXT NOT NULL DEFAULT '深夜打卡', tone TEXT NOT NULL DEFAULT 'cyan', body TEXT NOT NULL, likes INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL)",
	"CREATE TABLE IF NOT EXISTS guestbook_rate_limits (ip_hash TEXT PRIMARY KEY, last_post_ts INTEGER NOT NULL)",
];

const ALLOWED_SECTORS = new Set([
	"威斯特布鲁克",
	"沃森区",
	"海伍德",
	"市中心",
	"圣多明戈",
	"太平洲",
	"莫罗岩",
	"恶土边缘",
]);

const CHANNEL_TONE_MAP = {
	深夜打卡: "cyan",
	催更建议: "violet",
	推歌聊2077: "amber",
	摸摸吉米奈: "pink",
};

const POST_COOLDOWN_SEC = 60;

let schemaPromise = null;

function ensureSchema(db) {
	if (!schemaPromise) {
		schemaPromise = db
			.batch(SCHEMA_STATEMENTS.map((sql) => db.prepare(sql)))
			.catch((err) => {
				schemaPromise = null;
				throw err;
			});
	}
	return schemaPromise;
}

function getBeijingDay() {
	return new Date(Date.now() + 8 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

function getBeijingTimestamp() {
	const shifted = new Date(Date.now() + 8 * 60 * 60 * 1000);
	return shifted.toISOString().replace("T", " ").slice(0, 16);
}

function corsHeaders(request) {
	const origin = request.headers.get("Origin") || "*";
	const allowed =
		/^https:\/\/(www\.)?afterneon\.top$/i.test(origin) ||
		/^https:\/\/[a-z0-9-]+\.afterneon(-site)?\.pages\.dev$/i.test(origin) ||
		/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(origin);

	return {
		"Access-Control-Allow-Origin": allowed ? origin : "https://afterneon.top",
		"Access-Control-Allow-Methods": "GET, POST, DELETE, OPTIONS",
		"Access-Control-Allow-Headers": "Content-Type, X-Admin-Key",
		"Cache-Control": "no-store, no-cache, must-revalidate",
		"Content-Type": "application/json; charset=utf-8",
	};
}

function jsonResp(data, status, headers) {
	return new Response(JSON.stringify(data), { status, headers });
}

async function sha256Hex(text) {
	const bytes = new TextEncoder().encode(text);
	const digest = await crypto.subtle.digest("SHA-256", bytes);
	return [...new Uint8Array(digest)]
		.map((b) => b.toString(16).padStart(2, "0"))
		.join("")
		.slice(0, 24);
}

function safeEqual(a, b) {
	if (typeof a !== "string" || typeof b !== "string") return false;
	const aBytes = new TextEncoder().encode(a);
	const bBytes = new TextEncoder().encode(b);
	if (aBytes.length !== bBytes.length) return false;
	let diff = 0;
	for (let i = 0; i < aBytes.length; i += 1) {
		diff |= aBytes[i] ^ bBytes[i];
	}
	return diff === 0;
}

async function readStats(db, today) {
	const [totalsRow, dailyRow] = await Promise.all([
		db.prepare("SELECT visitors, pageviews FROM totals WHERE id = 1").first(),
		db
			.prepare("SELECT visitors, pageviews FROM daily_stats WHERE day = ?")
			.bind(today)
			.first(),
	]);

	return {
		ok: true,
		day: today,
		todayVisitors: Number(dailyRow?.visitors || 0),
		todayPageviews: Number(dailyRow?.pageviews || 0),
		totalVisitors: Number(totalsRow?.visitors || 0),
		totalPageviews: Number(totalsRow?.pageviews || 0),
	};
}

async function handleStats(request, env, headers) {
	const today = getBeijingDay();

	if (request.method === "GET") {
		const stats = await readStats(env.DB, today);
		return jsonResp(stats, 200, headers);
	}

	if (request.method === "POST") {
		let payload = {};
		try {
			payload = await request.json();
		} catch {
			payload = {};
		}

		const ua = (request.headers.get("User-Agent") || "").slice(0, 200);
		const isBot =
			/bot|spider|crawler|slurp|bingpreview|facebookexternalhit|lighthouse|ahrefs|semrush|mj12bot|curl|wget/i.test(
				ua,
			);

		if (isBot) {
			const stats = await readStats(env.DB, today);
			return jsonResp({ ...stats, ignored: "bot" }, 200, headers);
		}

		const ip = request.headers.get("CF-Connecting-IP") || "";
		const clientVid =
			typeof payload?.vid === "string" ? payload.vid.slice(0, 64) : "";
		const identitySeed = `${ip}|${clientVid || ua.slice(0, 80)}|afterneon-v1`;
		const visitorHash = await sha256Hex(identitySeed);

		const existing = await env.DB.prepare(
			"SELECT last_day FROM seen_visitors WHERE visitor_hash = ?",
		)
			.bind(visitorHash)
			.first();

		const isNewAllTime = existing ? 0 : 1;
		const isNewToday = !existing || existing.last_day !== today ? 1 : 0;

		const statements = [];
		if (!existing) {
			statements.push(
				env.DB.prepare(
					"INSERT OR IGNORE INTO seen_visitors (visitor_hash, last_day) VALUES (?, ?)",
				).bind(visitorHash, today),
			);
		} else if (existing.last_day !== today) {
			statements.push(
				env.DB.prepare(
					"UPDATE seen_visitors SET last_day = ? WHERE visitor_hash = ?",
				).bind(today, visitorHash),
			);
		}

		statements.push(
			env.DB.prepare(
				"INSERT INTO totals (id, visitors, pageviews) VALUES (1, ?, 1) ON CONFLICT(id) DO UPDATE SET visitors = visitors + excluded.visitors, pageviews = pageviews + 1",
			).bind(isNewAllTime),
		);
		statements.push(
			env.DB.prepare(
				"INSERT INTO daily_stats (day, visitors, pageviews) VALUES (?, ?, 1) ON CONFLICT(day) DO UPDATE SET visitors = visitors + excluded.visitors, pageviews = pageviews + 1",
			).bind(today, isNewToday),
		);

		await env.DB.batch(statements);
		const stats = await readStats(env.DB, today);
		return jsonResp({ ...stats, countedVisitor: Boolean(isNewToday) }, 200, headers);
	}

	return jsonResp({ ok: false, error: "Method not allowed" }, 405, headers);
}

async function handleGuestbook(request, env, url, headers) {
	// POST /api/guestbook/like
	if (url.pathname === "/api/guestbook/like") {
		if (request.method !== "POST") {
			return jsonResp({ ok: false, error: "Method not allowed" }, 405, headers);
		}
		let payload = {};
		try {
			payload = await request.json();
		} catch {
			return jsonResp({ ok: false, error: "Invalid JSON" }, 400, headers);
		}
		const id = Number.parseInt(String(payload?.id || ""), 10);
		const delta = Number(payload?.delta) === -1 ? -1 : 1;
		if (!Number.isInteger(id) || id <= 0) {
			return jsonResp({ ok: false, error: "Invalid message id" }, 400, headers);
		}

		await env.DB.prepare(
			"UPDATE guestbook_messages SET likes = MAX(0, likes + ?) WHERE id = ?",
		)
			.bind(delta, id)
			.run();
		const updated = await env.DB.prepare(
			"SELECT id, likes FROM guestbook_messages WHERE id = ?",
		)
			.bind(id)
			.first();

		if (!updated) {
			return jsonResp({ ok: false, error: "Message not found" }, 404, headers);
		}
		return jsonResp(
			{ ok: true, id: Number(updated.id), likes: Number(updated.likes || 0) },
			200,
			headers,
		);
	}

	// GET /api/guestbook
	if (request.method === "GET") {
		const limit = Math.min(
			100,
			Math.max(1, Number.parseInt(url.searchParams.get("limit") || "60", 10) || 60),
		);
		const offset = Math.max(
			0,
			Number.parseInt(url.searchParams.get("offset") || "0", 10) || 0,
		);

		const [countRow, listResult] = await Promise.all([
			env.DB.prepare("SELECT COUNT(*) AS total FROM guestbook_messages").first(),
			env.DB.prepare(
				"SELECT id, nickname, sector, channel, tone, body, likes, created_at FROM guestbook_messages ORDER BY id DESC LIMIT ? OFFSET ?",
			)
				.bind(limit, offset)
				.all(),
		]);

		return jsonResp(
			{
				ok: true,
				total: Number(countRow?.total || 0),
				messages: (listResult?.results || []).map((row) => ({
					id: Number(row.id),
					nickname: String(row.nickname || ""),
					sector: String(row.sector || "威斯特布鲁克"),
					channel: String(row.channel || "深夜打卡"),
					tone: String(row.tone || "cyan"),
					body: String(row.body || ""),
					likes: Number(row.likes || 0),
					createdAt: String(row.created_at || ""),
				})),
			},
			200,
			headers,
		);
	}

	// POST /api/guestbook
	if (request.method === "POST") {
		let payload = {};
		try {
			payload = await request.json();
		} catch {
			return jsonResp({ ok: false, error: "请求格式错误" }, 400, headers);
		}

		const nickname = String(payload?.nickname || "")
			.replace(/[\r\n\t]+/g, " ")
			.trim();
		const body = String(payload?.body || "")
			.replace(/\r\n/g, "\n")
			.trim();
		const rawSector = String(payload?.sector || "威斯特布鲁克").trim();
		const rawChannel = String(payload?.channel || "深夜打卡").trim();

		if (!nickname || nickname.length > 24) {
			return jsonResp(
				{ ok: false, error: "代号 / 昵称长度需在 1 ~ 24 字之间" },
				400,
				headers,
			);
		}
		if (!body || body.length > 300) {
			return jsonResp(
				{ ok: false, error: "电波内容长度需在 1 ~ 300 字之间" },
				400,
				headers,
			);
		}

		const sector = ALLOWED_SECTORS.has(rawSector) ? rawSector : "威斯特布鲁克";
		const channel = Object.prototype.hasOwnProperty.call(
			CHANNEL_TONE_MAP,
			rawChannel,
		)
			? rawChannel
			: "深夜打卡";
		const tone = CHANNEL_TONE_MAP[channel];

		const ip = request.headers.get("CF-Connecting-IP") || "local";
		const ua = (request.headers.get("User-Agent") || "").slice(0, 80);
		const ipHash = await sha256Hex(`${ip}|${ua}|gb-v1`);
		const nowSec = Math.floor(Date.now() / 1000);

		const rateRow = await env.DB.prepare(
			"SELECT last_post_ts FROM guestbook_rate_limits WHERE ip_hash = ?",
		)
			.bind(ipHash)
			.first();

		if (rateRow && nowSec - Number(rateRow.last_post_ts || 0) < POST_COOLDOWN_SEC) {
			const remain = POST_COOLDOWN_SEC - (nowSec - Number(rateRow.last_post_ts || 0));
			return jsonResp(
				{
					ok: false,
					error: `电波冷却中，请 ${remain} 秒后再发射下一条讯号`,
					retryAfter: remain,
				},
				429,
				headers,
			);
		}

		const createdAt = getBeijingTimestamp();
		const insertRes = await env.DB.prepare(
			"INSERT INTO guestbook_messages (nickname, sector, channel, tone, body, likes, created_at) VALUES (?, ?, ?, ?, ?, 0, ?)",
		)
			.bind(nickname, sector, channel, tone, body, createdAt)
			.run();

		await env.DB.prepare(
			"INSERT INTO guestbook_rate_limits (ip_hash, last_post_ts) VALUES (?, ?) ON CONFLICT(ip_hash) DO UPDATE SET last_post_ts = excluded.last_post_ts",
		)
			.bind(ipHash, nowSec)
			.run();

		const newId = Number(insertRes?.meta?.last_row_id || 0);
		return jsonResp(
			{
				ok: true,
				message: {
					id: newId,
					nickname,
					sector,
					channel,
					tone,
					body,
					likes: 0,
					createdAt,
				},
			},
			201,
			headers,
		);
	}

	// DELETE /api/guestbook
	if (request.method === "DELETE") {
		const configuredKey = String(env?.GUESTBOOK_ADMIN_KEY || "").trim();
		if (!configuredKey) {
			return jsonResp(
				{
					ok: false,
					error: "尚未在 Cloudflare Pages 环境变量中配置 GUESTBOOK_ADMIN_KEY",
				},
				503,
				headers,
			);
		}

		let payload = {};
		try {
			payload = await request.json();
		} catch {
			payload = {};
		}

		const providedKey = String(
			request.headers.get("X-Admin-Key") || payload?.adminKey || "",
		).trim();
		if (!safeEqual(providedKey, configuredKey)) {
			return jsonResp({ ok: false, error: "站长口令校验失败" }, 403, headers);
		}

		const id = Number.parseInt(
			String(payload?.id || url.searchParams.get("id") || ""),
			10,
		);
		if (!Number.isInteger(id) || id <= 0) {
			return jsonResp({ ok: false, error: "缺少有效的留言编号" }, 400, headers);
		}

		const delRes = await env.DB.prepare(
			"DELETE FROM guestbook_messages WHERE id = ?",
		)
			.bind(id)
			.run();

		if (!delRes?.meta?.changes) {
			return jsonResp({ ok: false, error: "未找到对应电波记录" }, 404, headers);
		}

		return jsonResp({ ok: true, deletedId: id }, 200, headers);
	}

	return jsonResp({ ok: false, error: "Method not allowed" }, 405, headers);
}

export default {
	async fetch(request, env) {
		const url = new URL(request.url);
		const isStatsApi = url.pathname.startsWith("/api/stats");
		const isGuestbookApi = url.pathname.startsWith("/api/guestbook");

		if (!isStatsApi && !isGuestbookApi) {
			return env?.ASSETS
				? env.ASSETS.fetch(request)
				: new Response("Not found", { status: 404 });
		}

		const headers = corsHeaders(request);

		if (request.method === "OPTIONS") {
			return new Response(null, { status: 204, headers });
		}

		if (!env?.DB) {
			return jsonResp(
				{ ok: false, error: "D1 database binding DB missing" },
				500,
				headers,
			);
		}

		try {
			await ensureSchema(env.DB);
			if (isStatsApi) {
				return await handleStats(request, env, headers);
			}
			return await handleGuestbook(request, env, url, headers);
		} catch (err) {
			return jsonResp(
				{ ok: false, error: String(err?.message || err) },
				500,
				headers,
			);
		}
	},
};
