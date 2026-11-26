export const MIN_PASSWORD_LENGTH = 12;
export const MAX_PASSWORD_LENGTH = 128;

export type PasswordValues = {
  currentPassword: string;
  newPassword: string;
  confirmPassword: string;
};
export type PasswordField = keyof PasswordValues;
export type PasswordErrors = Partial<Record<PasswordField, string>>;

export function validatePasswordChange(values: PasswordValues): PasswordErrors {
  const errors: PasswordErrors = {};
  if (!values.currentPassword.trim()) errors.currentPassword = "Enter your current password.";
  const length = Array.from(values.newPassword).length;
  if (!values.newPassword.trim()) {
    errors.newPassword = "Enter a new password.";
  } else if (length < MIN_PASSWORD_LENGTH) {
    errors.newPassword = `Use at least ${MIN_PASSWORD_LENGTH} characters for your new password.`;
  } else if (length > MAX_PASSWORD_LENGTH) {
    errors.newPassword = `Use no more than ${MAX_PASSWORD_LENGTH} characters.`;
  } else if (values.newPassword === values.currentPassword) {
    errors.newPassword = "Choose a password different from your current password.";
  }
  if (!values.confirmPassword) {
    errors.confirmPassword = "Confirm your new password.";
  } else if (values.newPassword !== values.confirmPassword) {
    errors.confirmPassword = "The new passwords do not match.";
  }
  return errors;
}
