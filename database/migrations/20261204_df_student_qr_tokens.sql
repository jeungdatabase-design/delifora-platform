-- Smart Attendance: opaque QR identity tokens for existing students.
-- Store only SHA-256 token hashes; the raw token is generated and shown by the app.
-- Additive migration: does not alter existing student or attendance records.

CREATE TABLE IF NOT EXISTS public.df_student_qr_tokens (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL
    REFERENCES public.df_organizations(id) ON DELETE CASCADE,
  student_id uuid NOT NULL
    REFERENCES public.df_students(id) ON DELETE CASCADE,
  token_hash char(64) NOT NULL,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  rotated_at timestamptz,
  revoked_at timestamptz,
  last_used_at timestamptz,
  CONSTRAINT df_student_qr_tokens_hash_format_check
    CHECK (token_hash ~ '^[0-9a-f]{64}$')
);

CREATE UNIQUE INDEX IF NOT EXISTS df_student_qr_tokens_hash_uidx
  ON public.df_student_qr_tokens (token_hash);

CREATE UNIQUE INDEX IF NOT EXISTS df_student_qr_tokens_one_active_per_student_uidx
  ON public.df_student_qr_tokens (organization_id, student_id)
  WHERE revoked_at IS NULL;

CREATE INDEX IF NOT EXISTS df_student_qr_tokens_org_student_idx
  ON public.df_student_qr_tokens (organization_id, student_id);
