/**
 * Shared validation helpers (no form library in Part 0B.2).
 * Server Actions must re-validate all inputs.
 */

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function validateEmail(value: string): string | null {
  const email = value.trim().toLowerCase();
  if (!email) return "Informe o e-mail.";
  if (!EMAIL_RE.test(email)) return "E-mail inválido.";
  if (email.length > 254) return "E-mail muito longo.";
  return null;
}

export function validatePassword(value: string): string | null {
  if (!value) return "Informe a senha.";
  if (value.length < 8) return "A senha deve ter pelo menos 8 caracteres.";
  if (value.length > 128) return "Senha muito longa.";
  return null;
}

export type LoginFields = {
  email: string;
  password: string;
};

export function validateLoginFields(input: LoginFields): {
  errors: Partial<Record<keyof LoginFields, string>>;
  values: LoginFields | null;
} {
  const emailError = validateEmail(input.email);
  const passwordError = validatePassword(input.password);
  const errors: Partial<Record<keyof LoginFields, string>> = {};
  if (emailError) errors.email = emailError;
  if (passwordError) errors.password = passwordError;

  if (Object.keys(errors).length > 0) {
    return { errors, values: null };
  }

  return {
    errors: {},
    values: {
      email: input.email.trim().toLowerCase(),
      password: input.password,
    },
  };
}
