import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { apiErrorMessage, apiFieldErrors } from '../../core/api-error';
import { AuthService } from '../../core/auth.service';
import { matchFields, showError, strictEmail, strongPassword } from '../../core/validators';

@Component({
  selector: 'app-register',
  imports: [ReactiveFormsModule, RouterLink],
  template: `
    <section class="card narrow">
      <h1>Create account</h1>
      @if (error()) { <p class="alert error">{{ error() }}</p> }

      <form [formGroup]="form" (ngSubmit)="submit()" novalidate>
        <label>Name
          <input type="text" formControlName="username" autocomplete="name" />
        </label>
        @if (invalid('username')) {
          <small class="err">
            @if (c.username.errors?.['required']) { Name is required. }
            @else if (c.username.errors?.['minlength'] || c.username.errors?.['maxlength']) { Use 3–50 characters. }
            @else if (c.username.errors?.['pattern']) { Name must start with a letter. }
            @else { {{ c.username.errors?.['server'] }} }
          </small>
        }

        <label>Email
          <input type="email" formControlName="email" autocomplete="email" />
        </label>
        @if (invalid('email')) {
          <small class="err">
            @if (c.email.errors?.['required']) { Email is required. }
            @else if (c.email.errors?.['email']) { Enter a valid email like name&#64;example.com. }
            @else { {{ c.email.errors?.['server'] }} }
          </small>
        }

        <label>Password
          <input type="password" formControlName="password" autocomplete="new-password" />
        </label>
        @if (invalid('password')) {
          <small class="err">
            @if (c.password.errors?.['required']) { Password is required. }
            @else if (c.password.errors?.['minlength']) { At least 6 characters. }
            @else if (c.password.errors?.['spaces']) { No spaces allowed. }
            @else if (c.password.errors?.['weak']) { Include at least one letter and one digit. }
            @else { {{ c.password.errors?.['server'] }} }
          </small>
        }

        <label>Confirm password
          <input type="password" formControlName="confirm" autocomplete="new-password" />
        </label>
        @if (form.errors?.['mismatch'] && (c.confirm.touched || submitted)) {
          <small class="err">Passwords do not match.</small>
        }

        <label class="check">
          <input type="checkbox" formControlName="terms" /> I accept the terms
        </label>
        @if (invalid('terms')) { <small class="err">You must accept the terms.</small> }

        <button class="btn" type="submit" [disabled]="busy()">{{ busy() ? 'Creating…' : 'Create account' }}</button>
      </form>

      <p class="muted">Already registered? <a routerLink="/login">Sign in</a></p>
    </section>
  `,
})
export class RegisterComponent {
  private fb = inject(FormBuilder);
  private auth = inject(AuthService);
  private router = inject(Router);

  busy = signal(false);
  error = signal<string | null>(null);
  submitted = false;

  form = this.fb.nonNullable.group(
    {
      username: ['', [Validators.required, Validators.minLength(3), Validators.maxLength(50), Validators.pattern(/^[A-Za-z]/)]],
      email: ['', [Validators.required, strictEmail]],
      password: ['', [Validators.required, Validators.minLength(6), strongPassword]],
      confirm: ['', Validators.required],
      terms: [false, Validators.requiredTrue],
    },
    { validators: matchFields('password', 'confirm') }, // cross-field validator on the group
  );
  c = this.form.controls;

  invalid(name: keyof typeof this.form.controls): boolean {
    return showError(this.form.controls[name], this.submitted);
  }

  submit(): void {
    this.submitted = true;
    this.error.set(null);
    if (this.form.invalid) { this.form.markAllAsTouched(); return; }

    this.busy.set(true);
    const v = this.form.getRawValue();
    const email = v.email.trim().toLowerCase();
    this.auth.register(v.username.trim(), email, v.password).subscribe({
      next: () => this.router.navigate(['/login'], { queryParams: { email } }),
      error: err => {
        this.busy.set(false);
        if (err.status === 409) { this.c.email.setErrors({ server: 'This email is already registered.' }); return; }
        const fields = apiFieldErrors(err);
        if (fields) {
          for (const [name, msg] of Object.entries(fields)) this.form.get(name)?.setErrors({ server: msg });
        }
        this.error.set(apiErrorMessage(err, 'Could not create the account.'));
      },
    });
  }
}
