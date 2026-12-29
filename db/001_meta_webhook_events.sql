CREATE TABLE IF NOT EXISTS meta_webhook_events (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  provider_object TEXT NOT NULL,
  payload JSONB NOT NULL,
  received_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  processed_at TIMESTAMPTZ,
  processing_error TEXT
);

CREATE INDEX IF NOT EXISTS meta_webhook_events_unprocessed_idx
  ON meta_webhook_events (received_at)
  WHERE processed_at IS NULL;
