import { Component, inject, signal } from '@angular/core';
import { FormBuilder, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { AppStateService } from '../../core/app-bootcamp.service';

@Component({
  selector: 'app-profile-page',
  standalone: false,
  templateUrl: './profile.component.html',
  styleUrl: './profile.component.scss'
})
export class ProfilePageComponent {
  readonly state = inject(AppStateService);
  private fb = inject(FormBuilder);
  private router = inject(Router);

  readonly avatarPreview = signal<string | null>(null);
  readonly avatarFile = signal<File | null>(null);

  readonly form = this.fb.nonNullable.group({
    fullName: ['', [Validators.required, Validators.minLength(3), Validators.maxLength(50)]],
    mobileNumber: [
      '',
      [Validators.required, Validators.pattern(/^5\d{8}$|^5\d{2}\s\d{3}\s\d{3}$/)]
    ],
    age: [16, [Validators.required, Validators.min(16), Validators.max(120)]]
  });

  constructor() {
    if (!this.state.currentUser()) {
      this.state.openLogin();
      this.router.navigateByUrl('/');
      return;
    }

    this.patchFormFromUser();
    void this.loadProfileFromDb();
  }

  private patchFormFromUser(): void {
    const user = this.state.currentUser();
    if (!user) return;

    this.form.patchValue({
      fullName: user.profile.fullName,
      mobileNumber: user.profile.mobileNumber,
      age: user.profile.age ?? 16
    });
  }

  private async loadProfileFromDb(): Promise<void> {
    const user = await this.state.refreshCurrentUser();
    if (!user) return;
    this.patchFormFromUser();
  }

  async save(): Promise<void> {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const mobileNumber = this.form.controls.mobileNumber.value.replace(/\s+/g, '');
    const result = await this.state.updateProfile({
      fullName: this.form.controls.fullName.value,
      mobileNumber,
      age: Number(this.form.controls.age.value),
      avatar: this.avatarFile() ?? undefined
    });
    alert(result.message);
    if (result.ok) this.router.navigateByUrl('/');
  }

  onAvatarUpload(event: Event): void {
    const file = (event.target as HTMLInputElement).files?.[0];
    if (!file) return;
    this.avatarFile.set(file);
    const reader = new FileReader();
    reader.onload = () => this.avatarPreview.set(reader.result as string);
    reader.readAsDataURL(file);
  }

  initials(name: string, fallback: string): string {
    const source = name.trim() || fallback.trim();
    const parts = source.split(/\s+/).filter(Boolean).slice(0, 2);
    return parts.map((part) => part[0]?.toUpperCase() ?? '').join('') || 'RB';
  }
}
