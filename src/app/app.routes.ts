import { Routes } from '@angular/router';

export const routes: Routes = [
	{ path: '', loadChildren: () => import('./modules/dashboard/dashboard.module').then((m) => m.DashboardModule) },
	{ path: 'auth/login', loadChildren: () => import('./modules/login/login.module').then((m) => m.LoginModule) },
	{ path: 'auth/register', loadChildren: () => import('./modules/registration/registration.module').then((m) => m.RegistrationModule) },
	{ path: 'catalog', loadChildren: () => import('./modules/catalog/catalog.module').then((m) => m.CatalogModule) },
	{ path: 'course/:id', loadChildren: () => import('./modules/course-detail/course-detail.module').then((m) => m.CourseDetailModule) },
	{ path: 'profile', loadChildren: () => import('./modules/profile/profile.module').then((m) => m.ProfileModule) },
	{ path: '**', redirectTo: '' }
];
