interface HeaderRuleContext {
	request: Request;
	response?: Response;
}

interface HeaderReplaceFnExt {
	url: string;
	request: Request;
	response?: Response;
}

type HeaderReplaceValue =
	| string
	| ((
			value: string | null,
			ext: HeaderReplaceFnExt,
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

type FixedLengthRule = {
	// default equals
	type?: "regexp" | "equals" | "include" | "startwith" | "endwith";
	// default full
	part?: "full" | "hostname" | "host";
	key: string | RegExp;
};
