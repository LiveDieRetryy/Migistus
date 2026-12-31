CREATE TABLE IF NOT EXISTS staff_role_permissions (
  role VARCHAR(30) NOT NULL CHECK (role IN (
    'support',
    'supplier_reviewer',
    'operations',
    'finance',
    'marketing'
  )),
  permission VARCHAR(100) NOT NULL,
  allowed BOOLEAN NOT NULL,
  updated_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (role, permission)
);
