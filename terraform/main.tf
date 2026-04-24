terraform {
	required_version = ">= 1.7.0"

	required_providers {
		cloudflare = {
			source  = "cloudflare/cloudflare"
			version = ">= 5.0.0"
		}
	}
}

provider "cloudflare" {}

locals {
	admin_hostname      = "cf-vibe-admin.${var.zone_name}"
	dispatcher_hostname = "cf-vibe-dispatch.${var.zone_name}"
	dispatch_namespace  = "wfp-vpc-demo"
}
