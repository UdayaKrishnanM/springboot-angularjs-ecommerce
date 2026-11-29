import { AbstractControl, FormGroup, ValidationErrors, ValidatorFn } from '@angular/forms';

/** Real email: a@b.co passes, a@b does not. */
export const strictEmail: ValidatorFn = (c: AbstractControl): ValidationErrors | null => {
  const v = (c.value ?? '') as string;
  return !v || /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v) ? null : { email: true };
};

/** At least one letter and one digit, no spaces. */
export const strongPassword: ValidatorFn = (c: AbstractControl): ValidationErrors | null => {
  const v = (c.value ?? '') as string;
  if (!v) return null;
  if (/\s/.test(v)) return { spaces: true };
  return /[A-Za-z]/.test(v) && /\d/.test(v) ? null : { weak: true };
};

/** Group-level validator: two controls must hold the same value. */
export const matchFields = (a: string, b: string): ValidatorFn => (g: AbstractControl) => {
  const x = (g as FormGroup).get(a)?.value;
  const y = (g as FormGroup).get(b)?.value;
  return x === y ? null : { mismatch: true };
};

/** Group-level validator: min price must not exceed max price. */
export const minNotGreaterThanMax: ValidatorFn = (g: AbstractControl) => {
  const min = (g as FormGroup).get('minPrice')?.value;
  const max = (g as FormGroup).get('maxPrice')?.value;
  return min != null && max != null && min > max ? { priceRange: true } : null;
};

/** Show errors once the field was touched or the form was submitted. */
export const showError = (c: AbstractControl | null, submitted: boolean): boolean =>
  !!c && c.invalid && (c.touched || submitted);
