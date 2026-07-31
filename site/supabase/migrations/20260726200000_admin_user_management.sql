-- Block 7: admin user management (roles + email on profiles).
-- Role changes go through SECURITY DEFINER RPC gated by can_manage_users().
-- No client UPDATE policy on profiles (self-promote remains impossible).

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS email text;

COMMENT ON COLUMN public.profiles.email IS
  'Cached Auth email for admin user list. Source of truth remains auth.users.';

UPDATE public.profiles p
SET email = u.email
FROM auth.users u
WHERE p.id = u.id
  AND (p.email IS DISTINCT FROM u.email);

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, role, email)
  VALUES (NEW.id, 'user', NEW.email)
  ON CONFLICT (id) DO UPDATE
    SET email = EXCLUDED.email;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.sync_profile_email_from_auth()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  UPDATE public.profiles
  SET email = NEW.email
  WHERE id = NEW.id;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_email_updated ON auth.users;
CREATE TRIGGER on_auth_user_email_updated
  AFTER UPDATE OF email ON auth.users
  FOR EACH ROW
  WHEN (OLD.email IS DISTINCT FROM NEW.email)
  EXECUTE FUNCTION public.sync_profile_email_from_auth();

CREATE OR REPLACE FUNCTION public.admin_set_profile_role(
  p_user_id uuid,
  p_role public.user_role
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  existing_role public.user_role;
  admin_count integer;
BEGIN
  IF NOT public.can_manage_users() THEN
    RETURN jsonb_build_object(
      'ok', false,
      'code', 'FORBIDDEN',
      'message', 'Somente administradores podem alterar papéis.'
    );
  END IF;

  IF p_user_id IS NULL THEN
    RETURN jsonb_build_object(
      'ok', false,
      'code', 'VALIDATION',
      'message', 'Usuário inválido.'
    );
  END IF;

  IF p_role IS NULL OR p_role NOT IN (
    'user'::public.user_role,
    'editor'::public.user_role,
    'admin'::public.user_role
  ) THEN
    RETURN jsonb_build_object(
      'ok', false,
      'code', 'VALIDATION',
      'message', 'Papel inválido.'
    );
  END IF;

  SELECT p.role INTO existing_role
  FROM public.profiles p
  WHERE p.id = p_user_id
  FOR UPDATE;

  IF existing_role IS NULL THEN
    RETURN jsonb_build_object(
      'ok', false,
      'code', 'NOT_FOUND',
      'message', 'Usuário não encontrado.'
    );
  END IF;

  IF existing_role = p_role THEN
    RETURN jsonb_build_object(
      'ok', true,
      'code', 'UNCHANGED',
      'message', 'Papel já estava definido assim.',
      'role', p_role::text
    );
  END IF;

  IF existing_role = 'admin'::public.user_role
     AND p_role <> 'admin'::public.user_role THEN
    SELECT count(*)::integer INTO admin_count
    FROM public.profiles
    WHERE role = 'admin'::public.user_role;

    IF admin_count <= 1 THEN
      RETURN jsonb_build_object(
        'ok', false,
        'code', 'LAST_ADMIN',
        'message', 'Não é possível remover o último administrador.'
      );
    END IF;
  END IF;

  UPDATE public.profiles
  SET role = p_role
  WHERE id = p_user_id;

  RETURN jsonb_build_object(
    'ok', true,
    'code', 'UPDATED',
    'message', 'Papel atualizado.',
    'role', p_role::text
  );
END;
$$;

COMMENT ON FUNCTION public.admin_set_profile_role(uuid, public.user_role) IS
  'Admin-only role change. Blocks demoting the last remaining admin.';

REVOKE ALL ON FUNCTION public.admin_set_profile_role(uuid, public.user_role) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.admin_set_profile_role(uuid, public.user_role)
  TO authenticated;

COMMENT ON FUNCTION public.can_manage_users() IS
  'Returns true only for the current admin. Used by Block 7 user management and admin-only surfaces.';
