CREATE TABLE storefront_workspaces (
  tenant_key TEXT NOT NULL,
  workspace_id TEXT NOT NULL,
  slug TEXT NOT NULL,
  status TEXT NOT NULL,
  created_at REAL NOT NULL,
  payload TEXT NOT NULL CHECK (json_valid(payload)),
  PRIMARY KEY (tenant_key, workspace_id),
  UNIQUE (slug)
);

CREATE TABLE storefront_records (
  tenant_key TEXT NOT NULL,
  entity_type TEXT NOT NULL CHECK (entity_type IN ('product', 'category')),
  entity_id TEXT NOT NULL,
  slug TEXT NOT NULL,
  category_id TEXT,
  price REAL,
  featured INTEGER,
  trending INTEGER,
  new_arrival INTEGER,
  created_at REAL NOT NULL,
  payload TEXT NOT NULL CHECK (json_valid(payload)),
  PRIMARY KEY (tenant_key, entity_type, entity_id)
);

CREATE UNIQUE INDEX storefront_records_by_tenant_slug
  ON storefront_records (tenant_key, entity_type, slug);
CREATE INDEX storefront_records_by_tenant_category
  ON storefront_records (tenant_key, entity_type, category_id, created_at DESC);
CREATE INDEX storefront_records_by_tenant_created
  ON storefront_records (tenant_key, entity_type, created_at DESC);
CREATE INDEX storefront_records_by_tenant_price
  ON storefront_records (tenant_key, entity_type, price);
CREATE INDEX storefront_records_by_tenant_flags
  ON storefront_records (tenant_key, entity_type, featured, trending, new_arrival);
