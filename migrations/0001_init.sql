CREATE TABLE organization (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL
);

CREATE TABLE tunnel (
  id TEXT PRIMARY KEY,
  organization_id TEXT NOT NULL,
  name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  cf_tunnel_id TEXT NOT NULL UNIQUE,
  created_at INTEGER NOT NULL,
  FOREIGN KEY (organization_id) REFERENCES organization(id) ON DELETE CASCADE
);

CREATE TABLE vpc_service (
  id TEXT PRIMARY KEY,
  organization_id TEXT NOT NULL,
  tunnel_id TEXT NOT NULL,
  name TEXT NOT NULL,
  binding_name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  cf_vpc_service_id TEXT NOT NULL UNIQUE,
  hostname TEXT NOT NULL DEFAULT '',
  ipv4 TEXT NOT NULL DEFAULT '',
  ipv6 TEXT NOT NULL DEFAULT '',
  http_port INTEGER,
  https_port INTEGER,
  routes_json TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  FOREIGN KEY (organization_id) REFERENCES organization(id) ON DELETE CASCADE,
  FOREIGN KEY (tunnel_id) REFERENCES tunnel(id) ON DELETE CASCADE,
  UNIQUE (organization_id, binding_name)
);

CREATE TABLE user_worker (
  id TEXT PRIMARY KEY,
  organization_id TEXT NOT NULL,
  script_name TEXT NOT NULL,
  dispatch_namespace TEXT NOT NULL,
  last_deployment_id TEXT NOT NULL,
  last_deployment_status TEXT NOT NULL,
  deployed_at INTEGER NOT NULL,
  FOREIGN KEY (organization_id) REFERENCES organization(id) ON DELETE CASCADE,
  UNIQUE (organization_id, script_name)
);

CREATE TABLE admin_audit_log (
  id TEXT PRIMARY KEY,
  actor TEXT NOT NULL,
  action TEXT NOT NULL,
  target_type TEXT NOT NULL,
  target_id TEXT NOT NULL,
  metadata TEXT,
  created_at INTEGER NOT NULL
);
