/* 
客户端
    ↑
stream1
    ↑
response.body.tee()
    ↓
stream2
    ↓
cache.put()
 */

export async function streamCachePut(
	cacheKey: Request,
	response: Response,
	ttl: number,
	ctx: ExecutionContext,
) {
	if (!response.body || response.status !== 200) {
		return response;
	}

	const [clientStream, cacheStream] = response.body.tee();

	const headers = new Headers(response.headers);

	headers.set("Cache-Control", `public,max-age=${ttl}`);

	const clientResponse = new Response(clientStream, {
		status: response.status,
		statusText: response.statusText,
		headers,
	});

	const cacheResponse = new Response(cacheStream, {
		status: response.status,
		statusText: response.statusText,
		headers,
	});

	ctx.waitUntil(caches.default.put(cacheKey, cacheResponse));

	return clientResponse;
}
