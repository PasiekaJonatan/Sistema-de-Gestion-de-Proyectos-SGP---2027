export interface PasswordValidationResult {
  valid: boolean
  errors: string[]
  checks: {
    minLength: boolean
    hasUppercase: boolean
    hasLowercase: boolean
    hasNumber: boolean
  }
}

export function validatePassword(password: string): PasswordValidationResult {
  const checks = {
    minLength: password.length >= 8,
    hasUppercase: /[A-Z]/.test(password),
    hasLowercase: /[a-z]/.test(password),
    hasNumber: /[0-9]/.test(password),
  }

  const errors: string[] = []

  if (!checks.minLength) {
    errors.push('Debe tener al menos 8 caracteres')
  }
  if (!checks.hasUppercase) {
    errors.push('Debe incluir al menos una mayúscula')
  }
  if (!checks.hasLowercase) {
    errors.push('Debe incluir al menos una minúscula')
  }
  if (!checks.hasNumber) {
    errors.push('Debe incluir al menos un número')
  }

  return {
    valid: errors.length === 0,
    errors,
    checks,
  }
}

export function validatePasswordChange(
  currentPassword: string,
  newPassword: string,
  confirmPassword: string
): { valid: boolean; error: string | null } {
  // Validar que la nueva contraseña no sea igual a la actual
  if (newPassword === currentPassword) {
    return { valid: false, error: 'La nueva contraseña debe ser diferente a la actual' }
  }

  // Validar que la confirmación coincida
  if (newPassword !== confirmPassword) {
    return { valid: false, error: 'Las contraseñas no coinciden' }
  }

  // Validar requisitos de la nueva contraseña
  const validation = validatePassword(newPassword)
  if (!validation.valid) {
    return { valid: false, error: validation.errors[0] }
  }

  return { valid: true, error: null }
}
