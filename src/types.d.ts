interface HeaderRuleContext {
	request: Request;
	response?: Response;
}

type HeaderReplaceValue =
	| string
	| ((
			value: string | null,
			request: Request,
			response?: Response,
	  ) => string | null | undefined);

interface HeaderRules {
	delete?: string[];
	add?: Record<string, HeaderReplaceValue>;
	replace?: Record<string, HeaderReplaceValue>;
}

interface HeaderReplaceConfig {
	request?: HeaderRules;
	response?: HeaderRules;
}
