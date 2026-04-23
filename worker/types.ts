export interface SecretBindings {
	ACCESS_TEAM_DOMAIN?: string;
	ACCESS_AUD?: string;
	CLOUDFLARE_ACCOUNT_ID?: string;
	CLOUDFLARE_API_TOKEN?: string;
}

export type AppBindings = Env & SecretBindings;

export interface AdminEnvironment {
	Bindings: AppBindings;
	Variables: {
		actor: string;
	};
}
