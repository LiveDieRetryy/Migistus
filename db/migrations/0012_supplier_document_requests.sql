CREATE TABLE IF NOT EXISTS supplier_document_requests (
  id SERIAL PRIMARY KEY,
  application_id INTEGER REFERENCES supplier_applications(id) ON DELETE CASCADE,
  supplier_user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  requested_by INTEGER NOT NULL REFERENCES users(id),
  title VARCHAR(255) NOT NULL,
  description TEXT,
  status VARCHAR(30) DEFAULT 'requested',
  due_at TIMESTAMP,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS supplier_document_submissions (
  id SERIAL PRIMARY KEY,
  request_id INTEGER NOT NULL REFERENCES supplier_document_requests(id) ON DELETE CASCADE,
  supplier_user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  original_name VARCHAR(255) NOT NULL,
  mime_type VARCHAR(100) NOT NULL,
  file_data BYTEA NOT NULL,
  file_size INTEGER NOT NULL,
  uploaded_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_supplier_document_requests_supplier
  ON supplier_document_requests(supplier_user_id, status);
