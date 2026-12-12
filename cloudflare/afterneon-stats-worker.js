// Cloudflare Worker for AFTER // NEON real-time visitor & pageview telemetry
// Bindings required:
//   DB (D1 Database): `afterneon-stats`
// Routes:
//   https://afterneon.top/api/stats*
//   https://www.afterneon.top/api/stats*

const SCHEMA_STATEMENTS = [
	"CREATE TABLE IF NOT EXISTS totals (id INTEGER PRIMARY KEY CHECK (id = 1), visitors INTEGER NOT NULL DEFAULT 0, pageviews INTEGER NOT NULL DEFAULT 0)",
	"INSERT OR IGNORE INTO totals (id, visitors, pageviews) VALUES (1, 0, 0)",
	"CREATE TABLE IF NOT EXISTS daily_stats (day TEXT PRIMARY KEY, visitors INTEGER NOT NULL DEFAULT 0, pageviews INTEGER NOT NULL DEFAULT 0)",
	"CREATE TABLE IF NOT EXISTS seen_visitors (visitor_hash TEXT PRIMARY KEY, last_day TEXT NOT NULL)",
];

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

function corsHeaders(request) {
	const origin = request.headers.get("Origin") || "*";
	const allowed =
		/^https:\/\/(www\.)?afterneon\.top$/i.test(origin) ||
		/^https:\/\/[a-z0-9-]+\.afterneon\.pages\.dev$/i.test(origin) ||
		/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(origin);

	return {
		"Access-Control-Allow-Origin": allowed ? origin : "https://afterneon.top",
		"Access-Control-Allow-Methods": "GET, POST, OPTIONS",
		"Access-Control-Allow-Headers": "Content-Type",
		"Cache-Control": "no-store, no-cache, must-revalidate",
		"Content-Type": "application/json; charset=utf-8",
	};
}

async function sha256Hex(text) {
	const bytes = new TextEncoder().encode(text);
	const digest = await crypto.subtle.digest("SHA-256", bytes);
	return [...new Uint8Array(digest)]
		.map((b) => b.toString(16).padStart(2, "0"))
		.join("")
		.slice(0, 24);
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

export default {
	async fetch(request, env) {
		const headers = corsHeaders(request);

		if (request.method === "OPTIONS") {
			return new Response(null, { status: 204, headers });
		}

		if (!env?.DB) {
			return new Response(
				JSON.stringify({ ok: false, error: "D1 database binding DB missing" }),
				{ status: 500, headers },
			);
		}

		const url = new URL(request.url);
		if (!url.pathname.startsWith("/api/stats")) {
			return new Response(JSON.stringify({ ok: false, error: "Not found" }), {
				status: 404,
				headers,
			});
		}

		try {
			await ensureSchema(env.DB);
			const today = getBeijingDay();

			if (request.method === "GET") {
				const stats = await readStats(env.DB, today);
				return new Response(JSON.stringify(stats), { status: 200, headers });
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
					return new Response(JSON.stringify({ ...stats, ignored: "bot" }), {
						status: 200,
						headers,
					});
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
				return new Response(
					JSON.stringify({ ...stats, countedVisitor: Boolean(isNewToday) }),
					{ status: 200, headers },
				);
			}

			return new Response(
				JSON.stringify({ ok: false, error: "Method not allowed" }),
				{ status: 405, headers },
			);
		} catch (err) {
			return new Response(
				JSON.stringify({ ok: false, error: String(err?.message || err) }),
				{ status: 500, headers },
			);
		}
	},
};
