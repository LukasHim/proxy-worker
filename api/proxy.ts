import { handleRequest } from "../src/app.js";

const handler = (request: Request) => handleRequest(request);

export {
	handler as GET,
	handler as HEAD,
	handler as POST,
	handler as PUT,
	handler as PATCH,
	handler as DELETE,
	handler as OPTIONS,
};
