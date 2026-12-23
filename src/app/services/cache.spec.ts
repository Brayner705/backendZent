import { TestBed } from '@angular/core/testing';
import { CacheService } from './cache';

describe('CacheService', () => {
  let cache: CacheService;

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({});
    cache = TestBed.inject(CacheService);
  });

  afterEach(() => {
    localStorage.clear();
  });

  it('guarda y devuelve datos frescos por usuario', () => {
    localStorage.setItem('user_id', 'user-a');
    cache.set('debts', [{ name: 'Tarjeta' }]);

    const cached = cache.get<{ name: string }[]>('debts');

    expect(cached?.fresh).toBeTrue();
    expect(cached?.data[0].name).toBe('Tarjeta');

    expect(cache.get('debts', -1)?.fresh).toBeFalse();
  });

  it('aísla la caché entre usuarios y limpia solo la del usuario actual', () => {
    localStorage.setItem('user_id', 'user-a');
    cache.set('dashboard', { username: 'A' });

    localStorage.setItem('user_id', 'user-b');
    cache.set('dashboard', { username: 'B' });

    cache.clearUser();

    expect(cache.get('dashboard')).toBeNull();

    localStorage.setItem('user_id', 'user-a');
    expect(cache.get('dashboard')?.data).toEqual({ username: 'A' });

    cache.clearAll();

    localStorage.setItem('user_id', 'user-b');
    expect(cache.get('dashboard')).toBeNull();
  });

  it('ignora entradas corruptas', () => {
    localStorage.setItem('user_id', 'user-a');
    localStorage.setItem('zent_cache_v1:user-a:income', '{roto');

    expect(cache.get('income')).toBeNull();
  });
});
