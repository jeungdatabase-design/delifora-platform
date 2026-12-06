-- DELIFORA P0: tenant-scoped write policies for Data Induk and Akademik.
-- Reviewed against the live schema on 2026-12-06 and syntax-tested on a temporary Neon branch.
-- Apply only after API/UI regression tests pass. Never use a BYPASSRLS role in the app.

CREATE POLICY df_students_manage_insert
ON public.df_students
FOR INSERT TO delifora_app
WITH CHECK (
  private.df_has_org_permission(
    private.df_current_neon_user_id(),
    organization_id,
    'students.manage'
  )
);

CREATE POLICY df_students_manage_update
ON public.df_students
FOR UPDATE TO delifora_app
USING (
  private.df_has_org_permission(
    private.df_current_neon_user_id(),
    organization_id,
    'students.manage'
  )
)
WITH CHECK (
  private.df_has_org_permission(
    private.df_current_neon_user_id(),
    organization_id,
    'students.manage'
  )
);

CREATE POLICY df_students_manage_delete
ON public.df_students
FOR DELETE TO delifora_app
USING (
  private.df_has_org_permission(
    private.df_current_neon_user_id(),
    organization_id,
    'students.manage'
  )
);

CREATE POLICY df_teachers_manage_insert
ON public.df_teachers
FOR INSERT TO delifora_app
WITH CHECK (
  private.df_has_org_permission(
    private.df_current_neon_user_id(),
    organization_id,
    'teachers.manage'
  )
);

CREATE POLICY df_teachers_manage_update
ON public.df_teachers
FOR UPDATE TO delifora_app
USING (
  private.df_has_org_permission(
    private.df_current_neon_user_id(),
    organization_id,
    'teachers.manage'
  )
)
WITH CHECK (
  private.df_has_org_permission(
    private.df_current_neon_user_id(),
    organization_id,
    'teachers.manage'
  )
);

CREATE POLICY df_teachers_manage_delete
ON public.df_teachers
FOR DELETE TO delifora_app
USING (
  private.df_has_org_permission(
    private.df_current_neon_user_id(),
    organization_id,
    'teachers.manage'
  )
);

CREATE POLICY df_academic_years_manage_insert
ON public.df_academic_years
FOR INSERT TO delifora_app
WITH CHECK (
  private.df_has_org_permission(
    private.df_current_neon_user_id(),
    organization_id,
    'academics.manage'
  )
);

CREATE POLICY df_academic_years_manage_update
ON public.df_academic_years
FOR UPDATE TO delifora_app
USING (
  private.df_has_org_permission(
    private.df_current_neon_user_id(),
    organization_id,
    'academics.manage'
  )
)
WITH CHECK (
  private.df_has_org_permission(
    private.df_current_neon_user_id(),
    organization_id,
    'academics.manage'
  )
);

CREATE POLICY df_academic_years_manage_delete
ON public.df_academic_years
FOR DELETE TO delifora_app
USING (
  private.df_has_org_permission(
    private.df_current_neon_user_id(),
    organization_id,
    'academics.manage'
  )
);

CREATE POLICY df_grade_levels_manage_insert
ON public.df_grade_levels
FOR INSERT TO delifora_app
WITH CHECK (
  private.df_has_org_permission(
    private.df_current_neon_user_id(),
    organization_id,
    'academics.manage'
  )
);

CREATE POLICY df_grade_levels_manage_update
ON public.df_grade_levels
FOR UPDATE TO delifora_app
USING (
  private.df_has_org_permission(
    private.df_current_neon_user_id(),
    organization_id,
    'academics.manage'
  )
)
WITH CHECK (
  private.df_has_org_permission(
    private.df_current_neon_user_id(),
    organization_id,
    'academics.manage'
  )
);

CREATE POLICY df_grade_levels_manage_delete
ON public.df_grade_levels
FOR DELETE TO delifora_app
USING (
  private.df_has_org_permission(
    private.df_current_neon_user_id(),
    organization_id,
    'academics.manage'
  )
);

CREATE POLICY df_classrooms_manage_insert
ON public.df_classrooms
FOR INSERT TO delifora_app
WITH CHECK (
  private.df_has_org_permission(
    private.df_current_neon_user_id(),
    organization_id,
    'academics.manage'
  )
);

CREATE POLICY df_classrooms_manage_update
ON public.df_classrooms
FOR UPDATE TO delifora_app
USING (
  private.df_has_org_permission(
    private.df_current_neon_user_id(),
    organization_id,
    'academics.manage'
  )
)
WITH CHECK (
  private.df_has_org_permission(
    private.df_current_neon_user_id(),
    organization_id,
    'academics.manage'
  )
);

CREATE POLICY df_classrooms_manage_delete
ON public.df_classrooms
FOR DELETE TO delifora_app
USING (
  private.df_has_org_permission(
    private.df_current_neon_user_id(),
    organization_id,
    'academics.manage'
  )
);

CREATE POLICY df_enrollments_manage_insert
ON public.df_enrollments
FOR INSERT TO delifora_app
WITH CHECK (
  private.df_has_org_permission(
    private.df_current_neon_user_id(),
    organization_id,
    'enrollments.manage'
  )
);

CREATE POLICY df_enrollments_manage_update
ON public.df_enrollments
FOR UPDATE TO delifora_app
USING (
  private.df_has_org_permission(
    private.df_current_neon_user_id(),
    organization_id,
    'enrollments.manage'
  )
)
WITH CHECK (
  private.df_has_org_permission(
    private.df_current_neon_user_id(),
    organization_id,
    'enrollments.manage'
  )
);

CREATE POLICY df_enrollments_manage_delete
ON public.df_enrollments
FOR DELETE TO delifora_app
USING (
  private.df_has_org_permission(
    private.df_current_neon_user_id(),
    organization_id,
    'enrollments.manage'
  )
);
