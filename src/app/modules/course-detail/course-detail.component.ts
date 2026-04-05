import { Component, computed, inject, signal } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { AppStateService } from '../../core/app-bootcamp.service';
import { Course, SessionType, TimeSlot, WeeklySchedule } from '../../core/bootcamp.models';

@Component({
  selector: 'app-course-detail-page',
  standalone: false,
  templateUrl: './course-detail.component.html',
  styleUrl: './course-detail.component.scss'
})
export class CourseDetailPageComponent {
  readonly state = inject(AppStateService);
  private route = inject(ActivatedRoute);

  readonly course = signal<Course | null>(null);
  readonly selectedSchedule = signal<WeeklySchedule | null>(null);
  readonly selectedTimeSlot = signal<TimeSlot | null>(null);
  readonly selectedSessionType = signal<SessionType | null>(null);
  readonly scheduleLoading = signal(false);
  readonly scheduleLoadError = signal<string | null>(null);
  readonly sessionLoading = signal(false);
  readonly sessionLoadError = signal<string | null>(null);
  readonly showConflictModal = signal(false);
  readonly conflictText = signal('');
  readonly enrollNotice = signal<string | null>(null);
  readonly topNotice = signal<string | null>(null);
  readonly showRatingPrompt = signal(true);
  readonly selectedRating = signal(0);
  readonly reviewSubmitting = signal(false);
  readonly reviewMessage = signal<string | null>(null);
  readonly reviewSubmitted = signal(false);
  readonly showCompletionModal = signal(false);
  readonly completionMessage = signal('');

  readonly enrollment = computed(() => {
    const course = this.course();
    if (!course) return undefined;
    return this.state.findEnrollment(course.id);
  });

  readonly totalPrice = computed(() => {
    const course = this.course();
    if (!course) return 0;
    return course.basePrice + (this.selectedSessionType()?.modifier ?? 0);
  });

  readonly canSubmitEnrollment = computed(
    () => !!(this.selectedSchedule() && this.selectedTimeSlot() && this.selectedSessionType())
  );

  constructor() {
    const id = this.route.snapshot.paramMap.get('id') ?? this.route.parent?.snapshot.paramMap.get('id');
    if (!id) return;
    void this.loadCourse(id);
  }

  private async loadCourse(id: string): Promise<void> {
    const apiCourse = await this.state.fetchCourseById(id);
    const fallback = this.state.getCourseById(id) ?? null;
    this.course.set(apiCourse ?? fallback);
    this.reviewSubmitted.set(this.hasSubmittedReview(id));
  }

  async onScheduleChange(scheduleId: string): Promise<void> {
    const course = this.course();
    const next = course?.schedules.find((item) => item.id === scheduleId) ?? null;
    this.selectedSchedule.set(next);
    this.selectedTimeSlot.set(null);
    this.selectedSessionType.set(null);
    this.scheduleLoadError.set(null);
    this.sessionLoadError.set(null);

    if (!course || !next) {
      return;
    }

    this.scheduleLoading.set(true);

    try {
      const scheduleApiId = String(next.dbId ?? next.id);
      const timeSlots = await this.state.fetchTimeSlotsForSchedule(course.id, scheduleApiId);

      const updatedCourse = this.course.update((current) => {
        if (!current) return current;

        const schedules = current.schedules.map((item) =>
          item.id === next.id
            ? {
                ...item,
                timeSlots
              }
            : item
        );

        return {
          ...current,
          schedules
        };
      });

      const latestCourse = this.course();
      if (latestCourse) {
        this.state.upsertCourse(latestCourse);
      }

      const refreshedSchedule = this.course()?.schedules.find((item) => item.id === next.id) ?? {
        ...next,
        timeSlots
      };

      this.selectedSchedule.set(refreshedSchedule);
      if (!timeSlots.length) {
        this.scheduleLoadError.set('No time slots are available for the selected weekday combination.');
      }
    } catch {
      this.scheduleLoadError.set('Failed to load time slots for the selected weekday combination.');
    } finally {
      this.scheduleLoading.set(false);
    }
  }

  async onTimeSlotChange(slotId: string): Promise<void> {
    const course = this.course();
    const schedule = this.selectedSchedule();
    const slot = schedule?.timeSlots.find((item) => item.id === slotId) ?? null;
    this.selectedTimeSlot.set(slot);
    this.selectedSessionType.set(null);
    this.sessionLoadError.set(null);

    if (!course || !schedule || !slot) {
      return;
    }

    this.sessionLoading.set(true);

    try {
      const scheduleApiId = String(schedule.dbId ?? schedule.id);
      const slotApiId = String(slot.dbId ?? slot.id);
      const sessionTypes = await this.state.fetchSessionTypesForTimeSlot(course.id, scheduleApiId, slotApiId);

      this.course.update((current) => {
        if (!current) return current;

        return {
          ...current,
          schedules: current.schedules.map((scheduleItem) =>
            scheduleItem.id !== schedule.id
              ? scheduleItem
              : {
                  ...scheduleItem,
                  timeSlots: scheduleItem.timeSlots.map((slotItem) =>
                    slotItem.id !== slot.id
                      ? slotItem
                      : {
                          ...slotItem,
                          sessionTypes
                        }
                  )
                }
          )
        };
      });

      const latestCourse = this.course();
      if (latestCourse) {
        this.state.upsertCourse(latestCourse);
      }

      const refreshedSchedule = this.course()?.schedules.find((item) => item.id === schedule.id) ?? schedule;
      const refreshedSlot = refreshedSchedule.timeSlots.find((item) => item.id === slot.id) ?? {
        ...slot,
        sessionTypes
      };

      this.selectedSchedule.set(refreshedSchedule);
      this.selectedTimeSlot.set(refreshedSlot);

      if (!sessionTypes.length) {
        this.sessionLoadError.set('No session types are available for the selected time slot.');
      }
    } catch {
      this.sessionLoadError.set('Failed to load session types for the selected time slot.');
    } finally {
      this.sessionLoading.set(false);
    }
  }

  onSessionTypeChange(type: SessionType): void {
    if (type.seats === 0) return;
    this.selectedSessionType.set(type);
  }

  async enroll(force = false): Promise<void> {
    const course = this.course();
    if (!course) return;

    this.enrollNotice.set(null);
    this.topNotice.set(null);

    if (!this.state.isAuthorized()) {
      this.state.openLogin();
      return;
    }

    if (!this.state.isProfileComplete()) {
      this.enrollNotice.set('Please complete your profile to enroll in courses');
      this.state.showProfileModal.set(true);
      return;
    }

    const schedule = this.selectedSchedule();
    const slot = this.selectedTimeSlot();
    const session = this.selectedSessionType();

    if (!schedule || !slot || !session) {
      alert('Please select weekly schedule, time slot, and session type.');
      return;
    }

    const selection = {
      weeklyScheduleId: String(schedule.dbId ?? schedule.id),
      timeSlotId: String(slot.dbId ?? slot.id),
      sessionType: session.apiValue ?? session.type,
      sessionTypeLabel: session.type,
      courseScheduleId: session.courseScheduleId != null ? String(session.courseScheduleId) : undefined,
      finalPrice: this.totalPrice()
    };

    const conflict = this.state.checkScheduleConflict(course.id, selection);
    if (conflict && !force) {
      this.conflictText.set(
        `You are already enrolled in ${conflict.courseTitle} with the same schedule: ${conflict.days} at ${conflict.time}`
      );
      this.showConflictModal.set(true);
      return;
    }

    const result = await this.state.enroll(course.id, selection);
    if (result.ok) {
      this.topNotice.set('Successfully enrolled');
      this.state.upsertCourse(course);
      this.state.showEnrollSidebar.set(true);
      return;
    }

    this.enrollNotice.set(result.message);
  }

  async completeCourse(): Promise<void> {
    const course = this.course();
    if (!course) return;

    this.enrollNotice.set(null);
    this.topNotice.set(null);

    const result = await this.state.completeCourse(course.id);
    if (!result.ok) {
      this.topNotice.set(result.message);
      return;
    }

    this.completionMessage.set(`Congratulations! You've completed ${course.title}! 🎉`);
    this.showCompletionModal.set(true);
  }

  weeklyShortLabel(label: string): string {
    const map: Record<string, string> = {
      'Monday - Wednesday': 'Mon - Wed',
      'Tuesday - Thursday': 'Tue - Thu',
      'Wednesday - Friday': 'Wed - Fri',
      'Weekend Only (Saturday - Sunday)': 'Weekend'
    };
    return map[label] ?? label;
  }

  timeSlotTitle(label: string): string {
    return label.split('(')[0]?.trim() || label;
  }

  timeSlotRange(label: string): string {
    const match = label.match(/\((.*)\)/);
    return match?.[1] ?? 'Flexible schedule';
  }

  timeSlotIcon(label: string): string {
    const normalized = label.toLowerCase();
    if (normalized.includes('morning')) return '/assets/icons/icon-cloudsun.svg';
    if (normalized.includes('afternoon')) return '/assets/icons/icon-sun.svg';
    if (normalized.includes('evening') || normalized.includes('weekend')) return '/assets/icons/icon-moon.svg';
    return '/assets/icons/icon-sun.svg';
  }

  sessionTypeIcon(type: SessionType['type']): string {
    switch (type) {
      case 'Online':
        return '/assets/icons/icon-desktop.svg';
      case 'In-person':
        return '/assets/icons/icon-users.svg';
      default:
        return '/assets/icons/icon-intersect.svg';
    }
  }

  ratingFromPopularity(popularity: number): string {
    return (1 + (popularity / 100) * 4).toFixed(1);
  }

  enrolledScheduleLabel(): string {
    const course = this.course();
    const enrollment = this.enrollment();
    if (!course || !enrollment) return 'Schedule not selected';
    return course.schedules.find((schedule) => String(schedule.dbId ?? schedule.id) === enrollment.weeklyScheduleId)?.label ?? 'Schedule not selected';
  }

  enrolledTimeLabel(): string {
    const slot = this.getEnrolledTimeSlot();
    return slot?.label ?? 'Time not selected';
  }

  enrolledSessionTypeLabel(): string {
    return this.enrollment()?.sessionType ?? 'Session type not selected';
  }

  enrolledLocationLabel(): string {
    const enrollment = this.enrollment();
    const slot = this.getEnrolledTimeSlot();
    if (!enrollment || !slot) return 'Location not selected';

    const selected = slot.sessionTypes.find((type) => type.type === enrollment.sessionType);
    if (selected?.location) return selected.location;

    const fallback = slot.sessionTypes.find((type) => !!type.location);
    if (fallback?.location) return fallback.location;

    return enrollment.sessionType === 'Online' ? 'Remote' : 'Location not specified';
  }

  dismissRatingPrompt(): void {
    this.showRatingPrompt.set(false);
  }

  setRating(value: number): void {
    this.selectedRating.set(value);
    this.reviewMessage.set(null);
  }

  async submitReview(): Promise<void> {
    const course = this.course();
    const enrollment = this.enrollment();
    const rating = this.selectedRating();

    if (!course || !enrollment || enrollment.progress < 100) {
      return;
    }

    if (rating < 1) {
      this.reviewMessage.set('Please select a star rating first.');
      return;
    }

    if (this.reviewSubmitted()) {
      this.reviewMessage.set('You have already reviewed this course.');
      return;
    }

    this.reviewSubmitting.set(true);
    this.reviewMessage.set(null);

    const result = await this.state.postCourseReview(course.id, rating);
    this.reviewSubmitting.set(false);
    this.reviewMessage.set(result.message);

    if (result.ok) {
      this.reviewSubmitted.set(true);
      this.markReviewSubmitted(course.id);
      this.topNotice.set(result.alreadyReviewed ? 'You have already reviewed this course.' : 'Review submitted successfully');
    }
  }

  private reviewStorageKey(courseId: string): string {
    const userId = this.state.currentUser()?.id ?? 'guest';
    return `review-submitted:${userId}:${courseId}`;
  }

  private markReviewSubmitted(courseId: string): void {
    try {
      localStorage.setItem(this.reviewStorageKey(courseId), '1');
    } catch {
      // Ignore storage limitations.
    }
  }

  private hasSubmittedReview(courseId: string): boolean {
    try {
      return localStorage.getItem(this.reviewStorageKey(courseId)) === '1';
    } catch {
      return false;
    }
  }

  retakeCourse(): void {
    alert('Retake flow will be available soon.');
  }

  closeCompletionModal(): void {
    this.showCompletionModal.set(false);
  }

  openLogin(): void {
    this.state.openLogin();
  }

  openSignup(): void {
    this.state.openSignup();
  }

  private getEnrolledTimeSlot(): TimeSlot | null {
    const course = this.course();
    const enrollment = this.enrollment();
    if (!course || !enrollment) return null;

    const schedule = course.schedules.find((entry) => String(entry.dbId ?? entry.id) === enrollment.weeklyScheduleId);
    if (!schedule) return null;

    return schedule.timeSlots.find((entry) => String(entry.dbId ?? entry.id) === enrollment.timeSlotId) ?? null;
  }
}
