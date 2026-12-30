import { env, exports } from "cloudflare:workers";
import {
	createExecutionContext,
	waitOnExecutionContext,
} from "cloudflare:test";
import { describe, it, expect } from "vitest";
import worker from "../src/index.js";

describe("proxy worker", () => {
	it("responds 204 to OPTIONS with CORS headers (unit)", async () => {
		const request = new Request("http://example.com/", {
			method: "OPTIONS",
		});
		const ctx = createExecutionContext();
		const response = await worker.fetch(request, env, ctx);
		await waitOnExecutionContext(ctx);

		expect(response.status).toBe(204);
		expect(response.headers.get("access-control-allow-origin")).toBe("*");
	});

	it("responds 204 to /generate_204 (unit)", async () => {
		const request = new Request("http://example.com/generate_204");
		const ctx = createExecutionContext();
		const response = await worker.fetch(request, env, ctx);
		await waitOnExecutionContext(ctx);

		expect(response.status).toBe(204);
	});

	it("responds 200 to /generate_200 (unit)", async () => {
		const request = new Request("http://example.com/generate_200");
		const ctx = createExecutionContext();
		const response = await worker.fetch(request, env, ctx);
		await waitOnExecutionContext(ctx);

		expect(response.status).toBe(200);
	});

	it("responds 204 to OPTIONS (integration)", async () => {
		const response = await exports.default.fetch(
			"http://example.com/",
			{ method: "OPTIONS" },
		);

		expect(response.status).toBe(204);
	});

	it("rejects invalid headers route (unit)", async () => {
		const request = new Request(
			"http://example.com/headers/!!!invalid!!!/example.com",
		);
		const ctx = createExecutionContext();
		const response = await worker.fetch(request, env, ctx);
		await waitOnExecutionContext(ctx);

		expect(response.status).toBe(400);
	});
});
