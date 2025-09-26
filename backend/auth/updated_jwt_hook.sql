-- Updated Custom Access Token Hook for User Profiles
-- This script updates the JWT claims to include username, team, and department
-- Run this in your Supabase SQL Editor after adding the new columns to user_profile table

-- Create or replace the custom access token hook function
CREATE OR REPLACE FUNCTION public.custom_access_token_hook(event jsonb)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
AS $$
DECLARE
  claims jsonb;
  user_role public.app_role;
  user_username text;
  user_team text;
  user_department text;
BEGIN
  -- Fetch user profile data from user_profiles table (renamed from user_roles)
  SELECT role, username, team, department 
  INTO user_role, user_username, user_team, user_department 
  FROM public.user_profiles
  WHERE user_id = (event->>'user_id')::uuid;

  claims := event->'claims';

  -- Set the role claim
  IF user_role IS NOT NULL THEN
    claims := jsonb_set(claims, '{user_role}', to_jsonb(user_role));
  ELSE
    claims := jsonb_set(claims, '{user_role}', 'null');
  END IF;

  -- Set the username claim
  IF user_username IS NOT NULL THEN
    claims := jsonb_set(claims, '{username}', to_jsonb(user_username));
  ELSE
    claims := jsonb_set(claims, '{username}', 'null');
  END IF;

  -- Set the team claim
  IF user_team IS NOT NULL THEN
    claims := jsonb_set(claims, '{team}', to_jsonb(user_team));
  ELSE
    claims := jsonb_set(claims, '{team}', 'null');
  END IF;

  -- Set the department claim
  IF user_department IS NOT NULL THEN
    claims := jsonb_set(claims, '{department}', to_jsonb(user_department));
  ELSE
    claims := jsonb_set(claims, '{department}', 'null');
  END IF;

  -- Update the 'claims' object in the original event
  event := jsonb_set(event, '{claims}', claims);

  RETURN event;
END;
$$;

-- Grant necessary permissions
GRANT USAGE ON SCHEMA public TO supabase_auth_admin;
GRANT EXECUTE ON FUNCTION public.custom_access_token_hook TO supabase_auth_admin;
GRANT ALL ON TABLE public.user_profiles TO supabase_auth_admin;

-- Revoke public access
REVOKE ALL ON TABLE public.user_profiles FROM authenticated, anon, public;

-- Create policy for auth admin to read user profiles
CREATE POLICY "Allow auth admin to read user profiles" ON public.user_profiles
  AS PERMISSIVE FOR SELECT
  TO supabase_auth_admin
  USING (true);

-- Drop the old policy if it exists (from user_roles table)
DROP POLICY IF EXISTS "Allow auth admin to read user roles" ON public.user_roles;