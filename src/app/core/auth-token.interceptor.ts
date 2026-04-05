import { HttpInterceptorFn } from '@angular/common/http';
import { getStoredAuthToken } from './auth-token.storage';

export const authTokenInterceptor: HttpInterceptorFn = (request, next) => {
  const token = getStoredAuthToken();
  if (!token) {
    return next(request);
  }

  const isApiRequest =
    request.url.startsWith('/api') || request.url.includes('api.redclass.redberryinternship.ge/api');
  const isLoginRequest = request.url.endsWith('/login');
  const isRegisterRequest = request.url.endsWith('/register');

  if (!isApiRequest || isLoginRequest || isRegisterRequest || request.headers.has('Authorization')) {
    return next(request);
  }

  return next(
    request.clone({
      setHeaders: {
        Authorization: `Bearer ${token}`
      }
    })
  );
};
