import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { DatePipe, DecimalPipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { priceBCV, priceParalelo } from '../../services/exchange-rate';
import { SessionService } from '../../services/session';
import { ToastService } from '../../services/toast';
import { CacheService } from '../../services/cache';
import { CurrencyService, type PrimaryCurrencyCode } from '../../services/currency';
import { ProfileService } from '../../services/profile';
import { StatusLoad } from '../../components/status-load/status-load';
import { round2 } from '../../utils/money';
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
  private readonly profileService = inject(ProfileService);

  readonly currency = inject(CurrencyService);

  isloading = false;
  readonly isChangingCurrency = signal(false);

  bcvPrice = priceBCV;
  paraleloPrice = priceParalelo;

  username = '';
  histories: HistoryEntry[] = [];
  existHistory = false;

  readonly balances = signal<CurrencyBalances>({ VES: 0, USD: 0, PEN: 0 });
  readonly goal = signal<Goal | null>(null);

  readonly mainBalance = computed(() => this.balances()[this.currency.selected()] ?? 0);
  readonly otherCurrency = computed<PrimaryCurrencyCode>(() =>
    this.currency.selected() === 'VES' ? 'USD' : 'VES',
  );
  readonly secondaryBalance = computed<number | null>(() => {
    const rate = this.bcvPrice();
    if (!Number.isFinite(rate) || rate <= 0) return null;

    const balance = this.mainBalance();
    return this.currency.selected() === 'VES' ? round2(balance / rate) : round2(balance * rate);
  });
  readonly penBalance = computed(() => this.balances().PEN ?? 0);

  get initial(): string {
    const name = this.username.trim();
    return name ? name.charAt(0).toUpperCase() : 'Z';
  }

  private applyDashboard(data: DashboardResponse) {
    if (data.primaryCurrency) {
      this.currency.applyPrimaryCurrency(data.primaryCurrency);
    }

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

  changePrimaryCurrency(code: PrimaryCurrencyCode) {
    if (this.isChangingCurrency() || code === this.currency.selected()) return;

    this.isChangingCurrency.set(true);

    this.profileService.updatePrimaryCurrency(code).subscribe({
      next: (data) => {
        const next = data.primaryCurrency ?? code;
        this.currency.applyPrimaryCurrency(next);
        this.cache.clearUser();

        this.session.getDashboard().subscribe({
          next: (dashboard) => {
            this.applyDashboard(dashboard);
            this.cache.set('dashboard', dashboard);
            this.isChangingCurrency.set(false);
            this.toast.success(`Moneda principal: ${this.currency.name(next)}.`);
          },
          error: (err) => {
            console.error('No se pudo recargar el tablero: ', err);
            this.isChangingCurrency.set(false);
            this.toast.success(`Moneda principal: ${this.currency.name(next)}.`);
          },
        });
      },
      error: (err) => {
        console.error('No se pudo cambiar la moneda principal: ', err);
        this.toast.error(err.error?.error ?? 'No se pudo cambiar la moneda principal.');
        this.isChangingCurrency.set(false);
      },
    });
  }
}
