"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { CheckCircle2, Eye, EyeOff, Info, LoaderCircle, ShieldCheck, TriangleAlert } from "lucide-react";
import { MAX_PASSWORD_LENGTH, MIN_PASSWORD_LENGTH, validatePasswordChange, type PasswordErrors, type PasswordField, type PasswordValues } from "./password-validation";
import styles from "./account-security.module.css";

const emptyValues: PasswordValues = { currentPassword: "", newPassword: "", confirmPassword: "" };
const hiddenFields = { currentPassword: false, newPassword: false, confirmPassword: false };
const fields: { name: PasswordField; label: string; autoComplete: string }[] = [
  { name: "currentPassword", label: "Current password", autoComplete: "current-password" },
  { name: "newPassword", label: "New password", autoComplete: "new-password" },
  { name: "confirmPassword", label: "Confirm new password", autoComplete: "new-password" },
];

export default function AccountSecurity() {
  const [values, setValues] = useState<PasswordValues>({ ...emptyValues });
  const [visible, setVisible] = useState({ ...hiddenFields });
  const [errors, setErrors] = useState<PasswordErrors>({});
  const [submitting, setSubmitting] = useState(false);
  const [notice, setNotice] = useState<"error" | "success" | null>(null);
  const timerRef = useRef<number | null>(null);
  const inputRefs = useRef<Partial<Record<PasswordField, HTMLInputElement | null>>>({});

  useEffect(() => () => {
    if (timerRef.current !== null) window.clearTimeout(timerRef.current);
  }, []);

  function clearForm() {
    setValues({ ...emptyValues });
    setVisible({ ...hiddenFields });
    setErrors({});
    setNotice(null);
  }

  function changeValue(field: PasswordField, value: string) {
    setValues(current => ({ ...current, [field]: value }));
    setErrors(current => ({ ...current, [field]: undefined, ...(field === "newPassword" ? { confirmPassword: undefined } : {}) }));
    setNotice(null);
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;
    const nextErrors = validatePasswordChange(values);
    setErrors(nextErrors);
    const firstError = fields.find(field => nextErrors[field.name]);
    if (firstError) {
      setNotice("error");
      inputRefs.current[firstError.name]?.focus();
      return;
    }
    setNotice(null);
    setSubmitting(true);
    // This is an explicitly labeled preview. Passwords never leave this form.
    timerRef.current = window.setTimeout(() => {
      timerRef.current = null;
      setValues({ ...emptyValues });
      setVisible({ ...hiddenFields });
      setSubmitting(false);
      setNotice("success");
    }, 900);
  }

  return <section className={styles.settings} aria-labelledby="password-security-title">
    <section className={styles.card} aria-labelledby="password-security-title">
      <div className={styles.intro}>
        <span className={styles.shield}><ShieldCheck size={29} aria-hidden="true" /></span>
        <h2 id="password-security-title">Password &amp; security</h2>
        <p>Choose a strong, unique password to help protect your account.</p>
        <div className={styles.previewNotice} id="password-preview-note"><Info size={18} aria-hidden="true" /><div><strong>Preview mode</strong><p>This form checks your entries but does not change a real account password.</p></div></div>
      </div>
      <form className={styles.form} onSubmit={submit} noValidate aria-describedby="password-preview-note" aria-busy={submitting}>
        <fieldset disabled={submitting} className={styles.fields}>
          <legend className={styles.srOnly}>Change your password</legend>
          {fields.map(field => {
            const errorId = `security-${field.name}-error`;
            const inputId = `security-${field.name}`;
            const describedBy = [field.name === "newPassword" ? "new-password-requirements" : "", errors[field.name] ? errorId : ""].filter(Boolean).join(" ") || undefined;
            return <div className={styles.field} key={field.name}>
              <label htmlFor={inputId}>{field.label}</label>
              <div className={`${styles.inputWrap} ${errors[field.name] ? styles.invalid : ""}`}>
                <input ref={element => { inputRefs.current[field.name] = element; }} id={inputId} name={field.name} type={visible[field.name] ? "text" : "password"} value={values[field.name]} autoComplete={field.autoComplete} autoCapitalize="none" spellCheck={false} maxLength={256} required aria-invalid={Boolean(errors[field.name])} aria-describedby={describedBy} onChange={event => changeValue(field.name, event.target.value)} />
                <button type="button" className={styles.visibilityToggle} aria-label={`${visible[field.name] ? "Hide" : "Show"} ${field.label.toLowerCase()}`} aria-controls={inputId} aria-pressed={visible[field.name]} onClick={() => setVisible(current => ({ ...current, [field.name]: !current[field.name] }))}>{visible[field.name] ? <EyeOff size={20} aria-hidden="true" /> : <Eye size={20} aria-hidden="true" />}</button>
              </div>
              {field.name === "newPassword" && <p className={styles.hint} id="new-password-requirements">Use {MIN_PASSWORD_LENGTH}–{MAX_PASSWORD_LENGTH} characters. Spaces and symbols are welcome.</p>}
              {errors[field.name] && <p className={styles.fieldError} id={errorId}>{errors[field.name]}</p>}
            </div>;
          })}
          <div className={styles.actions}><button className={styles.submitButton} type="submit">{submitting && <LoaderCircle className={styles.spinner} size={18} aria-hidden="true" />}{submitting ? "Checking…" : "Update password"}</button><button className={styles.cancelButton} type="button" onClick={clearForm}>Cancel</button></div>
        </fieldset>
        {notice === "error" && <div className={`${styles.feedback} ${styles.errorFeedback}`} role="alert"><TriangleAlert size={19} aria-hidden="true" /><p>Please correct the highlighted fields and try again.</p></div>}
        {notice === "success" && <div className={`${styles.feedback} ${styles.successFeedback}`} role="status"><CheckCircle2 size={20} aria-hidden="true" /><p>Preview completed successfully. Your entries were validated; no account password was changed.</p></div>}
      </form>
    </section>
  </section>;
}
