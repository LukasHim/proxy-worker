import { matchPrefix } from "./utils/match.js";
import { proxyFetch } from "./handlers/proxy.js";
import { ASSET_URL, DEFAULT_HEADERS_REPLACE } from "./config.js";
import { applyHeaderRules } from "./utils/headers.js";

export async function handleRequest(request: Request): Promise<Response> {
	try {
		return await route(request);
	} catch (e) {
		return new Response(String(e), {
			status: 502,
		});
	}
}

async function route(request: Request): Promise<Response> {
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

	/* ---------- redirect ---------- */
	m = matchPrefix(path, "redirect/");
	if (m.match) {
		const nested = matchPrefix(m.rest!, "headers/");
		if (nested.match) return handleHeaders(nested.rest!, request, true);
		const url = normalizeUrl(m.rest!);
		if (!url) return new Response("Bad Request", { status: 400 });
		return proxyFetch(url, request, { redirect: true });
	}

	/* ---------- headers ---------- */
	m = matchPrefix(path, "headers/");
	if (m.match) return handleHeaders(m.rest!, request);

	/* ---------- normal proxy ---------- */
	const url = normalizeUrl(path);
	if (url) return proxyFetch(url, request, {});

	return fetchAsset();
}

async function fetchAsset(): Promise<Response> {
	const res = await fetch(ASSET_URL);

	if (
		typeof FixedLengthStream === "undefined" &&
		res.headers.has("content-encoding")
	) {
		const headers = new Headers(res.headers);
		headers.delete("content-encoding");
		headers.delete("content-length");

		return new Response(res.body, {
			status: res.status,
			statusText: res.statusText,
			headers,
		});
	}

	return res;
}

function handleHeaders(
	rest: string,
	request: Request,
	redirect = false,
): Response | Promise<Response> {
	let splitAt = -1;
	for (let i = rest.indexOf("/"); i !== -1; i = rest.indexOf("/", i + 1)) {
		const encoded = rest.slice(0, i);
		const target = rest.slice(i + 1);
		if (!/^[A-Za-z0-9+/=_-]+$/.test(encoded)) continue;
		if (decodeBase64(encoded) === null) continue;
		if (normalizeUrl(target) !== null) {
			splitAt = i;
			break;
		}
	}
	if (splitAt === -1) return new Response("Bad Request", { status: 400 });

	const decoded = decodeBase64(rest.slice(0, splitAt))!;
	const url = normalizeUrl(rest.slice(splitAt + 1));
	if (!url) return new Response("Bad Request", { status: 400 });

	const headers = parseHeaders(decoded);
	return proxyFetch(url, request, { headers, redirect });
}

function normalizeUrl(input: string): string | null {
	const fixed = input.replace(/^(https?):\/(?!\/)/i, "$1://");

	if (/^https?:\/\//i.test(fixed)) {
		try {
			new URL(fixed);
			return fixed;
		} catch {
			return null;
		}
	}

	// 无协议时支持 domain/path，按 https 处理
	const isDomain =
		/^[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)+(?::\d+)?(?:[/?#]|$)/.test(input) ||
		/^localhost(?::\d+)?(?:[/?#]|$)/i.test(input);
	if (!isDomain) return null;

	const url = "https://" + input;
	try {
		new URL(url);
		return url;
	} catch {
		return null;
	}
}

function decodeBase64(input: string): string | null {
	try {
		const normalized = input.replace(/-/g, "+").replace(/_/g, "/");
		const padded = normalized.padEnd(
			normalized.length + ((4 - (normalized.length % 4)) % 4),
			"=",
		);
		const binary = atob(padded);
		const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
		return new TextDecoder().decode(bytes);
	} catch {
		return null;
	}
}

function parseHeaders(raw: string): Headers {
	const headers = new Headers();
	for (const line of raw.split(/\r?\n/)) {
		const idx = line.indexOf(":");
		if (idx <= 0) continue;
		const name = line.slice(0, idx).trim();
		const value = line.slice(idx + 1).trim();
		if (!name) continue;
		try {
			headers.set(name, value);
		} catch {
			// Ignore invalid header lines
		}
	}
	return headers;
}
