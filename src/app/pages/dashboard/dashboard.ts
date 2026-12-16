import { Component, computed, DOCUMENT, inject, OnDestroy, OnInit, signal } from '@angular/core';
import { DatePipe, DecimalPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { priceBCV, priceParalelo } from '../../services/exchange-rate';
import { SessionService } from '../../services/session';
import { ToastService } from '../../services/toast';
import { CacheService } from '../../services/cache';
import { CurrencyService } from '../../services/currency';
import { StatusLoad } from '../../components/status-load/status-load';
import { contrastRatio, MIN_CONTRAST } from '../../utils/contrast';
import type { DashboardResponse } from '../../interfaces/api';
import type { CurrencyBalances, CurrencyCode } from '../../interfaces/currency';
import type { Goal } from '../../interfaces/goal';
import type { HistoryEntry } from '../../interfaces/history';

const DEFAULT_BACKGROUND = '#0a1626';
const DEFAULT_TEXT = '#86c7ed';

@Component({
  selector: 'app-dashboard',
  imports: [RouterLink, DatePipe, StatusLoad, FormsModule, DecimalPipe],
  templateUrl: './dashboard.html',
  styleUrl: './dashboard.css',
})
export class Dashboard implements OnInit, OnDestroy {
  private readonly session = inject(SessionService);
  private readonly toast = inject(ToastService);
  private readonly cache = inject(CacheService);
  private readonly document = inject(DOCUMENT);

  readonly router = inject(Router);
  readonly currency = inject(CurrencyService);

  primaryColor: string = DEFAULT_BACKGROUND;
  secundaryColor: string = DEFAULT_TEXT;
  isSetting = false;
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

  changeColorBackground(event: Event) {
    const target = event.target as HTMLInputElement;
    this.primaryColor = target.value;

    const root = this.document.documentElement;
    root.style.setProperty('--backgroundMain', this.primaryColor);
    root.style.setProperty('--backgroundColor', this.primaryColor);
  }

  changeColorTitle(event: Event) {
    const target = event.target as HTMLInputElement;
    this.secundaryColor = target.value;

    this.document.documentElement.style.setProperty('--primaryText', this.secundaryColor);
  }

  applyTheme() {
    const root = this.document.documentElement;
    root.style.setProperty('--backgroundMain', this.primaryColor);
    root.style.setProperty('--backgroundColor', this.primaryColor);
    root.style.setProperty('--primaryText', this.secundaryColor);
  }

  private applyStoredTheme() {
    this.primaryColor = localStorage.getItem('backgroundColor') || DEFAULT_BACKGROUND;
    this.secundaryColor = localStorage.getItem('primaryText') || DEFAULT_TEXT;
    this.applyTheme();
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

  save() {
    const ratio = contrastRatio(this.primaryColor, this.secundaryColor);

    if (ratio < MIN_CONTRAST) {
      this.toast.error(
        `El contraste entre fondo y texto es ${ratio.toFixed(1)}:1. Necesitas al menos 4.5:1 para que la app sea legible.`,
      );
      return;
    }

    localStorage.setItem('backgroundColor', this.primaryColor);
    localStorage.setItem('primaryText', this.secundaryColor);

    this.applyTheme();
    this.isSetting = false;
    this.toast.success('Ajustes guardados.');
  }

  selectCurrency(code: CurrencyCode) {
    this.currency.setSelected(code);
  }

  ngOnInit(): void {
    this.applyStoredTheme();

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

  ngOnDestroy(): void {
    // Si se sale de ajustes sin guardar, se descartan los cambios de color.
    if (this.isSetting) this.applyStoredTheme();
  }

  setting() {
    if (this.isSetting) {
      this.applyStoredTheme();
    }

    this.isSetting = !this.isSetting;
  }

  logout() {
    this.session.logout();
    this.toast.info('Sesión cerrada.');
    this.router.navigate(['/login']);
  }
}
