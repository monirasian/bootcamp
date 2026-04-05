import { Component, HostListener, computed, effect, inject, signal } from '@angular/core';
import { Router, RouterLink, RouterLinkActive } from '@angular/router';
import { NgIf } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { AppStateService } from '../core/app-bootcamp.service';

@Component({
  selector: 'app-navbar',
  standalone: true,
  imports: [RouterLink, RouterLinkActive, NgIf, ReactiveFormsModule],
  templateUrl: './navbar.component.html',
  styleUrl: './navbar.component.scss'
})
export class NavbarComponent {
  readonly state = inject(AppStateService);
  private fb = inject(FormBuilder);
  private router = inject(Router);

  readonly isProfileModalOpen = signal(false);
  readonly avatarPreview = signal<string | null>(null);
  readonly avatarFile = signal<File | null>(null);
  readonly profileSaveResult = signal<{ ok: boolean; message: string } | null>(null);

  readonly profileForm = this.fb.nonNullable.group({
    fullName: ['', [Validators.required, Validators.minLength(3), Validators.maxLength(50)]],
    mobileNumber: ['', [Validators.required, Validators.pattern(/^5\d{8}$|^5\d{2}\s\d{3}\s\d{3}$/)]],
    age: [16, [Validators.required, Validators.min(16), Validators.max(120)]]
  });

  constructor() {
    effect(() => {
      if (!this.state.showProfileModal()) return;
      this.state.showProfileModal.set(false);
      this.openProfileModal();
    });
  }

  readonly initials = computed(() => {
    const user = this.state.currentUser();
    const displayName = user?.profile.fullName || user?.username || 'Guest Student';
    const parts = displayName
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2);
    return parts.map((part) => part[0]?.toUpperCase() ?? '').join('') || 'GS';
  });

  openLogin(): void {
    this.state.openLogin();
  }

  openSignup(): void {
    this.state.openSignup();
  }

  openEnrollments(): void {
    if (!this.state.isAuthorized()) {
      this.state.openLogin();
      return;
    }
    this.state.showEnrollSidebar.set(true);
  }

  logout(): void {
    this.state.logout();
  }

  openProfileModal(): void {
    const user = this.state.currentUser();
    if (!user) {
      this.state.openLogin();
      return;
    }

    this.patchProfileFormFromUser(user);
    this.profileForm.markAsPristine();
    this.profileForm.markAsUntouched();
    this.avatarPreview.set(null);
    this.avatarFile.set(null);
    this.profileSaveResult.set(null);
    this.isProfileModalOpen.set(true);
    void this.refreshProfileFromDb();
  }

  private patchProfileFormFromUser(user: NonNullable<ReturnType<AppStateService['currentUser']>>): void {
    this.profileForm.patchValue({
      fullName: user.profile.fullName,
      mobileNumber: user.profile.mobileNumber,
      age: user.profile.age ?? 16
    });
  }

  private async refreshProfileFromDb(): Promise<void> {
    const user = await this.state.refreshCurrentUser();
    if (!user) return;
    this.patchProfileFormFromUser(user);
  }

  closeProfileModal(): void {
    this.isProfileModalOpen.set(false);
  }

  onProfileOverlayClick(event: MouseEvent): void {
    if (event.target === event.currentTarget) {
      this.closeProfileModal();
    }
  }

  async saveProfile(): Promise<void> {
    if (this.profileForm.invalid) {
      this.profileForm.markAllAsTouched();
      return;
    }

    const mobileNumber = this.profileForm.controls.mobileNumber.value.replace(/\s+/g, '');
    const result = await this.state.updateProfile({
      fullName: this.profileForm.controls.fullName.value,
      mobileNumber,
      age: Number(this.profileForm.controls.age.value),
      avatar: this.avatarFile() ?? undefined
    });

    this.profileSaveResult.set(result);
    if (result.ok) {
      this.avatarFile.set(null);
      // Show success message briefly, then close modal and go to dashboard.
      setTimeout(() => {
        this.closeProfileModal();
        this.router.navigateByUrl('/');
      }, 1500);
    }
  }

  onAvatarUpload(event: Event): void {
    const target = event.target as HTMLInputElement;
    const file = target.files?.[0];
    if (!file) return;

    const allowed = ['image/jpeg', 'image/png', 'image/webp'];
    if (!allowed.includes(file.type)) {
      target.value = '';
      return;
    }

    this.avatarFile.set(file);
    const reader = new FileReader();
    reader.onload = () => {
      this.avatarPreview.set(typeof reader.result === 'string' ? reader.result : null);
    };
    reader.readAsDataURL(file);
  }

  @HostListener('document:keydown.escape')
  onEscape(): void {
    if (this.isProfileModalOpen()) {
      this.closeProfileModal();
    }
  }
}
