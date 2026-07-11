export const ASSET_URL = "https://404.mise.eu.org/";
export const DEFAULT_CACHE = 4 * 60 * 60; // 4h
export const MAX_CACHE = 31536000; // 1 year

export const DEFAULT_HEADERS_REPLACE: HeaderReplaceConfig = {
	request: {
		delete: ["origin", "cookie", "referer"],
		replace: {
			cookie: (_, { request }) => request.headers.get("x-cookie"),
		},
	},

	response: {
		delete: ["set-cookie", "content-security-policy"],

		add: {
			"access-control-allow-origin": "*",
			"Access-Control-Allow-Methods":
				"GET,HEAD,POST,PUT,DELETE,CONNECT,OPTIONS,TRACE,PATCH",
			"Access-Control-Allow-Headers": "*,Authorization",
		},

		replace: {
			"x-set-cookie": (_, { response }) => {
				return response?.headers.get("set-cookie");
			},
			location: (v, { url, request, response }) => {
				if (!v?.startsWith("/")) return v;

				const origin = new URL(request.url).origin;
				return origin + "/" + new URL(url).origin + v.slice(1);
			},
			// "cache-control": (_, req, res) =>
			// 	res?.status === 200 ? "public,max-age=3600" : null,
			// "content-disposition": (v) => v?.replace("inline", "attachment") ?? v,
		},
	},
};
