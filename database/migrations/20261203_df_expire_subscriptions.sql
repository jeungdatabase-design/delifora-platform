-- Expire trial and paid subscriptions whose end timestamps have passed.
-- Safe to execute repeatedly; only current trial/active rows are updated.
CREATE OR REPLACE FUNCTION private.df_expire_subscriptions()
RETURNS TABLE(expired_trials bigint, expired_active bigint)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'pg_catalog', 'public', 'private'
AS $function$
DECLARE
  v_trials bigint := 0;
  v_active bigint := 0;
BEGIN
  UPDATE public.df_subscriptions
  SET status = 'expired', updated_at = now()
  WHERE status = 'trial'
    AND trial_ends_at IS NOT NULL
    AND trial_ends_at <= now();
  GET DIAGNOSTICS v_trials = ROW_COUNT;

  UPDATE public.df_subscriptions
  SET status = 'expired', updated_at = now()
  WHERE status = 'active'
    AND ends_at IS NOT NULL
    AND ends_at <= now();
  GET DIAGNOSTICS v_active = ROW_COUNT;

  RETURN QUERY SELECT v_trials, v_active;
END;
$function$;

REVOKE ALL ON FUNCTION private.df_expire_subscriptions() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION private.df_expire_subscriptions() TO delifora_app;
