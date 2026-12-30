import { Component, computed, effect, inject, OnInit, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { DatePipe, DecimalPipe } from '@angular/common';
import { ActivatedRoute, Router } from '@angular/router';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { NgApexchartsModule } from 'ng-apexcharts';
import { NgxMaskDirective } from 'ngx-mask';
import { IncomeService } from '../../services/income';
import { ToastService } from '../../services/toast';
import { CacheService } from '../../services/cache';
import { CurrencyService } from '../../services/currency';
import { ThemeService } from '../../services/theme';
import { StatusLoad } from '../../components/status-load/status-load';
import { ModalDirective } from '../../directives/accessible-modal';
import { isPositiveAmount, parseMaskedAmount } from '../../utils/money';
import type { MovementSummaryResponse } from '../../interfaces/api';
import type { CurrencyCode } from '../../interfaces/currency';
import type { HistoryEntry } from '../../interfaces/history';

@Component({
  selector: 'app-income',
  imports: [
    NgApexchartsModule,
    ReactiveFormsModule,
    DatePipe,
    StatusLoad,
    DecimalPipe,
    NgxMaskDirective,
    ModalDirective,
  ],
  templateUrl: './income.html',
  styleUrl: './income.css',
})
export class Income implements OnInit {
  readonly currency = inject(CurrencyService);

  private readonly incomeService = inject(IncomeService);
  private readonly toast = inject(ToastService);
  private readonly cache = inject(CacheService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly theme = inject(ThemeService);

  isloading = false;
  incomeDisplay = false;
  readonly summary = signal<MovementSummaryResponse | null>(null);

  readonly weeksForSelected = computed(
    () => this.summary()?.weeks?.[this.currency.selected()] ?? [0, 0, 0, 0, 0],
  );
  readonly totalForSelected = computed(
    () => this.summary()?.totals?.[this.currency.selected()] ?? 0,
  );
  readonly historyIncome = computed<HistoryEntry[]>(() => this.summary()?.history ?? []);
  readonly existIncome = computed(() => this.historyIncome().length > 0);

  readonly incomeForm = this.fb.group({
    nameIncome: ['', [Validators.required, Validators.minLength(2)]],
    cashIncome: ['', [Validators.required]],
    currency: ['VES' as CurrencyCode],
  });

  public series = [{ name: 'Ingresos', data: [0, 0, 0, 0, 0] }];
  public chart: any = {
    type: 'bar',
    height: 220,
    toolbar: { show: false },
    animations: {
      enabled: true,
      easing: 'easeinout',
      speed: 600,
      animateGradually: {
        enabled: false,
      },
      dynamicAnimation: {
        enabled: true,
        speed: 350,
      },
    },
  };
  public colores: any = ['#86C7ED'];
  public xaxis: any = {
    categories: ['Sem 1', 'Sem 2', 'Sem 3', 'Sem 4', 'Sem 5'],
    labels: {
      rotate: 0,
      style: {
        colors: '#9fb3c8',
        fontSize: '12px',
      },
    },
  };
  public dataLabels: any = {
    enabled: false,
  };
  public grid: any = { show: false };
  public plotOptions: any = {
    bar: { borderRadius: 6, columnWidth: '45%' },
  };

  constructor() {
    effect(() => {
      const palette = this.theme.palette();
      this.colores = [palette.accent];
      this.xaxis = {
        ...this.xaxis,
        labels: {
          rotate: 0,
          style: { colors: palette.secondaryText, fontSize: '12px' },
        },
      };
    });

    effect(() => {
      this.series = [{ name: 'Ingresos', data: [...this.weeksForSelected()] }];
    });

    this.route.queryParamMap.pipe(takeUntilDestroyed()).subscribe((params) => {
      if (params.get('nuevo') !== '1') return;

      this.openIncomeForm();
      void this.router.navigate([], {
        relativeTo: this.route,
        queryParams: {},
        replaceUrl: true,
      });
    });
  }

  ngOnInit(): void {
    const cached = this.cache.get<MovementSummaryResponse>('income');

    if (cached) {
      this.applySummary(cached.data);
      this.isloading = false;
      if (cached.fresh) return;
    } else {
      this.isloading = true;
    }

    this.incomeService.getSummary().subscribe({
      next: (data) => {
        this.applySummary(data);
        this.cache.set('income', data);
        this.isloading = false;
      },
      error: (err) => {
        console.error('Error al obtener los ingresos: ', err);
        if (!cached) this.toast.error('No se pudieron cargar los ingresos.');
        this.isloading = false;
      },
    });
  }

  private applySummary(data: MovementSummaryResponse) {
    this.summary.set(data);
  }

  saveIncome() {
    if (!this.incomeForm.valid) {
      this.incomeForm.markAllAsTouched();
      this.toast.warning('Completa el nombre y el monto del ingreso.');
      return;
    }

    const { nameIncome, cashIncome, currency } = this.incomeForm.getRawValue();
    const amount = parseMaskedAmount(cashIncome);

    if (!isPositiveAmount(amount)) {
      this.toast.warning('El monto debe ser mayor a 0.');
      return;
    }

    this.isloading = true;

    this.incomeService.add({ nameMovement: nameIncome, money: amount, currency }).subscribe({
      next: (data) => {
        this.cache.clearUser();
        this.cache.set('income', data);

        this.applySummary(data);
        this.isloading = false;
        this.incomeForm.reset();
        this.incomeDisplay = false;
        this.toast.success('Ingreso guardado.');
      },
      error: (err) => {
        console.error('Error al enviar el ingreso: ', err);
        this.toast.error(err.error?.error ?? 'No se pudo guardar el ingreso.');
        this.isloading = false;
      },
    });
  }

  closeIncomeForm() {
    this.incomeForm.reset();
    this.incomeDisplay = false;
  }

  openIncomeForm() {
    this.incomeForm.reset({
      nameIncome: '',
      cashIncome: '',
      currency: this.currency.selected(),
    });
    this.incomeDisplay = true;
  }
}
