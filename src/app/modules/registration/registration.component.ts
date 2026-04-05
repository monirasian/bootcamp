import { Component, computed, inject, signal } from '@angular/core';
import { FormBuilder, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { RegistrationService } from './registration.service';

@Component({
  selector: 'app-register',
  templateUrl: './registration.component.html',
  styleUrl: './registration.component.scss',
  standalone: false
})
export class RegistrationComponent {
  private readonly fb = inject(FormBuilder);
  private readonly router = inject(Router);
  private readonly registrationService = inject(RegistrationService);

  readonly isSubmitting = signal(false);
  readonly errorMessage = signal('');
  readonly emailError = signal('');
  readonly usernameError = signal('');
  readonly avatarError = signal('');
  readonly avatarFile = signal<File | null>(null);
  readonly avatarPreview = signal<string | null>(null);

  readonly form = this.fb.nonNullable.group({
    username: ['', [Validators.required, Validators.minLength(3)]],
    email: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required, Validators.minLength(3)]],
    confirmPassword: ['', [Validators.required]],
    terms: [false, [Validators.requiredTrue]]
  }, {
    validators: [this.registrationService.passwordsMatchValidator()]
  });

  readonly passwordMismatch = computed(
    () => this.form.hasError('passwordMismatch') && this.form.controls.confirmPassword.touched
  );

  clearError(field: 'email' | 'username'): void {
    if (field === 'email') this.emailError.set('');
    if (field === 'username') this.usernameError.set('');
    this.errorMessage.set('');
  }

  onAvatarUpload(event: Event): void {
    const target = event.target as HTMLInputElement;
    const file = target.files?.[0];
    if (!file) return;

    const allowed = ['image/jpeg', 'image/png', 'image/webp'];
    if (!allowed.includes(file.type)) {
      this.avatarError.set('Avatar must be jpg, png, or webp.');
      this.avatarFile.set(null);
      this.avatarPreview.set(null);
      target.value = '';
      return;
    }

    this.avatarError.set('');
    this.avatarFile.set(file);

    const reader = new FileReader();
    reader.onload = () => this.avatarPreview.set(typeof reader.result === 'string' ? reader.result : null);
    reader.readAsDataURL(file);
  }

  async submit(): Promise<void> {
    if (this.form.invalid || this.passwordMismatch() || this.isSubmitting()) {
      this.form.markAllAsTouched();
      return;
    }

    this.isSubmitting.set(true);
    this.errorMessage.set('');
    this.emailError.set('');
    this.usernameError.set('');

    const value = this.form.getRawValue();
    const result = await this.registrationService.register({
      username: value.username,
      email: value.email,
      password: value.password,
      confirmPassword: value.confirmPassword,
      avatar: this.avatarFile() ?? undefined
    });

    this.isSubmitting.set(false);

    if (!result.ok) {
      this.errorMessage.set(result.message);
      this.emailError.set(result.fieldErrors?.email ?? '');
      this.usernameError.set(result.fieldErrors?.username ?? '');
      return;
    }

    this.form.reset({ username: '', email: '', password: '', confirmPassword: '', terms: false });
    this.avatarFile.set(null);
    this.avatarPreview.set(null);
    await this.router.navigateByUrl('/');
  }
}
