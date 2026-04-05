import { NgFor, NgIf } from '@angular/common';
import { Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AppStateService } from '../core/app-bootcamp.service';
import { Course, Enrollment, SessionType } from '../core/bootcamp.models';

interface EnrolledItem {
  enrollment: Enrollment;
  course: Course;
}

@Component({
  selector: 'app-enrolled-sidebar',
  standalone: true,
  imports: [NgIf, NgFor, RouterLink],
  templateUrl: './enrolled-sidebar.component.html',
  styleUrl: './enrolled-sidebar.component.scss'
})
export class EnrolledSidebarComponent {
  readonly state = inject(AppStateService);
  readonly items = computed(() => this.state.enrolledCourses());

  getCourseRating(course: Course): string {
    return (Math.max(1, course.popularity) / 20).toFixed(1);
  }

  getScheduleLabel(item: EnrolledItem): string {
    const schedule = item.course.schedules.find((entry) => String(entry.dbId ?? entry.id) === item.enrollment.weeklyScheduleId);
    return schedule?.label ?? 'Schedule not selected';
  }

  getTimeLabel(item: EnrolledItem): string {
    const timeSlot = this.getTimeSlot(item);
    return timeSlot?.label ?? 'Time not selected';
  }

  getLocationLabel(item: EnrolledItem): string {
    const timeSlot = this.getTimeSlot(item);
    const session = timeSlot?.sessionTypes.find((entry) => entry.type === item.enrollment.sessionType);
    if (!session) return 'Location not selected';
    if (item.enrollment.sessionType === 'Online') return 'Online';
    return session.location ?? 'Location not specified';
  }

  getSessionTypeLabel(type: SessionType['type']): string {
    return type;
  }

  getProgressWidth(progress: number): string {
    const clamped = Math.max(0, Math.min(100, progress));
    return `${clamped}%`;
  }

  close(): void {
    this.state.showEnrollSidebar.set(false);
  }

  private getTimeSlot(item: EnrolledItem) {
    const schedule = item.course.schedules.find((entry) => String(entry.dbId ?? entry.id) === item.enrollment.weeklyScheduleId);
    return schedule?.timeSlots.find((entry) => String(entry.dbId ?? entry.id) === item.enrollment.timeSlotId);
  }
}
