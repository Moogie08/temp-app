CREATE TABLE IF NOT EXISTS public.reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner text NOT NULL,
  title text NOT NULL CHECK (char_length(title) BETWEEN 1 AND 120),
  visibility text NOT NULL DEFAULT 'private' CHECK (visibility IN ('private', 'org')),
  -- The saved charts, in order. Publishing copies them into report_versions.
  chart_specs jsonb NOT NULL CHECK (jsonb_typeof(chart_specs) = 'array'),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.report_versions (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  report_id uuid NOT NULL REFERENCES public.reports (id) ON DELETE CASCADE,
  chart_specs jsonb NOT NULL CHECK (jsonb_typeof(chart_specs) = 'array'),
  -- NULL means the report always shows current data. Otherwise, one entry per chart.
  frozen_rows jsonb CHECK (jsonb_typeof(frozen_rows) = 'array'),
  published_by text NOT NULL,
  published_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS report_versions_latest_idx ON public.report_versions (report_id, id DESC);
