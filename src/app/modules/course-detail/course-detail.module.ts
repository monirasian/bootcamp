import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';

import { CourseDetailRoutingModule } from './course-detail-routing.module';
import { CourseDetailPageComponent } from './course-detail.component';

@NgModule({
  declarations: [CourseDetailPageComponent],
  imports: [CommonModule, RouterModule, CourseDetailRoutingModule]
})
export class CourseDetailModule {}
