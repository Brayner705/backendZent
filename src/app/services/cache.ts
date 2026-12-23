import { Injectable } from '@angular/core';

interface CacheEntry<T> {
  data: T;
  savedAt: number;
}

export interface CachedValue<T> {
  data: T;
  fresh: boolean;
}

/**
 * Caché local (localStorage) por usuario para que las pantallas muestren
 * datos al instante al navegar. Los datos se refrescan en segundo plano si
 * están caducados y se invalidan tras cualquier modificación.
 */
@Injectable({
  providedIn: 'root',
})
export class CacheService {
  /** Tiempo durante el cual la caché se considera fresca y no se vuelve a pedir. */
  static readonly TTL_MS = 60_000;

  private readonly prefix = 'zent_cache_v1';

  get<T>(name: string, maxAgeMs = CacheService.TTL_MS): CachedValue<T> | null {
    try {
      const raw = localStorage.getItem(this.key(name));
      if (!raw) return null;

      const entry = JSON.parse(raw) as CacheEntry<T>;
      if (!entry || typeof entry.savedAt !== 'number' || entry.data === undefined) return null;

      return {
        data: entry.data,
        fresh: Date.now() - entry.savedAt <= maxAgeMs,
      };
    } catch {
      return null;
    }
  }

  set<T>(name: string, data: T) {
    try {
      const entry: CacheEntry<T> = { data, savedAt: Date.now() };
      localStorage.setItem(this.key(name), JSON.stringify(entry));
    } catch {
      // Cuota llena o storage no disponible: la app sigue funcionando sin caché.
    }
  }

  remove(name: string) {
    try {
      localStorage.removeItem(this.key(name));
    } catch {
      // ignorar
    }
  }

  /** Invalida toda la caché del usuario actual. */
  clearUser() {
    this.clearByPrefix(`${this.prefix}:${this.currentUserId()}:`);
  }

  /** Limpia la caché de todos los usuarios (se usa al cerrar/iniciar sesión). */
  clearAll() {
    this.clearByPrefix(`${this.prefix}:`);
  }

  private currentUserId(): string {
    try {
      return localStorage.getItem('user_id') || 'anon';
    } catch {
      return 'anon';
    }
  }

  private key(name: string): string {
    return `${this.prefix}:${this.currentUserId()}:${name}`;
  }

  private clearByPrefix(prefix: string) {
    try {
      const keys: string[] = [];

      for (let index = 0; index < localStorage.length; index += 1) {
        const key = localStorage.key(index);
        if (key?.startsWith(prefix)) keys.push(key);
      }

      keys.forEach((key) => localStorage.removeItem(key));
    } catch {
      // ignorar
    }
  }
}
