import { Course, Instructor, User } from './bootcamp.models';

const instructors: Instructor[] = [
  { id: 'i1', name: 'Nino K.', avatar: 'https://i.pravatar.cc/80?img=5' },
  { id: 'i2', name: 'Luka M.', avatar: 'https://i.pravatar.cc/80?img=11' },
  { id: 'i3', name: 'Saba D.', avatar: 'https://i.pravatar.cc/80?img=21' },
  { id: 'i4', name: 'Mariam T.', avatar: 'https://i.pravatar.cc/80?img=32' }
];

const scheduleTemplate = [
  {
    id: 'mw',
    label: 'Monday - Wednesday',
    timeSlots: [
      {
        id: 'morning',
        label: 'Morning (9:00 AM - 11:00 AM)',
        sessionTypes: [
          { type: 'Online' as const, modifier: 0, seats: 8 },
          { type: 'In-person' as const, modifier: 50, seats: 3, location: 'Tbilisi Campus A' },
          { type: 'Hybrid' as const, modifier: 30, seats: 5, location: 'Tbilisi Campus A' }
        ]
      },
      {
        id: 'evening',
        label: 'Evening (6:00 PM - 8:00 PM)',
        sessionTypes: [
          { type: 'Online' as const, modifier: 0, seats: 20 },
          { type: 'In-person' as const, modifier: 50, seats: 0, location: 'Tbilisi Campus B' },
          { type: 'Hybrid' as const, modifier: 30, seats: 2, location: 'Tbilisi Campus B' }
        ]
      }
    ]
  },
  {
    id: 'tt',
    label: 'Tuesday - Thursday',
    timeSlots: [
      {
        id: 'afternoon',
        label: 'Afternoon (2:00 PM - 4:00 PM)',
        sessionTypes: [
          { type: 'Online' as const, modifier: 0, seats: 10 },
          { type: 'In-person' as const, modifier: 50, seats: 6, location: 'Batumi Lab' },
          { type: 'Hybrid' as const, modifier: 30, seats: 4, location: 'Batumi Lab' }
        ]
      },
      {
        id: 'weekend',
        label: 'Weekend Only (Saturday - Sunday)',
        sessionTypes: [
          { type: 'Online' as const, modifier: 0, seats: 15 },
          { type: 'In-person' as const, modifier: 50, seats: 1, location: 'Kutaisi Hall' },
          { type: 'Hybrid' as const, modifier: 30, seats: 7, location: 'Kutaisi Hall' }
        ]
      }
    ]
  }
];

export const courses: Course[] = [
  {
    id: 'c1',
    title: 'React From Zero to Product',
    shortDescription: 'Build modern SPAs with reusable components, hooks, and routing.',
    description:
      'A practical project-based course where you learn React fundamentals, architecture, and deployment.',
    image: 'https://images.unsplash.com/photo-1633356122102-3fe601e05bd2?auto=format&fit=crop&w=1200&q=60',
    category: 'Development',
    topic: 'React',
    instructor: instructors[0],
    durationWeeks: 8,
    basePrice: 220,
    isFeatured: true,
    popularity: 94,
    createdAt: '2026-01-15',
    schedules: scheduleTemplate
  },
  {
    id: 'c2',
    title: 'Python for Data Careers',
    shortDescription: 'Learn core Python, pandas, and practical data workflows.',
    description: 'Covers data analysis, transformation, and visualization pipelines in Python.',
    image: 'https://images.unsplash.com/photo-1526379095098-d400fd0bf935?auto=format&fit=crop&w=1200&q=60',
    category: 'Data Science',
    topic: 'Python',
    instructor: instructors[1],
    durationWeeks: 10,
    basePrice: 260,
    isFeatured: true,
    popularity: 91,
    createdAt: '2026-02-10',
    schedules: scheduleTemplate
  },
  {
    id: 'c3',
    title: 'UI/UX Design Essentials',
    shortDescription: 'Master interface design, user flows, and prototyping.',
    description: 'Hands-on UI/UX course with Figma-based assignments and portfolio output.',
    image: 'https://images.unsplash.com/photo-1558655146-d09347e92766?auto=format&fit=crop&w=1200&q=60',
    category: 'Design',
    topic: 'UI/UX',
    instructor: instructors[2],
    durationWeeks: 6,
    basePrice: 180,
    isFeatured: true,
    popularity: 88,
    createdAt: '2026-01-25',
    schedules: scheduleTemplate
  },
  {
    id: 'c4',
    title: 'Digital Marketing Strategy',
    shortDescription: 'Create campaigns and measure channel performance.',
    description: 'Covers SEO, paid channels, lifecycle funnels, and analytics dashboards.',
    image: 'https://images.unsplash.com/photo-1460925895917-afdab827c52f?auto=format&fit=crop&w=1200&q=60',
    category: 'Marketing',
    topic: 'Digital Marketing',
    instructor: instructors[3],
    durationWeeks: 7,
    basePrice: 210,
    isFeatured: false,
    popularity: 80,
    createdAt: '2026-03-01',
    schedules: scheduleTemplate
  },
  {
    id: 'c5',
    title: 'Business Analytics Fundamentals',
    shortDescription: 'Use data to support product and business decisions.',
    description: 'Intro to KPI design, dashboards, and storytelling for stakeholders.',
    image: 'https://images.unsplash.com/photo-1556740749-887f6717d7e4?auto=format&fit=crop&w=1200&q=60',
    category: 'Business',
    topic: 'Analytics',
    instructor: instructors[0],
    durationWeeks: 5,
    basePrice: 170,
    isFeatured: false,
    popularity: 75,
    createdAt: '2026-02-18',
    schedules: scheduleTemplate
  }
];

export const categories = ['Development', 'Design', 'Business', 'Marketing', 'Data Science'];

export const topicsByCategory: Record<string, string[]> = {
  Development: ['React', 'Angular', 'Node.js'],
  Design: ['UI/UX', 'Design Systems', 'Branding'],
  Business: ['Analytics', 'Operations', 'Leadership'],
  Marketing: ['Digital Marketing', 'SEO', 'Content Strategy'],
  'Data Science': ['Python', 'Machine Learning', 'SQL']
};

export const seedUser: User = {
  id: 'u1',
  username: 'demo_user',
  email: 'demo@bootcamp.io',
  password: '123',
  avatar: 'https://i.pravatar.cc/120?img=12',
  profileComplete: false,
  profile: {
    fullName: '',
    email: 'demo@bootcamp.io',
    mobileNumber: '',
    age: null
  }
};
