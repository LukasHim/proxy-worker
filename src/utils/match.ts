export function matchPrefix(path: string, prefix: string) {
	if (!path.startsWith(prefix)) return { match: false };
	return {
		match: true,
		rest: path.slice(prefix.length),
		length: prefix.length,
	};
}
