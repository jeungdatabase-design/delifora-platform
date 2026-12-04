-- Weekly class timetable. Additive: no existing academic or attendance records are changed.
CREATE TABLE IF NOT EXISTS public.df_class_schedules (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.df_organizations(id) ON DELETE CASCADE,
  academic_year_id uuid NOT NULL REFERENCES public.df_academic_years(id) ON DELETE CASCADE,
  classroom_id uuid NOT NULL REFERENCES public.df_classrooms(id) ON DELETE CASCADE,
  subject_id uuid NOT NULL REFERENCES public.df_subjects(id) ON DELETE RESTRICT,
  teacher_id uuid NOT NULL REFERENCES public.df_teachers(id) ON DELETE RESTRICT,
  day_of_week smallint NOT NULL CHECK (day_of_week BETWEEN 1 AND 6),
  start_time time NOT NULL,
  end_time time NOT NULL,
  room_label text,
  notes text,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT df_class_schedules_time_check CHECK (end_time > start_time)
);
CREATE INDEX IF NOT EXISTS df_class_schedules_org_year_day_idx ON public.df_class_schedules(organization_id, academic_year_id, day_of_week, start_time);
CREATE INDEX IF NOT EXISTS df_class_schedules_teacher_day_idx ON public.df_class_schedules(organization_id, teacher_id, day_of_week, start_time) WHERE is_active;
CREATE INDEX IF NOT EXISTS df_class_schedules_class_day_idx ON public.df_class_schedules(organization_id, classroom_id, day_of_week, start_time) WHERE is_active;
ALTER TABLE public.df_class_schedules ENABLE ROW LEVEL SECURITY;
CREATE POLICY df_class_schedules_member_read ON public.df_class_schedules FOR SELECT TO delifora_app USING (private.df_is_org_member(private.df_current_neon_user_id(), organization_id));
CREATE POLICY df_class_schedules_member_manage ON public.df_class_schedules FOR ALL TO delifora_app USING (private.df_has_org_permission(private.df_current_neon_user_id(), organization_id, 'academics.manage')) WITH CHECK (private.df_has_org_permission(private.df_current_neon_user_id(), organization_id, 'academics.manage'));
