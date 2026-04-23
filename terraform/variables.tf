variable "account_id" {
	type        = string
	description = "Cloudflare account ID for the demo deployment."
}

variable "zone_id" {
	type        = string
	description = "Zone ID for the domain hosting the admin and dispatcher routes."
}

variable "zone_name" {
	type        = string
	description = "Zone name, for example example.com."
}

variable "access_aud" {
	type        = string
	description = "Cloudflare Access audience for the admin application."
}

variable "access_team_name" {
	type        = string
	description = "Cloudflare Access team name, for example cafe."
}
