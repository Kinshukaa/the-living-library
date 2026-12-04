ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS shelf_order text[] NOT NULL DEFAULT ARRAY[]::text[];

ALTER TABLE public.notes
  ADD COLUMN IF NOT EXISTS selected_text text,
  ADD COLUMN IF NOT EXISTS page_number integer,
  ADD COLUMN IF NOT EXISTS color text NOT NULL DEFAULT 'yellow';

CREATE TABLE public.app_feedback (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  category text NOT NULL,
  message text NOT NULL,
  status text NOT NULL DEFAULT 'new',
  admin_note text,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.app_feedback TO authenticated;
GRANT INSERT (user_id, category, message) ON public.app_feedback TO authenticated;
GRANT UPDATE (status, admin_note) ON public.app_feedback TO authenticated;
GRANT ALL ON public.app_feedback TO service_role;
ALTER TABLE public.app_feedback ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Readers submit their own feedback"
  ON public.app_feedback FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = user_id AND status = 'new');
CREATE POLICY "Creator reads all feedback"
  ON public.app_feedback FOR SELECT TO authenticated
  USING (lower(auth.jwt() ->> 'email') = 'kinshukaa@gmail.com');
CREATE POLICY "Creator updates feedback"
  ON public.app_feedback FOR UPDATE TO authenticated
  USING (lower(auth.jwt() ->> 'email') = 'kinshukaa@gmail.com')
  WITH CHECK (lower(auth.jwt() ->> 'email') = 'kinshukaa@gmail.com');