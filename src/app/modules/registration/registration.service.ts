import { Injectable, inject } from '@angular/core';
import { AbstractControl, ValidationErrors, ValidatorFn } from '@angular/forms';
import { AppStateService } from '../../core/app-bootcamp.service';
import { RegistrationPayload, RegistrationResult } from './registration.model';

@Injectable({ providedIn: 'root' })
export class RegistrationService {
  private readonly appState = inject(AppStateService);

  register(payload: RegistrationPayload): Promise<RegistrationResult> {
    return this.appState.register(payload);
  }

  passwordsMatchValidator(): ValidatorFn {
    return (control: AbstractControl): ValidationErrors | null => {
      const password = control.get('password')?.value;
      const confirmPassword = control.get('confirmPassword')?.value;
      return password && confirmPassword && password !== confirmPassword
        ? { passwordMismatch: true }
        : null;
    };
  }
}
