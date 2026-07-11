import { proxyFetch } from "./proxy";

export async function handleSetReferer(rest: string, request: Request) {
	const match = rest.match(/.*(?=\/http)/);
	if (!match) return new Response("Bad Request", { status: 400 });

	const referer = match[0];
	const realUrl = rest.slice(referer.length + 1);
	return proxyFetch(realUrl, request, { referer });
}

export async function handleKeepReferer(rest: string, request: Request) {
	const referer = request.headers.get("Referer") || undefined;
	return proxyFetch(rest, request, { referer });
}
