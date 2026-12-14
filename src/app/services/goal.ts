import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { environment } from '../../environments/environment';
import type { GoalsResponse } from '../interfaces/api';
import type { GoalCreate, GoalUpdate } from '../interfaces/goal';

@Injectable({
  providedIn: 'root',
})
export class GoalService {
  private readonly http = inject(HttpClient);
  private readonly url = `${environment.apiUrl}goal`;

  getAll() {
    return this.http.get<GoalsResponse>(this.url);
  }

  create(data: GoalCreate) {
    return this.http.post<GoalsResponse>(this.url, data);
  }

  update(data: GoalUpdate) {
    return this.http.put<GoalsResponse>(this.url, data);
  }
}
