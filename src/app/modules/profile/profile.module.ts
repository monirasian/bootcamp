import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router';

import { ProfileRoutingModule } from './profile-routing.module';
import { ProfilePageComponent } from './profile.component';

@NgModule({
  declarations: [ProfilePageComponent],
  imports: [CommonModule, ReactiveFormsModule, RouterModule, ProfileRoutingModule]
})
export class ProfileModule {}
