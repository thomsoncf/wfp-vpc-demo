export interface SecretBindings {
	ACCESS_TEAM_DOMAIN?: string;
	ACCESS_AUD?: string;
	CLOUDFLARE_ACCOUNT_ID?: string;
	CLOUDFLARE_API_TOKEN?: string;
	/**
	 * Base URL of the wfp-vpc-demo-dispatcher Worker. Used by the /isolation
	 * intrusion-test endpoint to compute the /<tenant>/intrusion URL the
	 * operator clicks through to. Set as a plain var in wrangler.jsonc.
	 */
	DISPATCHER_URL?: string;
}

export type AppBindings = Env & SecretBindings;

export interface AdminEnvironment {
	Bindings: AppBindings;
	Variables: {
		actor: string;
	};
}
