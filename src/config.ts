export const ASSET_URL = "https://404.mise.eu.org/";
export const DEFAULT_CACHE = 4 * 60 * 60; // 4h
export const MAX_CACHE = 31536000; // 1 year

export const DEFAULT_HEADERS_REPLACE: HeaderReplaceConfig = {
	request: {
		delete: ["cookie", "host", "origin", "referer"],
		add: {
			"Accept-Encoding": (_, { request }) => {
				if (
					request?.cf?.clientAcceptEncoding === "identify" ||
					request?.headers.get("Accept-Encoding") === "identify"
				) {
					return "identify";
				}
			},
		},
		replace: {
			cookie: (_, { request }) => request?.headers.get("x-cookie"),
		},
	},

	response: {
		delete: [
			"set-cookie",
			"Content-Security-Policy",
			"Content-Security-Policy-Report-Only",
			"Clear-Site-Data",
		],

		add: {
			"Access-Control-Allow-Origin": "*",
			// https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Methods
			"Access-Control-Allow-Methods":
				"GET,HEAD,POST,PUT,DELETE,CONNECT,OPTIONS,TRACE,PATCH",
			"Access-Control-Allow-Headers": "*,Authorization",
		},

		replace: {
			"x-set-cookie": (_, { response }) => {
				return response?.headers.get("set-cookie");
			},
			location: (v, { url, request }) => {
				if (!v?.startsWith("/") || !url || !request) return v;

				const origin = new URL(request.url).origin;
				return origin + "/" + new URL(url).origin + v.slice(1);
			},
		},
	},
};

export const FIXED_LENGTH_RULES: FixedLengthRule[] = [
	{
		part: "hostname",
		type: "equals",
		key: "127.0.0.1",
	},
	{
		part: "full",
		type: "regexp",
		key: /^https:\/\/openani\.an-i\.workers\.dev\/.+\.mp4$/,
	},
	{
		part: "full",
		type: "regexp",
		key: /^https:\/\/cloud\.ani-download\.workers\.dev\/.+mp4$/,
	},
];
