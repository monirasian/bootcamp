export type SortOption =
  | 'newest'
  | 'price-low'
  | 'price-high'
  | 'popular'
  | 'title-az';

export interface Category {
  id: number;
  name: string;
  icon: string;
}

export interface Instructor {
  id: string;
  name: string;
  avatar: string;
}

export interface SessionType {
  type: 'Online' | 'In-person' | 'Hybrid';
  apiValue?: string;
  courseScheduleId?: number;
  modifier: number;
  seats: number;
  location?: string;
}

export interface TimeSlot {
  id: string;
  dbId?: number;
  label: string;
  sessionTypes: SessionType[];
}

export interface WeeklySchedule {
  id: string;
  dbId?: number;
  label: string;
  timeSlots: TimeSlot[];
}

export interface Course {
  id: string;
  title: string;
  shortDescription: string;
  description: string;
  image: string;
  category: string;
  topic: string;
  instructor: Instructor;
  durationWeeks: number;
  basePrice: number;
  isFeatured: boolean;
  popularity: number;
  createdAt: string;
  schedules: WeeklySchedule[];
}

export interface Profile {
  fullName: string;
  email: string;
  mobileNumber: string;
  age: number | null;
}

export interface User {
  id: string;
  username: string;
  email: string;
  password: string;
  avatar?: string;
  profileComplete?: boolean;
  profile: Profile;
}

export interface Enrollment {
  id: string;
  courseId: string;
  userId: string;
  weeklyScheduleId: string;
  timeSlotId: string;
  sessionType: SessionType['type'];
  finalPrice: number;
  progress: number;
}

export interface CatalogFilters {
  categories: string[];
  topics: string[];
  instructors: string[];
}

export interface ConflictInfo {
  enrollmentId: string;
  courseTitle: string;
  days: string;
  time: string;
}
