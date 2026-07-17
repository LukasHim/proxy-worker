import { matchPrefix } from "./utils/match";
import { handleCache } from "./handlers/cache";
import { proxyFetch } from "./handlers/proxy";
import { handleSetReferer, handleKeepReferer } from "./handlers/referer";
import { ASSET_URL, DEFAULT_HEADERS_REPLACE } from "./config";
import { applyHeaderRules } from "./utils/headers";

async function handler(
	request: Request,
	env: Env,
	ctx: ExecutionContext,
): Promise<Response> {
	const u = new URL(request.url);
	let path = u.href.slice(u.origin.length + 1);

	// Complete http(s):/ → http(s)://
	path = path.replace(/^https?:\/(?!\/)/, (m) => m + "/");

	if (request.method === "OPTIONS" || path === "generate_204") {
		const headers = new Headers();
		applyHeaderRules(headers, DEFAULT_HEADERS_REPLACE.response);
		return new Response(null, { status: 204, headers });
	}

	if (path.startsWith("generate_200")) {
		const headers = new Headers();
		applyHeaderRules(headers, DEFAULT_HEADERS_REPLACE.response);
		return new Response(null, { status: 200, headers });
	}

	let m;

	/* ---------- cache ---------- */
	m = matchPrefix(path, "cache/");
	if (m.match) return handleCache(m.rest!, request, ctx);

	/* ---------- all ---------- */
	m = matchPrefix(path, "all/");
	if (m.match) return proxyFetch(m.rest!, request, { redirect: true });

	/* ---------- set_referer ---------- */
	m = matchPrefix(path, "set_referer/");
	if (m.match) return handleSetReferer(m.rest!, request);

	/* ---------- keep_referer ---------- */
	m = matchPrefix(path, "keep_referer/");
	if (m.match) return handleKeepReferer(m.rest!, request);

	/* ---------- normal proxy ---------- */
	if (path.startsWith("http")) return proxyFetch(path, request, {});

	return fetch(ASSET_URL);
}

export default {
	async fetch(
		request: Request,
		env: Env,
		ctx: ExecutionContext,
	): Promise<Response> {
		try {
			return await handler(request, env, ctx);
		} catch (e) {
			return new Response(String(e), {
				status: 502,
			});
		}
	},
} satisfies ExportedHandler<Env>;
