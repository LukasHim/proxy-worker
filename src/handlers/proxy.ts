import { DEFAULT_HEADERS_REPLACE, FIXED_LENGTH_RULES } from "../config.js";
import { applyHeaderRules } from "../utils/headers.js";

export async function proxyFetch(
	url: string,
	request: Request,
	opt: { redirect?: boolean; headers?: Headers },
): Promise<Response> {
	const upstream = await fetch(url, buildFetchInit(request, url, opt));
	return buildDownstreamResponse(request, url, upstream);
}

function buildFetchInit(
	request: Request,
	url: string,
	opt: { redirect?: boolean; headers?: Headers },
): RequestInit {
	const headers = new Headers(request.headers);
	applyHeaderRules(headers, DEFAULT_HEADERS_REPLACE.request, url, request);

	if (opt.headers) {
		for (const [key, value] of opt.headers) headers.set(key, value);
	}

	const body = ["GET", "HEAD"].includes(request.method) ? null : request.body;

	const init: RequestInit & { duplex?: "half" } = {
		method: request.method,
		headers,
		body,
		redirect: opt.redirect ? "follow" : "manual",
	};

	if (body && typeof FixedLengthStream === "undefined") {
		init.duplex = "half";
	}

	return init;
}

async function buildDownstreamResponse(
	request: Request,
	url: string,
	res: Response,
): Promise<Response> {
	const headers = new Headers(res.headers);

	applyHeaderRules(
		headers,
		DEFAULT_HEADERS_REPLACE.response,
		url,
		request,
		res,
	);

	// Node.js/Undici fetch automatically decompresses the body, which leaves
	// the original Content-Encoding/Content-Length headers behind.
	if (
		typeof FixedLengthStream === "undefined" &&
		headers.has("content-encoding")
	) {
		headers.delete("content-encoding");
		headers.delete("content-length");
	}

	/*
	 * 206 Range response:
	 * no content-encoding
	 * has content-range
	 */
	if (
		!headers.has("content-encoding") &&
		res.status === 206 &&
		headers.get("content-range") !== null &&
		res.body
	) {
		const contentRange = headers.get("content-range")!;

		const match = contentRange.match(/^bytes\s+(\d+)-(\d+)\/(\d+)$/);

		if (match) {
			const start = Number(match[1]);
			const end = Number(match[2]);

			const length = end - start + 1;

			headers.set("content-length", String(length));

			if (typeof FixedLengthStream !== "undefined") {
				const fixed = new FixedLengthStream(length);

				if (res.body) res.body.pipeTo(fixed.writable).catch(() => {});

				return new Response(res.body ? fixed.readable : "", {
					status: res.status,
					statusText: res.statusText,
					headers,
				});
			}

			return new Response(res.body, {
				status: res.status,
				statusText: res.statusText,
				headers,
			});
		}
	}

	/*
	 * Special URL rules:
	 * HEAD + Range: bytes=0-
	 * get total length
	 */
	if (
		!headers.has("content-encoding") &&
		headers.get("content-range") === null &&
		(res.body || request.method === "HEAD") &&
		matchFixedLengthRule(url)
	) {
		const totalLength = await getFixedLengthFromHead(url);

		if (totalLength !== null) {
			headers.set("content-length", String(totalLength));

			if (typeof FixedLengthStream !== "undefined") {
				const fixed = new FixedLengthStream(totalLength);

				if (res.body) res.body.pipeTo(fixed.writable).catch(() => {});

				return new Response(res.body ? fixed.readable : "", {
					status: res.status,
					statusText: res.statusText,
					headers,
				});
			}

			return new Response(res.body, {
				status: res.status,
				statusText: res.statusText,
				headers,
			});
		}
	}

	return new Response(res.body, {
		status: res.status,
		statusText: res.statusText,
		headers,
	});
}

function matchFixedLengthRule(url: string): boolean {
	const parsed = new URL(url);

	for (const rule of FIXED_LENGTH_RULES) {
		const type = rule.type ?? "include";
		const part = rule.part ?? "full";

		let target: string;

		switch (part) {
			case "hostname":
				target = parsed.hostname;
				break;

			case "host":
				target = parsed.host;
				break;

			default:
				target = url;
		}

		switch (type) {
			case "regexp":
				let regexp: RegExp;
				if (typeof rule.key === "string") {
					regexp = new RegExp(rule.key);
				} else {
					regexp = rule.key;
				}
				if (regexp.test(target)) {
					return true;
				}

				break;

			case "equals":
			default:
				if (typeof rule.key === "string" && target === rule.key) {
					return true;
				}
				break;

			case "include":
				if (typeof rule.key === "string" && target.includes(rule.key)) {
					return true;
				}
				break;

			case "startwith":
				if (typeof rule.key === "string" && target.startsWith(rule.key)) {
					return true;
				}
				break;

			case "endwith":
				if (typeof rule.key === "string" && target.endsWith(rule.key)) {
					return true;
				}
				break;
		}
	}

	return false;
}

async function getFixedLengthFromHead(url: string): Promise<number | null> {
	try {
		const head = await fetch(url, {
			method: "HEAD",
			headers: {
				Range: "bytes=0-",
			},
		});

		// 优先 Content-Range
		const contentRange = head.headers.get("content-range");

		if (contentRange) {
			// bytes 0-999/10000
			const match = contentRange.match(/^bytes\s+\d+-(\d+)\/(\d+)$/);

			if (match) {
				return Number(match[2]);
			}
		}

		// fallback Content-Length
		const contentLength = head.headers.get("content-length");

		if (contentLength) {
			return Number(contentLength);
		}
	} catch {}

	return null;
}
