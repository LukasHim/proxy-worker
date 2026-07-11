import { matchPrefix } from "../utils/match";
import { proxyFetch } from "./proxy";
import { handleSetReferer, handleKeepReferer } from "./referer";
import { streamCachePut } from "../utils/cache";

import { ASSET_URL, DEFAULT_CACHE, MAX_CACHE } from "../config";

export async function handleCache(
	rest: string,
	request: Request,
	ctx: ExecutionContext,
) {
	let ttl = DEFAULT_CACHE;
	let subPath = rest;

	const m = rest.match(/^(\d+)\/(.+)$/);
	if (m) {
		ttl = Math.min(parseInt(m[1], 10) ?? DEFAULT_CACHE, MAX_CACHE);
		subPath = m[2];
	}

	// Use a safe URL for the cache key since subPath might not be a valid absolute URL
	const cacheKey = new Request(
		new URL("/" + subPath, "https://cache.local/").toString(),
	);

	if (request.method === "GET") {
		let cached = await caches.default.match(cacheKey);
		if (cached) {
			const ageHeader = cached.headers.get("Age");
			if ((ageHeader && parseInt(ageHeader, 10) > ttl) || ttl == 0) {
				await caches.default.delete(cacheKey);
				cached = undefined;
			}
			if (cached) {
				cached = new Response(cached.body, cached);
				cached.headers.set("x-middleware-cache", "HIT");
				return handleETag(request, cached);
			}
		}
	}

	const res = await routeInsideCache(subPath, request);

	if (request.method === "GET") {
		const finalRes = await streamCachePut(cacheKey, res, ttl, ctx);
		const response = new Response(finalRes.body, finalRes);
		response.headers.set("x-middleware-cache", "MISS");

		return handleETag(request, response);
	}

	return res;
}

async function routeInsideCache(path: string, request: Request) {
	let m;

	m = matchPrefix(path, "all/");
	if (m.match) return proxyFetch(m.rest!, request, { redirect: true });

	m = matchPrefix(path, "set_referer/");
	if (m.match) return handleSetReferer(m.rest!, request);

	m = matchPrefix(path, "keep_referer/");
	if (m.match) return handleKeepReferer(m.rest!, request);

	if (path.startsWith("http")) return proxyFetch(path, request, {});

	return fetch(ASSET_URL);
}

function handleETag(request: Request, response: Response) {
	const inm = request.headers.get("If-None-Match");
	const etag = response.headers.get("ETag");

	if (etag && inm === etag) {
		return new Response(null, { status: 304, headers: response.headers });
	}
	return response;
}
