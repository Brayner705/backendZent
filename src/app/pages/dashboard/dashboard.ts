import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { DatePipe, DecimalPipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { priceBCV, priceParalelo } from '../../services/exchange-rate';
import { SessionService } from '../../services/session';
import { ToastService } from '../../services/toast';
import { CacheService } from '../../services/cache';
import { CurrencyService } from '../../services/currency';
import { StatusLoad } from '../../components/status-load/status-load';
import type { DashboardResponse } from '../../interfaces/api';
import type { CurrencyBalances } from '../../interfaces/currency';
import type { Goal } from '../../interfaces/goal';
import type { HistoryEntry } from '../../interfaces/history';

@Component({
  selector: 'app-dashboard',
  imports: [RouterLink, DatePipe, StatusLoad, DecimalPipe],
  templateUrl: './dashboard.html',
  styleUrl: './dashboard.css',
})
export class Dashboard implements OnInit {
  private readonly session = inject(SessionService);
  private readonly toast = inject(ToastService);
  private readonly cache = inject(CacheService);

  readonly currency = inject(CurrencyService);

  isloading = false;

  bcvPrice = priceBCV;
  paraleloPrice = priceParalelo;

  username = '';
  histories: HistoryEntry[] = [];
  existHistory = false;

  readonly balances = signal<CurrencyBalances>({ VES: 0, USD: 0, PEN: 0 });
  readonly goal = signal<Goal | null>(null);

  readonly balanceEntries = computed(() => {
    const balances = this.balances();
    const entries = this.currency.options
      .filter((option) => (balances[option.code] ?? 0) !== 0)
      .map((option) => ({ code: option.code, value: balances[option.code] }));

    return entries.length ? entries : [{ code: this.currency.selected(), value: 0 }];
  });

  get initial(): string {
    const name = this.username.trim();
    return name ? name.charAt(0).toUpperCase() : 'Z';
  }

  private applyDashboard(data: DashboardResponse) {
    this.balances.set(
      data.balances ?? {
        VES: 0,
        USD: 0,
        PEN: 0,
      },
    );
    this.username = data.username;
    this.goal.set(data.goal ?? null);
    this.histories = data.lastHistory ?? [];
    this.existHistory = this.histories.length > 0;
  }

  ngOnInit(): void {
    const cached = this.cache.get<DashboardResponse>('dashboard');

    if (cached) {
      this.applyDashboard(cached.data);
      this.isloading = false;
      if (cached.fresh) return;
    } else {
      this.isloading = true;
    }

    this.session.getDashboard().subscribe({
      next: (data) => {
        this.applyDashboard(data);
        this.cache.set('dashboard', data);
        this.isloading = false;
      },
      error: (err) => {
        console.error('Ocurrió un error con los datos: ', err);
        if (!cached) {
          this.toast.error('No se pudieron cargar los datos del tablero.');
        }
        this.isloading = false;
      },
    });
  }
}
