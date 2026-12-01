CREATE TABLE public.churn_datasets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL,
  name text NOT NULL,
  filename text NOT NULL,
  row_count integer NOT NULL DEFAULT 0,
  columns jsonb NOT NULL DEFAULT '[]'::jsonb,
  quality_score numeric(5,1) NOT NULL DEFAULT 100.0,
  is_active boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.churn_datasets TO authenticated;
GRANT ALL ON public.churn_datasets TO service_role;
ALTER TABLE public.churn_datasets ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Analysts manage their own datasets"
  ON public.churn_datasets
  FOR ALL
  TO authenticated
  USING (owner_id = auth.uid())
  WITH CHECK (owner_id = auth.uid());

CREATE UNIQUE INDEX churn_datasets_one_active_per_owner_idx
  ON public.churn_datasets (owner_id)
  WHERE is_active = true;

CREATE TABLE public.churn_customer_records (
  dataset_id uuid NOT NULL REFERENCES public.churn_datasets(id) ON DELETE CASCADE,
  owner_id uuid NOT NULL,
  row_index integer NOT NULL,
  customer_id text NOT NULL,
  record_data jsonb NOT NULL,
  PRIMARY KEY (dataset_id, row_index)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.churn_customer_records TO authenticated;
GRANT ALL ON public.churn_customer_records TO service_role;
ALTER TABLE public.churn_customer_records ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Analysts manage records in their own datasets"
  ON public.churn_customer_records
  FOR ALL
  TO authenticated
  USING (
    owner_id = auth.uid()
    AND EXISTS (
      SELECT 1
      FROM public.churn_datasets AS dataset
      WHERE dataset.id = churn_customer_records.dataset_id
        AND dataset.owner_id = auth.uid()
    )
  )
  WITH CHECK (
    owner_id = auth.uid()
    AND EXISTS (
      SELECT 1
      FROM public.churn_datasets AS dataset
      WHERE dataset.id = churn_customer_records.dataset_id
        AND dataset.owner_id = auth.uid()
    )
  );
CREATE INDEX churn_customer_records_owner_dataset_idx
  ON public.churn_customer_records (owner_id, dataset_id, row_index);