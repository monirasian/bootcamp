import { Injectable, inject } from '@angular/core';
import { AppStateService } from '../../core/app-bootcamp.service';
import { LoginCredentials, LoginResult } from './login.model';

@Injectable({ providedIn: 'root' })
export class LoginService {
  private readonly appState = inject(AppStateService);

  login(payload: LoginCredentials): Promise<LoginResult> {
    return this.appState.login(payload.email, payload.password);
  }
}
