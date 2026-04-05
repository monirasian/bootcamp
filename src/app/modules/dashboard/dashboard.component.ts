import { Component, computed, effect, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { AppStateService } from '../../core/app-bootcamp.service';
import { Course } from '../../core/bootcamp.models';

interface HeroSlide {
  title: string;
  description: string;
  cta: string;
  action: 'catalog' | 'login' | 'enrollments';
}

@Component({
  selector: 'app-dashboard-page',
  standalone: false,
  templateUrl: './dashboard.component.html',
  styleUrl: './dashboard.component.scss'
})
export class DashboardPageComponent {
  readonly state = inject(AppStateService);
  private router = inject(Router);
  readonly authorizedEnrolledCourses = computed(() => this.state.enrolledCourses().slice(0, 4));

  constructor() {
    effect(() => {
      if (!this.state.isAuthorized()) return;
      void this.state.refreshEnrollmentsFromApi();
    });
  }

  readonly slides = computed<HeroSlide[]>(() => {
    const source = this.getDashboardCourses();
    return source.slice(0, 3).map((course, index) => ({
      title: course.title,
      description: course.shortDescription || course.description,
      cta: index === 1 ? 'Start Learning' : 'Browse Courses',
      action: index === 1 ? 'enrollments' : 'catalog'
    }));
  });

  readonly currentSlide = signal(0);
  readonly guestPreviewCourses = computed(() => {
    const featured = this.state.featuredCourses();
    if (featured.length >= 3) return featured.slice(0, 3);
    return this.state.courses().slice(0, 3);
  });

  goToSlide(index: number): void {
    const maxIndex = this.slides().length - 1;
    const clamped = Math.max(0, Math.min(maxIndex, index));
    this.currentSlide.set(clamped);
  }

  prevSlide(): void {
    this.goToSlide(this.currentSlide() - 1);
  }

  nextSlide(): void {
    this.goToSlide(this.currentSlide() + 1);
  }

  runSlideAction(action: HeroSlide['action']): void {
    if (action === 'catalog') {
      this.router.navigateByUrl('/catalog');
      return;
    }

    if (action === 'login') {
      this.openLogin();
      return;
    }

    this.openEnrollments();
  }

  openLogin(): void {
    this.state.openLogin();
  }

  openSignup(): void {
    this.state.openSignup();
  }

  openEnrollments(): void {
    if (!this.state.isAuthorized()) {
      this.openLogin();
      return;
    }
    this.state.showEnrollSidebar.set(true);
  }

  ratingFromPopularity(popularity: number): string {
    return (popularity / 20).toFixed(1);
  }

  hasAuthorizedUser(): boolean {
    return this.state.isAuthorized();
  }

  hasAuthorizedEnrollments(): boolean {
    return this.authorizedEnrolledCourses().length > 0;
  }

  private getDashboardCourses(): Course[] {
    const featured = this.state.featuredCourses();
    if (featured.length) return featured;
    return this.state.courses();
  }
}
