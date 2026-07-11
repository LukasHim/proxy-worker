import { DEFAULT_HEADERS_REPLACE } from "../config";
import { applyHeaderRules } from "../utils/headers";

export async function proxyFetch(
	url: string,
	request: Request,
	opt: { redirect?: boolean; referer?: string },
): Promise<Response> {
	const upstream = await fetch(url, buildFetchInit(request, opt));
	return buildDownstreamResponse(request, upstream);
}

function buildFetchInit(
	request: Request,
	opt: { redirect?: boolean; referer?: string },
): RequestInit {
	const headers = new Headers(request.headers);
	applyHeaderRules(headers, DEFAULT_HEADERS_REPLACE.request, request);

	if (opt.referer) headers.set("Referer", opt.referer);

	const body = ["GET", "HEAD"].includes(request.method) ? null : request.body;

	return {
		method: request.method,
		headers,
		body,
		redirect: opt.redirect ? "follow" : "manual",
	};
}

function buildDownstreamResponse(request: Request, res: Response): Response {
	const headers = new Headers(res.headers);
	applyHeaderRules(headers, DEFAULT_HEADERS_REPLACE.response, request, res);
	return new Response(res.body, { status: res.status, headers });
}

function forwardSetCookie(headers: Headers) {
	const sc = headers.get("Set-Cookie");
	if (sc) headers.set("x-set-cookie", sc);
}
