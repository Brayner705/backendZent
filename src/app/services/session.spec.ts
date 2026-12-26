import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { authInterceptor } from '../interceptors/auth-interceptor';
import { environment } from '../../environments/environment';
import { isAuthenticated, SessionService } from './session';

describe('SessionService', () => {
  let service: SessionService;
  let httpTesting: HttpTestingController;

  beforeEach(() => {
    localStorage.clear();
    isAuthenticated.set(false);

    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideHttpClient(withInterceptors([authInterceptor])),
        provideHttpClientTesting(),
      ],
    });

    service = TestBed.inject(SessionService);
    httpTesting = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpTesting.verify();
    localStorage.clear();
    isAuthenticated.set(false);
  });

  it('restaura la sesión validando la cookie httpOnly en el backend', async () => {
    const restore = service.restoreSession();

    const req = httpTesting.expectOne(`${environment.apiUrl}auth/session`);
    expect(req.request.withCredentials).toBeTrue();
    req.flush({ userId: 'user-1', username: 'ana' });

    await restore;

    expect(isAuthenticated()).toBeTrue();
    expect(localStorage.getItem('user_id')).toBe('user-1');
    expect(localStorage.getItem('token')).toBeNull();
  });

  it('cierra la sesión local si el backend responde 401', async () => {
    localStorage.setItem('zent_session_hint', '1');
    const restore = service.restoreSession();

    const req = httpTesting.expectOne(`${environment.apiUrl}auth/session`);
    req.flush({ error: 'No autenticado' }, { status: 401, statusText: 'Unauthorized' });

    await restore;

    expect(isAuthenticated()).toBeFalse();
    expect(localStorage.getItem('user_id')).toBeNull();
    expect(localStorage.getItem('zent_session_hint')).toBeNull();
  });

  it('mantiene la sesión optimista sin red si existía una sesión previa', async () => {
    localStorage.setItem('zent_session_hint', '1');
    localStorage.setItem('user_id', 'user-1');
    const restore = service.restoreSession();

    const req = httpTesting.expectOne(`${environment.apiUrl}auth/session`);
    req.error(new ProgressEvent('offline'));

    await restore;

    expect(isAuthenticated()).toBeTrue();
    expect(localStorage.getItem('user_id')).toBe('user-1');
  });

  it('no guarda el token en localStorage y limpia el token legado', () => {
    localStorage.setItem('token', 'jwt-antiguo');

    service.saveSession('user-2');

    expect(isAuthenticated()).toBeTrue();
    expect(localStorage.getItem('token')).toBeNull();
    expect(localStorage.getItem('user_id')).toBe('user-2');
  });

  it('envía la cabecera anti-CSRF en peticiones que modifican datos', () => {
    service.saveSession('user-1');

    service.login({ username: 'ana', password: 'secreta' }).subscribe();

    const req = httpTesting.expectOne(`${environment.apiUrl}auth/user/login`);
    expect(req.request.withCredentials).toBeTrue();
    expect(req.request.headers.get('X-Requested-With')).toBe('ZentApp');
    expect(req.request.headers.has('Authorization')).toBeFalse();
    req.flush({
      message: 'ok',
      status: 'true',
      userId: 'user-1',
      username: 'ana',
      totalMoney: 0,
    });
  });

  it('al cerrar sesión limpia el estado y avisa al backend', () => {
    service.saveSession('user-1');

    service.logout();

    expect(isAuthenticated()).toBeFalse();
    expect(localStorage.getItem('user_id')).toBeNull();

    const req = httpTesting.expectOne(`${environment.apiUrl}auth/user/logout`);
    expect(req.request.withCredentials).toBeTrue();
    expect(req.request.headers.get('X-Requested-With')).toBe('ZentApp');
    req.flush({ message: 'Sesión cerrada', status: 'true' });
  });
});
