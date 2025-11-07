-- Fix search path for auth_uid function (using CREATE OR REPLACE to avoid dropping)
CREATE OR REPLACE FUNCTION auth_uid() 
RETURNS UUID 
LANGUAGE SQL 
STABLE 
SECURITY DEFINER
SET search_path = public
AS $$ 
  SELECT COALESCE(
    NULLIF(current_setting('request.jwt.claim.sub', true), ''),
    '00000000-0000-0000-0000-000000000000'
  )::UUID 
$$;