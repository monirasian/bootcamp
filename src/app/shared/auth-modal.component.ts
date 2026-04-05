import { NgIf } from '@angular/common';
import { Component, HostListener, computed, inject, signal } from '@angular/core';
import { AbstractControl, FormBuilder, ReactiveFormsModule, ValidationErrors, ValidatorFn, Validators } from '@angular/forms';
import { AppStateService } from '../core/app-bootcamp.service';

@Component({
  selector: 'app-auth-modal',
  standalone: true,
  imports: [NgIf, ReactiveFormsModule],
  templateUrl: './auth-modal.component.html',
  styleUrl: './auth-modal.component.scss'
})
export class AuthModalComponent {
  readonly state = inject(AppStateService);
  private fb = inject(FormBuilder);

  readonly errorMessage = signal('');
  readonly avatarPreview = signal<string | null>(null);
  readonly avatarFile = signal<File | null>(null);
  readonly avatarError = signal('');
  readonly usernameApiError = signal('');
  readonly emailApiError = signal('');
  readonly isSubmittingLogin = signal(false);
  readonly isSubmittingSignup = signal(false);
  readonly signupStep = signal(1);

  readonly loginForm = this.fb.nonNullable.group({
    email: ['', [Validators.required, Validators.email, Validators.minLength(3)]],
    password: ['', [Validators.required, Validators.minLength(3)]]
  });

  readonly signupForm = this.fb.nonNullable.group({
    username: ['', [Validators.required, Validators.minLength(3)]],
    email: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required, Validators.minLength(3)]],
    confirmPassword: ['', [Validators.required]],
    terms: [false, [Validators.requiredTrue]]
  }, {
    validators: [this.passwordsMatchValidator()]
  });

  readonly passwordMismatch = computed(
    () => this.signupForm.hasError('passwordMismatch') && this.signupForm.controls.confirmPassword.touched
  );

  openModal(mode: 'login' | 'signup' = 'login'): void {
    if (mode === 'signup') {
      this.toSignup();
      return;
    }
    this.toLogin();
  }

  showLoginModal(): void {
    this.openModal('login');
  }

  showSignupModal(): void {
    this.openModal('signup');
  }

  nextSignupStep(): void {
    const currentStep = this.signupStep();

    if (currentStep === 1) {
      this.signupForm.controls.email.markAsTouched();
      if (this.signupForm.controls.email.invalid) return;
      this.signupStep.set(2);
      return;
    }

    if (currentStep === 2) {
      this.signupForm.controls.password.markAsTouched();
      this.signupForm.controls.confirmPassword.markAsTouched();
      if (this.signupForm.controls.password.invalid || this.signupForm.controls.confirmPassword.invalid || this.passwordMismatch()) {
        return;
      }
      this.signupStep.set(3);
    }
  }

  prevSignupStep(): void {
    const currentStep = this.signupStep();
    if (currentStep > 1) {
      this.signupStep.set(currentStep - 1);
    }
  }

  closeModal(): void {
    this.close();
  }

  onOverlayClick(event: MouseEvent): void {
    if (event.target === event.currentTarget) {
      this.closeModal();
    }
  }

  @HostListener('document:keydown.escape')
  onEscape(): void {
    if (this.state.isAuthModalOpen()) {
      this.closeModal();
    }
  }

  private passwordsMatchValidator(): ValidatorFn {
    return (control: AbstractControl): ValidationErrors | null => {
      const password = control.get('password')?.value;
      const confirmPassword = control.get('confirmPassword')?.value;
      return password && confirmPassword && password !== confirmPassword ? { passwordMismatch: true } : null;
    };
  }

  close(): void {
    this.state.closeAuthModals();
    this.signupStep.set(1);
    this.clearSignupErrors();
    this.errorMessage.set('');
  }

  toSignup(): void {
    this.signupStep.set(1);
    this.clearSignupErrors();
    this.errorMessage.set('');
    this.state.openSignup();
  }

  toLogin(): void {
    this.clearSignupErrors();
    this.errorMessage.set('');
    this.state.openLogin();
  }

  clearSignupFieldError(field: 'username' | 'email'): void {
    if (field === 'username') this.usernameApiError.set('');
    if (field === 'email') this.emailApiError.set('');
    this.errorMessage.set('');
  }

  private clearSignupErrors(): void {
    this.avatarError.set('');
    this.usernameApiError.set('');
    this.emailApiError.set('');
  }

  private applySignupApiErrors(
    message: string,
    fieldErrors?: {
      email?: string;
      username?: string;
    }
  ): void {
    const normalizedMessage = message.toLowerCase();
    const emailError = fieldErrors?.email ?? (normalizedMessage.includes('email') ? message : '');
    const usernameError = fieldErrors?.username ?? (normalizedMessage.includes('username') ? message : '');

    if (usernameError) {
      this.usernameApiError.set(usernameError);
      this.signupForm.controls.username.markAsTouched();
      this.signupStep.set(3);
    }

    if (emailError) {
      this.emailApiError.set(emailError);
      this.signupForm.controls.email.markAsTouched();
      this.signupStep.set(1);
    }

    this.errorMessage.set(message);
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
    reader.onload = () => {
      const result = reader.result;
      this.avatarPreview.set(typeof result === 'string' ? result : null);
    };
    reader.readAsDataURL(file);
  }

  async login(): Promise<void> {
    if (this.loginForm.invalid) {
      this.loginForm.markAllAsTouched();
      return;
    }

    this.isSubmittingLogin.set(true);
    const result = await this.state.login(this.loginForm.controls.email.value, this.loginForm.controls.password.value);
    this.isSubmittingLogin.set(false);

    this.errorMessage.set(result.ok ? '' : result.message);
    if (result.ok) this.loginForm.reset();
  }

  async signup(): Promise<void> {
    if (this.isSubmittingSignup()) return;

    this.clearSignupErrors();
    this.errorMessage.set('');

    if (
      this.signupForm.invalid ||
      this.passwordMismatch()
    ) {
      this.signupForm.markAllAsTouched();
      return;
    }

    this.isSubmittingSignup.set(true);
    const result = await this.state.register({
      username: this.signupForm.controls.username.value,
      email: this.signupForm.controls.email.value,
      password: this.signupForm.controls.password.value,
      confirmPassword: this.signupForm.controls.confirmPassword.value,
      avatar: this.avatarFile() ?? undefined
    });
    this.isSubmittingSignup.set(false);

    if (result.ok) {
      this.signupForm.reset();
      this.avatarFile.set(null);
      this.avatarPreview.set(null);
      this.signupStep.set(1);
      this.errorMessage.set('');
    } else {
      this.applySignupApiErrors(result.message, result.fieldErrors);
    }
  }
}
