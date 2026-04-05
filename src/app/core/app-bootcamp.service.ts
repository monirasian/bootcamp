import { HttpClient } from '@angular/common/http';
import { Injectable, computed, signal } from '@angular/core';
import { firstValueFrom, forkJoin } from 'rxjs';
import { CatalogFilters, Category, ConflictInfo, Course, Enrollment, SessionType, SortOption, TimeSlot, User } from './bootcamp.models';
import { API_BASE_URL } from './api.config';
import { clearStoredAuthToken, getStoredAuthToken, setStoredAuthToken } from './auth-token.storage';
import { categories, courses, seedUser, topicsByCategory } from './mock-data';

interface PendingSelection {
  weeklyScheduleId: string;
  timeSlotId: string;
  sessionType: string;
  sessionTypeLabel?: SessionType['type'];
  courseScheduleId?: string;
  finalPrice: number;
}

interface BackendCoursesResponse {
  data: BackendCourse[];
}

interface BackendCourseResponse {
  data?: BackendCourse | BackendCourse[];
}

interface BackendWeeklySchedulesResponse {
  data?: unknown;
}

interface BackendTimeSlotsResponse {
  data?: unknown;
}

interface BackendSessionTypesResponse {
  data?: unknown;
}

interface BackendEnrollmentsResponse {
  data?: unknown;
}

interface BackendReviewResponse {
  message?: string;
  data?: {
    message?: string;
  };
}

interface BackendCategoriesResponse {
  data: Array<{ id: number; name: string; icon: string }>;
}

interface BackendTopicsResponse {
  data: Array<{ id: number; categoryId: number; name: string }>;
}

interface BackendInstructorsResponse {
  data: Array<{ id: number; name: string; avatar: string }>;
}

interface BackendCourse {
  id: number | string;
  title: string;
  description: string;
  image: string;
  basePrice: string | number;
  durationWeeks: number;
  isFeatured: boolean;
  avgRating?: number | null;
  reviewCount?: number;
  category?: { name: string };
  topic?: { name: string };
  instructor?: { id: number | string; name: string; avatar: string };
  schedules?: unknown;
  weeklySchedules?: unknown;
  weekly_schedules?: unknown;
}

interface BackendAuthResponse {
  token?: string;
  access_token?: string;
  jwt?: string;
  user?: {
    id?: number | string;
    name?: string;
    email?: string;
    avatar?: string;
  };
  data?: {
    token?: string;
    access_token?: string;
    jwt?: string;
    user?: {
      id?: number | string;
      name?: string;
      email?: string;
      avatar?: string;
    };
  };
  message?: string;
}

interface BackendMeResponse {
  data?: {
    id?: number | string;
    username?: string;
    name?: string;
    email?: string;
    avatar?: string;
    fullName?: string | null;
    full_name?: string | null;
    mobileNumber?: string | null;
    mobile_number?: string | null;
    age?: number | null;
    profileComplete?: boolean | null;
    profile_complete?: boolean | null;
    profile?: {
      fullName?: string | null;
      full_name?: string | null;
      mobileNumber?: string | null;
      mobile_number?: string | null;
      age?: number | null;
      profileComplete?: boolean | null;
      profile_complete?: boolean | null;
    };
  };
  user?: {
    id?: number | string;
    username?: string;
    name?: string;
    email?: string;
    avatar?: string;
    fullName?: string | null;
    full_name?: string | null;
    mobileNumber?: string | null;
    mobile_number?: string | null;
    age?: number | null;
    profileComplete?: boolean | null;
    profile_complete?: boolean | null;
  };
  profile?: {
    id?: number | string;
    username?: string;
    name?: string;
    email?: string;
    avatar?: string;
    fullName?: string | null;
    full_name?: string | null;
    mobileNumber?: string | null;
    mobile_number?: string | null;
    age?: number | null;
    profileComplete?: boolean | null;
    profile_complete?: boolean | null;
  };
}

type SignupFieldErrors = {
  email?: string;
  username?: string;
};

type AuthModalMode = 'login' | 'signup' | null;

@Injectable({ providedIn: 'root' })
export class AppStateService {
  private readonly apiBaseUrl = API_BASE_URL;

  private users = signal<User[]>([seedUser]);
  readonly currentUser = signal<User | null>(null);

  readonly authModalMode = signal<AuthModalMode>(null);
  readonly showLogin = computed(() => this.authModalMode() === 'login');
  readonly showSignup = computed(() => this.authModalMode() === 'signup');
  readonly isAuthModalOpen = computed(() => this.authModalMode() !== null);
  readonly showProfileModal = signal(false);
  readonly showEnrollSidebar = signal(false);

  readonly courses = signal<Course[]>(courses);
  private featuredCoursesSignal = signal<Course[]>(courses.filter((course) => course.isFeatured).slice(0, 3));
  private enrollments = signal<Enrollment[]>([]);

  private categoriesSignal = signal<Category[]>(categories.map((name, i) => ({ id: i + 1, name, icon: name.toLowerCase().replace(/\s+/g, '-') })));
  private topicsByCategorySignal = signal<Record<string, string[]>>(topicsByCategory);
  private instructorsSignal = signal<{ id: string; name: string; avatar: string }[]>([]);

  readonly catalogFilters = signal<CatalogFilters>({ categories: [], topics: [], instructors: [] });
  readonly sortOption = signal<SortOption>('newest');
  readonly page = signal(1);
  readonly pageSize = 10;

  readonly isAuthorized = computed(() => !!this.currentUser());

  readonly featuredCourses = computed(() => {
    const featured = this.featuredCoursesSignal();
    if (featured.length) return featured;
    return this.courses().filter((course) => course.isFeatured).slice(0, 3);
  });

  readonly instructors = computed(() => {
    const fromApi = this.instructorsSignal();
    if (fromApi.length) return fromApi;
    const map = new Map<string, { id: string; name: string; avatar: string }>();
    this.courses().forEach((course) => {
      map.set(course.instructor.id, course.instructor);
    });
    return [...map.values()];
  });

  readonly userEnrollments = computed(() => {
    const user = this.currentUser();
    if (!user) return [];
    return this.enrollments().filter((e) => e.userId === user.id);
  });

  readonly enrolledCourses = computed(() => {
    const byId = new Map(this.courses().map((course) => [course.id, course]));
    return this.userEnrollments()
      .map((enrollment) => {
        const course = byId.get(enrollment.courseId);
        if (!course) return null;
        return { enrollment, course };
      })
      .filter((entry): entry is { enrollment: Enrollment; course: Course } => !!entry);
  });

  readonly inProgressCourses = computed(() => this.enrolledCourses().slice(0, 4));

  readonly filteredCourses = computed(() => {
    const filters = this.catalogFilters();
    const sort = this.sortOption();
    let data = [...this.courses()];

    if (filters.categories.length) {
      data = data.filter((course) => filters.categories.includes(course.category));
    }
    if (filters.topics.length) {
      data = data.filter((course) => filters.topics.includes(course.topic));
    }
    if (filters.instructors.length) {
      data = data.filter((course) => filters.instructors.includes(course.instructor.id));
    }

    switch (sort) {
      case 'price-low':
        data.sort((a, b) => a.basePrice - b.basePrice);
        break;
      case 'price-high':
        data.sort((a, b) => b.basePrice - a.basePrice);
        break;
      case 'popular':
        data.sort((a, b) => b.popularity - a.popularity);
        break;
      case 'title-az':
        data.sort((a, b) => a.title.localeCompare(b.title));
        break;
      default:
        data.sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
    }

    return data;
  });

  readonly totalPages = computed(() => {
    const total = Math.ceil(this.filteredCourses().length / this.pageSize);
    return Math.max(total, 1);
  });

  readonly paginatedCourses = computed(() => {
    const start = (this.page() - 1) * this.pageSize;
    return this.filteredCourses().slice(start, start + this.pageSize);
  });

  readonly enrolledSummary = computed(() => {
    const items = this.enrolledCourses();
    return {
      count: items.length,
      totalPrice: items.reduce((sum, item) => sum + item.enrollment.finalPrice, 0)
    };
  });

  constructor(private http: HttpClient) {
    this.loadCatalogData();
    void this.restoreAuthSession();
  }

  private async restoreAuthSession(): Promise<void> {
    const token = getStoredAuthToken();
    if (!token) return;

    try {
      const user = await this.fetchCurrentUserFromMe();
      if (!user) {
        clearStoredAuthToken();
        return;
      }

      this.currentUser.set(user);
      await this.refreshEnrollmentsFromApi();
    } catch {
      clearStoredAuthToken();
      this.currentUser.set(null);
      this.enrollments.set([]);
    }
  }

  async refreshCurrentUser(): Promise<User | null> {
    const user = await this.fetchCurrentUserFromMe();
    if (!user) return null;
    this.currentUser.set(user);
    await this.refreshEnrollmentsFromApi();
    return user;
  }

  get categories(): Category[] {
    return this.categoriesSignal();
  }

  get topicsByCategory(): Record<string, string[]> {
    return this.topicsByCategorySignal();
  }

  private loadCatalogData(): void {
    this.http.get<BackendCoursesResponse>(`${this.apiBaseUrl}/courses`).subscribe({
      next: (response) => {
        const mappedCourses = (response?.data ?? []).map((course, index) => this.mapBackendCourse(course, index));
        if (!mappedCourses.length) return;

        this.courses.set(mappedCourses);

        if (!this.categoriesSignal().length) {
          const derived = [...new Set(mappedCourses.map((course) => course.category))].map((name, i) => ({
            id: i + 1,
            name,
            icon: name.toLowerCase().replace(/\s+/g, '-')
          }));
          this.categoriesSignal.set(derived);
        }
      },
      error: () => {
        // Fallback to mock data when backend is unreachable.
      }
    });

    this.http.get<BackendCoursesResponse>(`${this.apiBaseUrl}/courses/featured`).subscribe({
      next: (response) => {
        const mappedFeatured = (response?.data ?? []).map((course, index) => this.mapBackendCourse(course, index)).slice(0, 3);
        if (!mappedFeatured.length) return;
        this.featuredCoursesSignal.set(mappedFeatured);
      },
      error: () => {
        // Keep fallback based on local/mock isFeatured values.
      }
    });

    forkJoin({
      categories: this.http.get<BackendCategoriesResponse>(`${this.apiBaseUrl}/categories`),
      topics: this.http.get<BackendTopicsResponse>(`${this.apiBaseUrl}/topics`),
      instructors: this.http.get<BackendInstructorsResponse>(`${this.apiBaseUrl}/instructors`)
    }).subscribe({
      next: ({ categories, topics, instructors }) => {
        const apiCategories = (categories?.data ?? [])
          .filter((item) => item.name)
          .map((item) => ({ id: item.id, name: item.name, icon: item.icon ?? '' }));

        if (apiCategories.length) {
          this.categoriesSignal.set(apiCategories);
        }

        const categoryIdToName = new Map(apiCategories.map((c) => [c.id, c.name]));
        const topicsMap = (topics?.data ?? []).reduce<Record<string, string[]>>((acc, topic) => {
          const catName = categoryIdToName.get(topic.categoryId);
          if (!catName) return acc;
          if (!acc[catName]) acc[catName] = [];
          if (!acc[catName].includes(topic.name)) acc[catName].push(topic.name);
          return acc;
        }, {});

        if (Object.keys(topicsMap).length) {
          this.topicsByCategorySignal.set(topicsMap);
        }

        const apiInstructors = (instructors?.data ?? [])
          .filter((item) => item.name)
          .map((item) => ({ id: String(item.id), name: item.name, avatar: item.avatar ?? '' }));
        if (apiInstructors.length) {
          this.instructorsSignal.set(apiInstructors);
        }
      },
      error: () => {
        // Keep local categories, topics, and instructors fallback.
      }
    });
  }

  private mapBackendCourse(course: BackendCourse, index: number): Course {
    const mappedSchedules = this.mapBackendSchedules(course);

    return {
      id: String(course.id),
      title: course.title,
      shortDescription: this.createShortDescription(course.description),
      description: course.description,
      image: course.image,
      category: course.category?.name ?? 'General',
      topic: course.topic?.name ?? 'General',
      instructor: {
        id: String(course.instructor?.id ?? `instructor-${index}`),
        name: course.instructor?.name ?? 'RedClass Instructor',
        avatar: course.instructor?.avatar ?? 'https://i.pravatar.cc/80?img=12'
      },
      durationWeeks: Number(course.durationWeeks || 0),
      basePrice: Number(course.basePrice || 0),
      isFeatured: !!course.isFeatured,
      popularity: Math.max(1, Math.round((course.avgRating ?? 3.5) * 20)),
      createdAt: new Date(Date.now() - index * 86400000).toISOString(),
      schedules: mappedSchedules.length ? mappedSchedules : (courses[0]?.schedules ?? [])
    };
  }

  private mapBackendSchedules(course: BackendCourse): Course['schedules'] {
    const rawSchedules = this.pickFirstArray(
      course.schedules,
      course.weeklySchedules,
      course.weekly_schedules
    );

    return this.mapRawSchedules(rawSchedules);
  }

  private mapRawSchedules(
    rawSchedules: Array<Record<string, unknown>>,
    includeWithoutTimeSlots = false
  ): Course['schedules'] {
    const mapped = rawSchedules
      .map((schedule, scheduleIndex) => {
        const rawTimeSlots = this.pickFirstArray(
          schedule['timeSlots'],
          schedule['time_slots'],
          schedule['slots'],
          schedule['times']
        );
        const timeSlots = this.mapRawTimeSlots(rawTimeSlots, `slot-${scheduleIndex}`);

        return {
          id: this.toString(
            schedule['id']
              ?? schedule['scheduleId']
              ?? schedule['schedule_id']
              ?? schedule['courseScheduleId']
              ?? schedule['course_schedule_id']
              ?? schedule['weeklyScheduleId']
              ?? schedule['weekly_schedule_id']
              ?? `schedule-${scheduleIndex}`
          ),
          dbId: this.toInteger(
            schedule['id']
              ?? schedule['scheduleId']
              ?? schedule['schedule_id']
              ?? schedule['courseScheduleId']
              ?? schedule['course_schedule_id']
              ?? schedule['weeklyScheduleId']
              ?? schedule['weekly_schedule_id']
          ),
          label: this.toString(schedule['label'] ?? schedule['name'] ?? schedule['title'] ?? schedule['days'] ?? `Schedule ${scheduleIndex + 1}`),
          timeSlots
        };
      })
      .filter((schedule) => includeWithoutTimeSlots || schedule.timeSlots.length > 0);

    return mapped;
  }

  private mapRawTimeSlots(
    rawTimeSlots: Array<Record<string, unknown>>,
    fallbackPrefix: string,
    includeWithoutSessionTypes = false
  ): Course['schedules'][number]['timeSlots'] {
    return rawTimeSlots
      .map((slot, slotIndex) => {
        const rawSessionTypes = this.pickFirstArray(
          slot['sessionTypes'],
          slot['session_types'],
          slot['types'],
          slot['modalities']
        );

        const sessionTypes = this.mapRawSessionTypes(rawSessionTypes);

        const fallbackType = this.normalizeSessionType(
          slot['sessionType'] ?? slot['session_type'] ?? slot['type'] ?? slot['mode']
        );

        if (!sessionTypes.length && fallbackType) {
          sessionTypes.push({
            type: fallbackType,
            modifier: 0,
            seats: this.toNumber(slot['seats'] ?? slot['availableSeats'] ?? slot['available_seats'] ?? slot['capacity'], 0),
            location: this.toOptionalString(slot['location'] ?? slot['address'] ?? slot['venue'])
          });
        }

        return {
          id: this.toString(
            slot['id']
              ?? slot['timeSlotId']
              ?? slot['time_slot_id']
              ?? slot['slotId']
              ?? slot['slot_id']
              ?? `${fallbackPrefix}-${slotIndex}`
          ),
          dbId: this.toInteger(
            slot['id']
              ?? slot['timeSlotId']
              ?? slot['time_slot_id']
              ?? slot['slotId']
              ?? slot['slot_id']
          ),
          label: this.toTimeSlotLabel(slot, slotIndex),
          sessionTypes
        };
      })
      .filter((slot) => includeWithoutSessionTypes || slot.sessionTypes.length > 0);
  }

  private mapRawSessionTypes(rawSessionTypes: Array<Record<string, unknown>>): SessionType[] {
    return rawSessionTypes
      .map((entry) => {
        const rawType = this.toString(entry['type'] ?? entry['name'] ?? entry['label'] ?? entry['mode']).trim();
        const normalizedType = this.normalizeSessionType(rawType);
        if (!normalizedType) return null;

        const location = this.toOptionalString(entry['location'] ?? entry['address'] ?? entry['venue']);
        const apiValue = rawType || undefined;
        const courseScheduleId = this.toInteger(
          entry['courseScheduleId']
            ?? entry['course_schedule_id']
            ?? entry['scheduleId']
            ?? entry['schedule_id']
        );

        return {
          type: normalizedType,
          ...(apiValue ? { apiValue } : {}),
          ...(courseScheduleId !== undefined ? { courseScheduleId } : {}),
          modifier: this.toNumber(
            entry['modifier']
              ?? entry['priceModifier']
              ?? entry['price_modifier']
              ?? entry['additionalPrice']
              ?? entry['additional_price']
              ?? entry['extraPrice']
              ?? entry['extra_price'],
            0
          ),
          seats: this.toNumber(
            entry['seats']
              ?? entry['availableSeats']
              ?? entry['available_seats']
              ?? entry['remainingSeats']
              ?? entry['remaining_seats']
              ?? entry['capacity'],
            0
          ),
          ...(location ? { location } : {})
        };
      })
      .filter((entry): entry is SessionType => entry !== null);
  }

  private mapWeeklySchedulesFromResponse(response: BackendWeeklySchedulesResponse | unknown): Course['schedules'] {
    if (Array.isArray(response)) {
      const raw = response.filter((item): item is Record<string, unknown> => !!item && typeof item === 'object');
      return this.mapRawSchedules(raw, true);
    }

    if (!response || typeof response !== 'object') {
      return [];
    }

    const obj = response as Record<string, unknown>;
    const raw = this.pickFirstArray(
      obj['data'],
      obj['weeklySchedules'],
      obj['weekly_schedules'],
      obj['schedules']
    );
    return this.mapRawSchedules(raw, true);
  }

  private async fetchCourseWeeklySchedules(courseId: string): Promise<Course['schedules']> {
    try {
      const response = await firstValueFrom(
        this.http.get<BackendWeeklySchedulesResponse | unknown[]>(`${this.apiBaseUrl}/courses/${courseId}/weekly-schedules`)
      );
      return this.mapWeeklySchedulesFromResponse(response);
    } catch {
      return [];
    }
  }

  private mapTimeSlotsFromResponse(response: BackendTimeSlotsResponse | unknown): Course['schedules'][number]['timeSlots'] {
    if (Array.isArray(response)) {
      const raw = response.filter((item): item is Record<string, unknown> => !!item && typeof item === 'object');
      return this.mapRawTimeSlots(raw, 'slot', true);
    }

    if (!response || typeof response !== 'object') {
      return [];
    }

    const obj = response as Record<string, unknown>;
    const raw = this.pickFirstArray(
      obj['data'],
      obj['timeSlots'],
      obj['time_slots'],
      obj['slots'],
      obj['times']
    );
    return this.mapRawTimeSlots(raw, 'slot', true);
  }

  private async fetchCourseTimeSlots(courseId: string, scheduleId: string): Promise<Course['schedules'][number]['timeSlots']> {
    try {
      const response = await firstValueFrom(
        this.http.get<BackendTimeSlotsResponse | unknown[]>(
          `${this.apiBaseUrl}/courses/${courseId}/time-slots`,
          {
            params: {
              weekly_schedule_id: scheduleId
            }
          }
        )
      );
      return this.mapTimeSlotsFromResponse(response);
    } catch {
      return [];
    }
  }

  private mapSessionTypesFromResponse(response: BackendSessionTypesResponse | unknown): SessionType[] {
    if (Array.isArray(response)) {
      const raw = response.filter((item): item is Record<string, unknown> => !!item && typeof item === 'object');
      return this.mapRawSessionTypes(raw);
    }

    if (!response || typeof response !== 'object') {
      return [];
    }

    const obj = response as Record<string, unknown>;
    const raw = this.pickFirstArray(
      obj['data'],
      obj['sessionTypes'],
      obj['session_types'],
      obj['types']
    );

    if (raw.length) {
      return this.mapRawSessionTypes(raw);
    }

    return this.mapRawSessionTypes([obj]);
  }

  private async fetchCourseSessionTypes(
    courseId: string,
    scheduleId: string,
    timeSlotId: string
  ): Promise<SessionType[]> {
    try {
      const response = await firstValueFrom(
        this.http.get<BackendSessionTypesResponse | unknown[]>(
          `${this.apiBaseUrl}/courses/${courseId}/session-types`,
          {
            params: {
              weekly_schedule_id: scheduleId,
              time_slot_id: timeSlotId
            }
          }
        )
      );
      return this.mapSessionTypesFromResponse(response);
    } catch {
      return [];
    }
  }

  private async enrichTimeSlotsWithSessionTypes(
    courseId: string,
    scheduleId: string,
    timeSlots: Course['schedules'][number]['timeSlots']
  ): Promise<Course['schedules'][number]['timeSlots']> {
    return Promise.all(
      timeSlots.map(async (slot) => {
        const remoteSessionTypes = await this.fetchCourseSessionTypes(courseId, scheduleId, String(slot.dbId ?? slot.id));
        if (remoteSessionTypes.length) {
          return {
            ...slot,
            sessionTypes: remoteSessionTypes
          };
        }
        return slot;
      })
    );
  }

  private async enrichSchedulesWithTimeSlots(courseId: string, schedules: Course['schedules']): Promise<Course['schedules']> {
    const enriched = await Promise.all(
      schedules.map(async (schedule) => {
        const scheduleApiId = String(schedule.dbId ?? schedule.id);
        const remoteTimeSlots = await this.fetchCourseTimeSlots(courseId, scheduleApiId);
        const sourceTimeSlots = remoteTimeSlots.length ? remoteTimeSlots : schedule.timeSlots;
        const withSessionTypes = await this.enrichTimeSlotsWithSessionTypes(courseId, scheduleApiId, sourceTimeSlots);

        if (remoteTimeSlots.length || withSessionTypes.length) {
          return {
            ...schedule,
            timeSlots: withSessionTypes.length ? withSessionTypes : sourceTimeSlots
          };
        }

        return schedule;
      })
    );

    return enriched;
  }

  private pickFirstArray(...candidates: unknown[]): Array<Record<string, unknown>> {
    for (const value of candidates) {
      if (Array.isArray(value)) {
        return value.filter((item): item is Record<string, unknown> => !!item && typeof item === 'object');
      }
    }
    return [];
  }

  private toString(value: unknown, fallback = ''): string {
    if (typeof value === 'string') return value;
    if (typeof value === 'number') return String(value);
    return fallback;
  }

  private toOptionalString(value: unknown): string | undefined {
    const text = this.toString(value).trim();
    return text || undefined;
  }

  private toNumber(value: unknown, fallback = 0): number {
    if (typeof value === 'number' && Number.isFinite(value)) return value;
    if (typeof value === 'string' && value.trim()) {
      const parsed = Number(value);
      if (Number.isFinite(parsed)) return parsed;
    }
    return fallback;
  }

  private toInteger(value: unknown): number | undefined {
    const parsed = this.toNumber(value, Number.NaN);
    return Number.isInteger(parsed) ? parsed : undefined;
  }

  private toTimeSlotLabel(slot: Record<string, unknown>, index: number): string {
    const direct = this.toString(slot['label'] ?? slot['name'] ?? slot['title'] ?? slot['time'] ?? slot['range']);
    if (direct) return direct;

    const start = this.toString(slot['startTime'] ?? slot['start_time'] ?? slot['from']);
    const end = this.toString(slot['endTime'] ?? slot['end_time'] ?? slot['to']);
    if (start && end) return `${start} - ${end}`;

    return `Time Slot ${index + 1}`;
  }

  private normalizeSessionType(value: unknown): SessionType['type'] | null {
    const normalized = this.toString(value).trim().toLowerCase();
    if (!normalized) return null;
    if (['online', 'remote', 'virtual'].includes(normalized)) return 'Online';
    if (['in-person', 'inperson', 'offline', 'onsite', 'on-site'].includes(normalized)) return 'In-person';
    if (['hybrid', 'mixed'].includes(normalized)) return 'Hybrid';
    return null;
  }

  private createShortDescription(description: string): string {
    if (description.length <= 90) return description;
    return `${description.slice(0, 87)}...`;
  }

  private createTopicsByCategory(data: Course[]): Record<string, string[]> {
    return data.reduce<Record<string, string[]>>((acc, course) => {
      if (!acc[course.category]) {
        acc[course.category] = [];
      }

      if (!acc[course.category].includes(course.topic)) {
        acc[course.category].push(course.topic);
      }

      return acc;
    }, {});
  }

  openLogin(): void {
    this.authModalMode.set('login');
  }

  openSignup(): void {
    this.authModalMode.set('signup');
  }

  closeAuthModals(): void {
    this.authModalMode.set(null);
  }

  async login(email: string, password: string): Promise<{ ok: boolean; message: string }> {
    try {
      const response = await firstValueFrom(
        this.http.post<BackendAuthResponse>(`${this.apiBaseUrl}/login`, {
          email,
          password
        })
      );

      const token = this.extractAuthToken(response);
      if (!token) {
        return { ok: false, message: 'Login succeeded but no token was returned.' };
      }

      setStoredAuthToken(token);

      let user = await this.fetchCurrentUserFromMe();
      if (!user) {
        const responseUser = response.user ?? response.data?.user;
        if (responseUser) {
          user = this.mapApiUserToLocalUser({
            id: responseUser.id,
            username: responseUser.name,
            email: responseUser.email,
            avatar: responseUser.avatar,
            fullName: responseUser.name
          });
        }
      }

      if (!user) {
        clearStoredAuthToken();
        return { ok: false, message: 'Could not load user profile after login.' };
      }

      this.currentUser.set(user);
      await this.refreshEnrollmentsFromApi();
      this.closeAuthModals();
      return { ok: true, message: 'Logged in successfully' };
    } catch (error) {
      let message = 'Invalid credentials';
      if (error && typeof error === 'object' && 'status' in error) {
        const status = (error as { status?: number }).status;
        if (status && status >= 500) {
          message = 'Server error. Please try again.';
        }
      }

      return { ok: false, message };
    }
  }

  private extractAuthToken(response: BackendAuthResponse): string | null {
    return response.token ?? response.access_token ?? response.jwt ?? response.data?.token ?? response.data?.access_token ?? response.data?.jwt ?? null;
  }

  private mapApiUserToLocalUser(apiUser: {
    id?: number | string;
    username?: string;
    name?: string;
    email?: string;
    avatar?: string;
    fullName?: string | null;
    full_name?: string | null;
    mobileNumber?: string | null;
    mobile_number?: string | null;
    age?: number | null;
    profileComplete?: boolean | null;
    profile_complete?: boolean | null;
    profile?: {
      fullName?: string | null;
      full_name?: string | null;
      mobileNumber?: string | null;
      mobile_number?: string | null;
      age?: number | null;
      profileComplete?: boolean | null;
      profile_complete?: boolean | null;
    };
  }): User {
    const resolvedEmail = apiUser.email ?? '';
    const resolvedUsername = apiUser.username ?? apiUser.name ?? resolvedEmail.split('@')[0] ?? 'student';
    const fullName = apiUser.fullName ?? apiUser.full_name ?? apiUser.profile?.fullName ?? apiUser.profile?.full_name ?? '';
    const mobileNumber = apiUser.mobileNumber ?? apiUser.mobile_number ?? apiUser.profile?.mobileNumber ?? apiUser.profile?.mobile_number ?? '';
    const age = apiUser.age ?? apiUser.profile?.age ?? null;
    const rawProfileComplete = apiUser.profileComplete
      ?? apiUser.profile_complete
      ?? apiUser.profile?.profileComplete
      ?? apiUser.profile?.profile_complete;
    const normalizedProfileComplete = this.normalizeProfileComplete(rawProfileComplete);
    const profileComplete = normalizedProfileComplete ?? this.inferProfileCompletion(fullName, mobileNumber, age);

    return {
      id: String(apiUser.id ?? crypto.randomUUID()),
      username: resolvedUsername,
      email: resolvedEmail,
      password: '',
      avatar: apiUser.avatar,
      profileComplete,
      profile: {
        fullName,
        email: resolvedEmail,
        mobileNumber,
        age
      }
    };
  }

  async register(payload: {
    username: string;
    email: string;
    password: string;
    confirmPassword: string;
    avatar?: File;
  }): Promise<{ ok: boolean; message: string; fieldErrors?: SignupFieldErrors }> {
    try {
      const formData = new FormData();
      formData.append('username', payload.username);
      formData.append('name', payload.username);
      formData.append('email', payload.email);
      formData.append('password', payload.password);
      formData.append('password_confirmation', payload.confirmPassword);
      formData.append('passwordConfirmation', payload.confirmPassword);
      formData.append('confirmPassword', payload.confirmPassword);
      if (payload.avatar) {
        formData.append('avatar', payload.avatar);
      }

      const response = await firstValueFrom(
        this.http.post<BackendAuthResponse>(`${this.apiBaseUrl}/register`, formData)
      );

      const token = this.extractAuthToken(response);
      if (token) {
        setStoredAuthToken(token);
      }

      let user: User | null = null;
      if (token) {
        user = await this.fetchCurrentUserFromMe();
      }

      if (!user) {
        const responseUser = response.user ?? response.data?.user;
        if (responseUser) {
          user = this.mapApiUserToLocalUser({
            id: responseUser.id,
            username: responseUser.name,
            email: responseUser.email ?? payload.email,
            avatar: responseUser.avatar,
            fullName: responseUser.name ?? payload.username
          });
        }
      }

      if (user) {
        this.currentUser.set(user);
        await this.refreshEnrollmentsFromApi();
      } else {
        return {
          ok: false,
          message: 'Account was created but authentication failed. Please log in.'
        };
      }

      this.closeAuthModals();
      return { ok: true, message: response.message ?? 'Account created' };
    } catch (error) {
      let message = 'Could not create account. Please try again.';
      let fieldErrors: SignupFieldErrors | undefined;

      if (error && typeof error === 'object') {
        const apiError = error as {
          status?: number;
          error?: {
            message?: string;
            errors?: Record<string, string | string[]> | Array<{ field?: string; message?: string }>;
            data?: {
              errors?: Record<string, string | string[]>;
            };
          };
        };

        fieldErrors = this.extractSignupFieldErrors(apiError);

        if (apiError.error?.message) {
          message = apiError.error.message;
        } else if (apiError.status === 409) {
          message = 'Email is already in use';
        } else if (apiError.status && apiError.status >= 500) {
          message = 'Server error. Please try again.';
        }

        if (!message || message === 'Could not create account. Please try again.') {
          message = fieldErrors.email ?? fieldErrors.username ?? message;
        }
      }

      return { ok: false, message, fieldErrors };
    }
  }

  private extractSignupFieldErrors(apiError: {
    error?: {
      message?: string;
      errors?: Record<string, string | string[]> | Array<{ field?: string; message?: string }>;
      data?: {
        errors?: Record<string, string | string[]>;
      };
    };
  }): SignupFieldErrors {
    const fieldErrors: SignupFieldErrors = {};

    const pickFirst = (value?: string | string[]): string | undefined => {
      if (!value) return undefined;
      return Array.isArray(value) ? value[0] : value;
    };

    const rawErrors = apiError.error?.errors;
    const nestedErrors = apiError.error?.data?.errors;

    if (rawErrors && !Array.isArray(rawErrors)) {
      fieldErrors.email = pickFirst(rawErrors['email']);
      fieldErrors.username = pickFirst(rawErrors['username']);
    }

    if (Array.isArray(rawErrors)) {
      for (const item of rawErrors) {
        const field = item?.field?.toLowerCase();
        if (field === 'email' && item.message) fieldErrors.email = item.message;
        if (field === 'username' && item.message) fieldErrors.username = item.message;
      }
    }

    if (nestedErrors) {
      fieldErrors.email = fieldErrors.email ?? pickFirst(nestedErrors['email']);
      fieldErrors.username = fieldErrors.username ?? pickFirst(nestedErrors['username']);
    }

    const message = apiError.error?.message?.toLowerCase() ?? '';
    if (!fieldErrors.email && message.includes('email')) {
      fieldErrors.email = apiError.error?.message;
    }
    if (!fieldErrors.username && message.includes('username')) {
      fieldErrors.username = apiError.error?.message;
    }

    return fieldErrors;
  }

  private createUniqueUsername(fullName: string, email: string): string {
    const normalizedName = fullName
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '');
    const normalizedEmail = email
      .split('@')[0]
      ?.toLowerCase()
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '');
    const base = normalizedName || normalizedEmail || 'bootcamp_user';

    let candidate = base;
    let suffix = 1;
    const taken = new Set(this.users().map((user) => user.username.toLowerCase()));

    while (taken.has(candidate.toLowerCase())) {
      candidate = `${base}_${suffix}`;
      suffix += 1;
    }

    return candidate;
  }

  private async fetchCurrentUserFromMe(): Promise<User | null> {
    try {
      const response = await firstValueFrom(this.http.get<BackendMeResponse>(`${this.apiBaseUrl}/me`));
      const apiUser = this.extractMeUser(response);
      if (!apiUser) return null;
      return this.mapApiUserToLocalUser(apiUser);
    } catch {
      return null;
    }
  }

  private extractMeUser(response: BackendMeResponse | null | undefined): BackendMeResponse['data'] | BackendMeResponse['user'] | BackendMeResponse['profile'] | null {
    if (!response) return null;
    if (response.data) return response.data;
    if (response.user) return response.user;
    if (response.profile) return response.profile;
    return null;
  }

  logout(): void {
    this.http.post(`${this.apiBaseUrl}/logout`, {}).subscribe({
      error: () => {
        // Ignore logout API errors and clear local state regardless.
      }
    });
    clearStoredAuthToken();
    this.currentUser.set(null);
    this.enrollments.set([]);
    this.showEnrollSidebar.set(false);
  }

  toggleFilter(type: keyof CatalogFilters, value: string): void {
    this.catalogFilters.update((state) => {
      const hasValue = state[type].includes(value);
      const next = hasValue ? state[type].filter((x) => x !== value) : [...state[type], value];
      return { ...state, [type]: next };
    });
    this.page.set(1);
  }

  clearFilters(): void {
    this.catalogFilters.set({ categories: [], topics: [], instructors: [] });
    this.page.set(1);
  }

  get visibleTopics(): string[] {
    const selectedCategories = this.catalogFilters().categories;
    if (!selectedCategories.length) {
      return Object.values(this.topicsByCategory).flat();
    }
    return selectedCategories.flatMap((category) => this.topicsByCategory[category] ?? []);
  }

  get activeFiltersCount(): number {
    const filters = this.catalogFilters();
    return filters.categories.length + filters.topics.length + filters.instructors.length;
  }

  setSort(option: SortOption): void {
    this.sortOption.set(option);
    this.page.set(1);
  }

  setPage(nextPage: number): void {
    const total = this.totalPages();
    if (nextPage < 1 || nextPage > total) return;
    this.page.set(nextPage);
  }

  getCourseById(courseId: string): Course | undefined {
    return this.courses().find((course) => course.id === courseId);
  }

  upsertCourse(course: Course): void {
    this.courses.update((list) => {
      const index = list.findIndex((item) => item.id === course.id);
      if (index === -1) {
        return [...list, course];
      }

      const next = [...list];
      next[index] = course;
      return next;
    });
  }

  async fetchCourseById(courseId: string): Promise<Course | null> {
    try {
      const [response, weeklySchedules] = await Promise.all([
        firstValueFrom(
          this.http.get<BackendCourseResponse | BackendCourse>(`${this.apiBaseUrl}/courses/${courseId}`)
        ),
        this.fetchCourseWeeklySchedules(courseId)
      ]);

      const backendCourse = this.extractSingleBackendCourse(response);
      if (!backendCourse) return null;

      const mappedCourse = this.mapBackendCourse(backendCourse, 0);
      if (weeklySchedules.length) {
        const resolvedCourse = {
          ...mappedCourse,
          schedules: weeklySchedules
        };
        this.upsertCourse(resolvedCourse);
        return resolvedCourse;
      }

      this.upsertCourse(mappedCourse);
      return mappedCourse;
    } catch {
      return null;
    }
  }

  async fetchTimeSlotsForSchedule(courseId: string, scheduleId: string): Promise<TimeSlot[]> {
    return this.fetchCourseTimeSlots(courseId, scheduleId);
  }

  async fetchSessionTypesForTimeSlot(
    courseId: string,
    scheduleId: string,
    timeSlotId: string
  ): Promise<SessionType[]> {
    return this.fetchCourseSessionTypes(courseId, scheduleId, timeSlotId);
  }

  private extractSingleBackendCourse(
    response: BackendCourseResponse | BackendCourse | null | undefined
  ): BackendCourse | null {
    if (!response || typeof response !== 'object') return null;

    if ('data' in response) {
      const data = response.data;
      if (Array.isArray(data)) {
        return data[0] ?? null;
      }
      return data ?? null;
    }

    if ('id' in response) {
      return response;
    }

    return null;
  }

  async refreshEnrollmentsFromApi(): Promise<void> {
    const user = this.currentUser();
    if (!user) {
      this.enrollments.set([]);
      return;
    }

    try {
      const response = await firstValueFrom(
        this.http.get<BackendEnrollmentsResponse | unknown[]>(`${this.apiBaseUrl}/enrollments`)
      );
      const enrollments = this.mapEnrollmentsFromResponse(response, user.id);
      this.enrollments.set(enrollments);
    } catch {
      // Keep current local enrollments when the backend endpoint is unavailable.
    }
  }

  private mapEnrollmentsFromResponse(
    response: BackendEnrollmentsResponse | unknown,
    fallbackUserId: string
  ): Enrollment[] {
    if (Array.isArray(response)) {
      return response
        .filter((item): item is Record<string, unknown> => !!item && typeof item === 'object')
        .map((item) => this.mapApiEnrollment(item, fallbackUserId))
        .filter((item): item is Enrollment => item !== null);
    }

    if (!response || typeof response !== 'object') {
      return [];
    }

    const obj = response as Record<string, unknown>;
    const raw = this.pickFirstArray(
      obj['data'],
      obj['enrollments'],
      obj['items']
    );

    return raw
      .map((item) => this.mapApiEnrollment(item, fallbackUserId))
      .filter((item): item is Enrollment => item !== null);
  }

  private mapApiEnrollment(raw: Record<string, unknown>, fallbackUserId: string): Enrollment | null {
    const rawCourse = raw['course'];
    const rawWeeklySchedule = raw['weeklySchedule'] ?? raw['weekly_schedule'] ?? raw['schedule'];
    const rawTimeSlot = raw['timeSlot'] ?? raw['time_slot'] ?? raw['slot'];
    const rawCourseSchedule = raw['courseSchedule'] ?? raw['course_schedule'];

    const id = this.toOptionalString(raw['id'] ?? raw['enrollmentId'] ?? raw['enrollment_id']);
    const courseId = this.toOptionalString(
      raw['courseId']
        ?? raw['course_id']
        ?? (rawCourse && typeof rawCourse === 'object' ? (rawCourse as Record<string, unknown>)['id'] : undefined)
        ?? (rawCourseSchedule && typeof rawCourseSchedule === 'object'
          ? (rawCourseSchedule as Record<string, unknown>)['courseId'] ?? (rawCourseSchedule as Record<string, unknown>)['course_id']
          : undefined)
    );
    const weeklyScheduleId = this.toOptionalString(
      raw['weeklyScheduleId']
        ?? raw['weekly_schedule_id']
        ?? raw['courseScheduleId']
        ?? raw['course_schedule_id']
        ?? (rawWeeklySchedule && typeof rawWeeklySchedule === 'object' ? (rawWeeklySchedule as Record<string, unknown>)['id'] : undefined)
        ?? (rawCourseSchedule && typeof rawCourseSchedule === 'object' ? (rawCourseSchedule as Record<string, unknown>)['id'] : undefined)
    );
    const timeSlotId = this.toOptionalString(
      raw['timeSlotId']
        ?? raw['time_slot_id']
        ?? (rawTimeSlot && typeof rawTimeSlot === 'object' ? (rawTimeSlot as Record<string, unknown>)['id'] : undefined)
    );
    const normalizedSessionType = this.normalizeSessionType(
      raw['sessionType'] ?? raw['session_type'] ?? raw['type'] ?? raw['name']
    );

    if (!id || !courseId) {
      return null;
    }

    return {
      id,
      courseId,
      userId: this.toString(raw['userId'] ?? raw['user_id'] ?? fallbackUserId, fallbackUserId),
      weeklyScheduleId: weeklyScheduleId ?? '0',
      timeSlotId: timeSlotId ?? '0',
      sessionType: normalizedSessionType ?? 'Online',
      finalPrice: this.toNumber(raw['finalPrice'] ?? raw['final_price'] ?? raw['price'] ?? raw['totalPrice'] ?? raw['total_price'], 0),
      progress: this.toNumber(raw['progress'] ?? raw['completion'] ?? raw['completionPercentage'] ?? raw['completion_percentage'], 0)
    };
  }

  findEnrollment(courseId: string): Enrollment | undefined {
    const user = this.currentUser();
    if (!user) return undefined;
    return this.enrollments().find((entry) => entry.courseId === courseId && entry.userId === user.id);
  }

  isProfileComplete(user: User | null = this.currentUser()): boolean {
    if (!user) return false;
    if (typeof user.profileComplete === 'boolean') {
      return user.profileComplete;
    }

    return this.inferProfileCompletion(
      user.profile.fullName,
      user.profile.mobileNumber,
      user.profile.age
    );
  }

  private normalizeProfileComplete(value: unknown): boolean | undefined {
    if (value == null) return undefined;
    if (typeof value === 'boolean') return value;
    if (typeof value === 'number') return value !== 0;
    if (typeof value === 'string') {
      const normalized = value.trim().toLowerCase();
      if (['1', 'true', 'yes', 'y'].includes(normalized)) return true;
      if (['0', 'false', 'no', 'n', ''].includes(normalized)) return false;
    }
    return undefined;
  }

  private inferProfileCompletion(fullName: string, mobileNumber: string, age: number | null): boolean {
    return fullName.trim().length >= 3 && mobileNumber.trim().length > 0 && age != null;
  }

  getProfileAvatar(user: User | null = this.currentUser()): string {
    if (!user) return '/assets/avatar.svg';
    return user.avatar || (this.isProfileComplete(user) ? '/assets/avatar-success.svg' : '/assets/avatar.svg');
  }

  async updateProfile(payload: {
    fullName?: string;
    mobileNumber?: string;
    age?: number;
    avatar?: File;
  }): Promise<{
    ok: boolean;
    message: string;
  }> {
    const user = this.currentUser();
    if (!user) {
      return { ok: false, message: 'Unauthorized' };
    }

    // Create a local blob URL immediately so the avatar reflects in the UI even if the
    // API doesn't return the new URL in its response or if the request fails.
    const localAvatarUrl = payload.avatar instanceof File ? URL.createObjectURL(payload.avatar) : undefined;

    const nextUser: User = {
      ...user,
      avatar: localAvatarUrl ?? user.avatar,
      profile: {
        ...user.profile,
        fullName: payload.fullName ?? user.profile.fullName,
        mobileNumber: payload.mobileNumber ?? user.profile.mobileNumber,
        age: payload.age ?? user.profile.age
      }
    };

    try {
      const formData = new FormData();
      // Laravel method spoofing: POST with _method=PUT is required for multipart
      // file uploads because PUT redirects are followed as GET by the browser.
      formData.append('_method', 'PUT');
      const fullName = payload.fullName ?? user.profile.fullName;
      const mobileNumber = payload.mobileNumber ?? user.profile.mobileNumber;
      const age = payload.age ?? user.profile.age;

      if (fullName) {
        formData.append('fullName', fullName);
        formData.append('full_name', fullName);
      }
      if (mobileNumber) {
        formData.append('mobileNumber', mobileNumber);
        formData.append('mobile_number', mobileNumber);
      }
      if (age != null) {
        formData.append('age', String(age));
      }
      if (payload.avatar instanceof File) {
        formData.append('avatar', payload.avatar);
      }

      const response = await firstValueFrom(
        this.http.post<BackendMeResponse>(`${this.apiBaseUrl}/profile`, formData)
      );

      const apiUser = this.extractMeUser(response);
      if (apiUser) {
        const updatedFromApi = this.mapApiUserToLocalUser(apiUser);
        const resolvedUser: User = {
          ...nextUser,
          ...updatedFromApi,
          profile: {
            ...nextUser.profile,
            ...updatedFromApi.profile
          },
          avatar: updatedFromApi.avatar ?? nextUser.avatar
        };

        this.users.update((list) => list.map((item) => (item.id === user.id ? resolvedUser : item)));
        this.currentUser.set(resolvedUser);
        void this.refreshCurrentUser();
        return { ok: true, message: 'Profile updated successfully' };
      }

      // API succeeded but returned no user data — still treat as success.
      this.users.update((list) => list.map((item) => (item.id === user.id ? nextUser : item)));
      this.currentUser.set(nextUser);
      void this.refreshCurrentUser();
      return { ok: true, message: 'Profile updated successfully' };
    } catch (err) {
      const httpError = err as { status?: number; error?: { message?: string } };
      const status = httpError?.status;
      const serverMsg = httpError?.error?.message;
      console.error('[updateProfile] PUT /profile failed', status, httpError?.error);
      return {
        ok: false,
        message: serverMsg ?? `Server error (${status ?? 'unknown'}). Profile was not saved.`
      };
    }
  }

  checkScheduleConflict(courseId: string, selection: PendingSelection): ConflictInfo | null {
    const course = this.getCourseById(courseId);
    if (!course) return null;

    const currentSchedule = course.schedules.find((s) => String(s.dbId ?? s.id) === selection.weeklyScheduleId);
    const currentTime = currentSchedule?.timeSlots.find((t) => String(t.dbId ?? t.id) === selection.timeSlotId);

    const conflict = this.enrolledCourses().find(({ course: enrolledCourse, enrollment }) => {
      if (enrolledCourse.id === courseId) return false;
      return (
        enrollment.weeklyScheduleId === selection.weeklyScheduleId &&
        enrollment.timeSlotId === selection.timeSlotId
      );
    });

    if (!conflict || !currentSchedule || !currentTime) return null;

    return {
      enrollmentId: conflict.enrollment.id,
      courseTitle: conflict.course.title,
      days: currentSchedule.label,
      time: currentTime.label
    };
  }

  async enroll(courseId: string, selection: PendingSelection): Promise<{ ok: boolean; message: string }> {
    const user = this.currentUser();
    if (!user) {
      return { ok: false, message: 'Please log in first' };
    }

    const hasEnrollment = this.findEnrollment(courseId);
    if (hasEnrollment) {
      return { ok: false, message: 'You are already enrolled in this course' };
    }

    const numericCourseId = Number(courseId);
    const numericScheduleId = Number(selection.courseScheduleId ?? selection.weeklyScheduleId);
    const numericWeeklyScheduleId = Number(selection.weeklyScheduleId);
    const numericTimeSlotId = Number(selection.timeSlotId);

    if (!Number.isInteger(numericScheduleId)) {
      return { ok: false, message: 'Selected course schedule id is invalid. Please choose a schedule again.' };
    }

    const payload = {
      courseId: Number.isInteger(numericCourseId) ? numericCourseId : courseId,
      course_id: Number.isInteger(numericCourseId) ? numericCourseId : courseId,
      courseScheduleId: numericScheduleId,
      course_schedule_id: numericScheduleId,
      userId: user.id,
      user_id: user.id,
      weeklyScheduleId: Number.isInteger(numericWeeklyScheduleId) ? numericWeeklyScheduleId : selection.weeklyScheduleId,
      weekly_schedule_id: Number.isInteger(numericWeeklyScheduleId) ? numericWeeklyScheduleId : selection.weeklyScheduleId,
      timeSlotId: Number.isInteger(numericTimeSlotId) ? numericTimeSlotId : selection.timeSlotId,
      time_slot_id: Number.isInteger(numericTimeSlotId) ? numericTimeSlotId : selection.timeSlotId,
      sessionType: selection.sessionType,
      session_type: selection.sessionType,
      finalPrice: selection.finalPrice,
      final_price: selection.finalPrice
    };

    let enrollmentId: string = crypto.randomUUID();
    try {
      const response = await firstValueFrom(
        this.http.post<{ data?: { id?: string | number }; id?: string | number }>(
          `${this.apiBaseUrl}/enrollments`,
          payload
        )
      );

      const apiId = response?.data?.id ?? response?.id;
      if (apiId != null) {
        enrollmentId = String(apiId);
      }

      await this.refreshEnrollmentsFromApi();

      // If backend refresh already returned this course enrollment, do not append locally.
      if (this.findEnrollment(courseId)) {
        return { ok: true, message: 'Enrollment successful' };
      }
    } catch (error) {
      const httpError = error as {
        status?: number;
        error?: {
          message?: string;
          errors?: Record<string, string | string[]>;
        };
      };

      const fieldErrors = httpError?.error?.errors;
      const firstFieldMessage = fieldErrors
        ? Object.values(fieldErrors)
            .flatMap((value) => (Array.isArray(value) ? value : [value]))
            .find((value) => !!value)
        : undefined;

      const message =
        httpError?.error?.message
        ?? (typeof firstFieldMessage === 'string' ? firstFieldMessage : undefined)
        ?? (httpError?.status === 401 ? 'Unauthorized. Please log in again.' : undefined)
        ?? (httpError?.status === 422 ? 'Enrollment validation failed.' : undefined)
        ?? 'Enrollment request failed.';

      return { ok: false, message };
    }

    const entry: Enrollment = {
      id: enrollmentId,
      courseId,
      userId: user.id,
      weeklyScheduleId: selection.weeklyScheduleId,
      timeSlotId: selection.timeSlotId,
      sessionType: selection.sessionTypeLabel ?? this.normalizeSessionType(selection.sessionType) ?? 'Online',
      finalPrice: selection.finalPrice,
      progress: 12
    };

    this.enrollments.update((list) => [...list, entry]);
    return { ok: true, message: 'Enrollment successful' };
  }

  async completeCourse(courseId: string): Promise<{ ok: boolean; message: string }> {
    const user = this.currentUser();
    if (!user) {
      return { ok: false, message: 'Please log in first' };
    }

    const enrollment = this.findEnrollment(courseId);
    if (!enrollment) {
      return { ok: false, message: 'Enrollment not found for this course' };
    }

    const endpoint = `${this.apiBaseUrl}/enrollments/${enrollment.id}/complete`;
    const payload = {
      userId: user.id,
      enrollmentId: enrollment.id,
      courseId,
      progress: 100
    };

    try {
      await firstValueFrom(this.http.patch(endpoint, payload));
      await this.refreshEnrollmentsFromApi();
    } catch {
      return {
        ok: false,
        message: 'Complete course request failed.'
      };
    }

    this.enrollments.update((list) =>
      list.map((item) => (item.id === enrollment.id ? { ...item, progress: 100 } : item))
    );

    return { ok: true, message: 'Course completed successfully' };
  }

  async postCourseReview(courseId: string, rating: number): Promise<{ ok: boolean; message: string; alreadyReviewed?: boolean }> {
    const user = this.currentUser();
    if (!user) {
      return { ok: false, message: 'Please log in first' };
    }

    if (!Number.isFinite(rating) || rating < 1 || rating > 5) {
      return { ok: false, message: 'Please select a rating between 1 and 5.' };
    }

    const payload = {
      rating,
      stars: rating,
      score: rating,
      review: `Rated ${rating} out of 5`,
      comment: `Rated ${rating} out of 5`
    };

    try {
      const response = await firstValueFrom(
        this.http.post<BackendReviewResponse>(`${this.apiBaseUrl}/courses/${courseId}/reviews`, payload)
      );

      return {
        ok: true,
        message: response?.message ?? response?.data?.message ?? 'Thanks for your review!'
      };
    } catch (error) {
      const httpError = error as {
        status?: number;
        error?: {
          message?: string;
        };
      };

      if (httpError?.status === 409) {
        return {
          ok: true,
          alreadyReviewed: true,
          message: httpError.error?.message ?? 'You have already reviewed this course.'
        };
      }

      return {
        ok: false,
        message: httpError?.error?.message ?? 'Failed to submit review. Please try again.'
      };
    }
  }

  clearEnrollments(): void {
    this.showEnrollSidebar.set(false);
  }
}
