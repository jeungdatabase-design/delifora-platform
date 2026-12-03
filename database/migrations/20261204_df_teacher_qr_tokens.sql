-- Additive QR credentials for teacher attendance. Existing records remain untouched.
CREATE TABLE IF NOT EXISTS public.df_teacher_qr_tokens (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.df_organizations(id) ON DELETE CASCADE,
  teacher_id uuid NOT NULL REFERENCES public.df_teachers(id) ON DELETE CASCADE,
  token_hash char(64) NOT NULL,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  revoked_at timestamptz,
  last_used_at timestamptz,
  CONSTRAINT df_teacher_qr_tokens_hash_format_check CHECK (token_hash ~ '^[0-9a-f]{64}$')
);
CREATE UNIQUE INDEX IF NOT EXISTS df_teacher_qr_tokens_hash_uidx ON public.df_teacher_qr_tokens(token_hash);
CREATE UNIQUE INDEX IF NOT EXISTS df_teacher_qr_tokens_one_active_uidx
  ON public.df_teacher_qr_tokens(organization_id, teacher_id) WHERE revoked_at IS NULL;
CREATE INDEX IF NOT EXISTS df_teacher_qr_tokens_org_teacher_idx
  ON public.df_teacher_qr_tokens(organization_id, teacher_id);
