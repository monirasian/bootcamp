import { Component, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { NavbarComponent } from './shared/navbar.component';
import { AuthModalComponent } from './shared/auth-modal.component';
import { EnrolledSidebarComponent } from './shared/enrolled-sidebar.component';
import { AppStateService } from './core/app-bootcamp.service';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, NavbarComponent, AuthModalComponent, EnrolledSidebarComponent],
  templateUrl: './app.html',
  styleUrl: './app.scss'
})
export class App {
  readonly state = inject(AppStateService);
}
