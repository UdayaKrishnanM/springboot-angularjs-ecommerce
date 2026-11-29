import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { apiErrorMessage, apiFieldErrors } from '../../core/api-error';
import { AuthService } from '../../core/auth.service';
import { CartService } from '../../core/cart.service';
import { showError, strictEmail } from '../../core/validators';

@Component({
  selector: 'app-login',
  imports: [ReactiveFormsModule, RouterLink],
  template: `
    <section class="card narrow">
      <h1>Sign in</h1>

      @if (expired) { <p class="alert info">Your session expired. Please sign in again.</p> }
      @if (error()) { <p class="alert error">{{ error() }}</p> }
      @if (deviceMessage()) { <p class="alert info">{{ deviceMessage() }}</p> }

      <form [formGroup]="form" (ngSubmit)="submit()" novalidate>
        <label>Email
          <input type="email" formControlName="email" autocomplete="username" />
        </label>
        @if (invalid('email')) {
          <small class="err">
            @if (form.controls.email.errors?.['required']) { Email is required. }
            @else if (form.controls.email.errors?.['email']) { Enter a valid email like name&#64;example.com. }
            @else if (form.controls.email.errors?.['server']) { {{ form.controls.email.errors?.['server'] }} }
          </small>
        }

        <label>Password
          <input type="password" formControlName="password" autocomplete="current-password" />
        </label>
        @if (invalid('password')) {
          <small class="err">
            @if (form.controls.password.errors?.['required']) { Password is required. }
            @else { {{ form.controls.password.errors?.['server'] }} }
          </small>
        }

        <button class="btn" type="submit" [disabled]="busy()">{{ busy() ? 'Signing in…' : 'Sign in' }}</button>
      </form>

      <p class="muted">New here? <a routerLink="/register">Create an account</a></p>
    </section>
  `,
})
export class LoginComponent {
  private fb = inject(FormBuilder);
  private auth = inject(AuthService);
  private cart = inject(CartService);
  private router = inject(Router);
  private route = inject(ActivatedRoute);

  expired = this.route.snapshot.queryParamMap.has('expired');
  busy = signal(false);
  error = signal<string | null>(null);
  deviceMessage = signal<string | null>(null);
  private submitted = false;

  form = this.fb.nonNullable.group({
    email: [this.route.snapshot.queryParamMap.get('email') ?? '', [Validators.required, strictEmail]],
    password: ['', Validators.required],
  });

  invalid(name: 'email' | 'password'): boolean {
    return showError(this.form.controls[name], this.submitted);
  }

  submit(): void {
    this.submitted = true;
    this.error.set(null);
    if (this.form.invalid) { this.form.markAllAsTouched(); return; }

    this.busy.set(true);
    const { email, password } = this.form.getRawValue();
    this.auth.login(email.trim().toLowerCase(), password).subscribe({
      next: ({ deviceMessage }) => {
        this.cart.clear();
        this.deviceMessage.set(deviceMessage);
        this.router.navigateByUrl(this.safeReturnUrl() ?? this.auth.homeRoute());
      },
      error: err => {
        this.busy.set(false);
        // map backend 400 { fields } onto the matching inputs
        const fields = apiFieldErrors(err);
        if (fields) {
          for (const [name, msg] of Object.entries(fields)) {
            this.form.get(name)?.setErrors({ server: msg });
          }
        }
        this.error.set(err.status === 401 || err.status === 403
          ? 'Invalid email or password.'
          : apiErrorMessage(err, 'Could not sign in.'));
      },
    });
  }

  /** Only allow in-app paths (blocks open-redirect via ?returnUrl=https://evil.com). */
  private safeReturnUrl(): string | null {
    const url = this.route.snapshot.queryParamMap.get('returnUrl');
    return url && url.startsWith('/') && !url.startsWith('//') ? url : null;
  }
}
