# Protect the admin hostname behind Cloudflare Access.
#
# Example resources to adapt:
# resource "cloudflare_zero_trust_access_application" "cf_vibe_admin" { ... }
# resource "cloudflare_zero_trust_access_policy" "cf_vibe_admin_allow" { ... }
#
# Keep the dispatcher hostname public so tenant demo traffic can be shown without
# putting the dispatch path itself behind Access.
