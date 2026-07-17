export function applyHeaderRules(
	headers: Headers,
	rules: HeaderRules | undefined,
	url?: string,
	request?: Request,
	response?: Response,
) {
	if (!rules) return;

	for (const key of rules.delete ?? []) {
		headers.delete(key);
	}

	for (const [key, value] of Object.entries(rules.add ?? {})) {
		const oldValue = headers.get(key);

		const result =
			typeof value === "function"
				? value(oldValue, { url, request, response })
				: value;

		if (result != null) {
			headers.set(key, result);
		}
	}

	for (const [key, value] of Object.entries(rules.replace ?? {})) {
		const oldValue = headers.get(key);

		const result =
			typeof value === "function"
				? value(oldValue, { url, request, response })
				: value;

		if (result == null) {
			headers.delete(key);
		} else {
			headers.set(key, result);
		}
	}
}
