import { Component, computed, effect, inject, OnInit, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { DatePipe, DecimalPipe } from '@angular/common';
import { ActivatedRoute, Router } from '@angular/router';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { NgApexchartsModule } from 'ng-apexcharts';
import { NgxMaskDirective } from 'ngx-mask';
import { SpentService } from '../../services/spent';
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
  selector: 'app-bills',
  imports: [
    ReactiveFormsModule,
    NgApexchartsModule,
    StatusLoad,
    DatePipe,
    DecimalPipe,
    NgxMaskDirective,
    ModalDirective,
  ],
  templateUrl: './bills.html',
  styleUrl: './bills.css',
})
export class Bills implements OnInit {
  readonly currency = inject(CurrencyService);

  private readonly spentService = inject(SpentService);
  private readonly toast = inject(ToastService);
  private readonly cache = inject(CacheService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly theme = inject(ThemeService);

  isLoading = false;
  billsDisplay = false;
  readonly summary = signal<MovementSummaryResponse | null>(null);

  readonly weeksForSelected = computed(
    () => this.summary()?.weeks?.[this.currency.selected()] ?? [0, 0, 0, 0, 0],
  );
  readonly totalForSelected = computed(
    () => this.summary()?.totals?.[this.currency.selected()] ?? 0,
  );
  readonly historyBills = computed<HistoryEntry[]>(() => this.summary()?.history ?? []);
  readonly existBills = computed(() => this.historyBills().length > 0);

  readonly billsForm = this.fb.group({
    nameBills: ['', [Validators.required, Validators.minLength(2)]],
    cashBills: ['', [Validators.required]],
    currency: ['VES' as CurrencyCode],
  });

  public series = [{ name: 'Gastos', data: [0, 0, 0, 0, 0] }];
  public chart: any = {
    type: 'bar',
    height: 220,
    toolbar: { show: false },
    animations: { enabled: true, easing: 'easeinout', speed: 600 },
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
  public dataLabels: any = { enabled: false };
  public plotOptions: any = {
    bar: { borderRadius: 6, columnWidth: '45%' },
  };
  public grid: any = { show: false };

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
      this.series = [{ name: 'Gastos', data: [...this.weeksForSelected()] }];
    });

    this.route.queryParamMap.pipe(takeUntilDestroyed()).subscribe((params) => {
      if (params.get('nuevo') !== '1') return;

      this.openBillsForm();
      void this.router.navigate([], {
        relativeTo: this.route,
        queryParams: {},
        replaceUrl: true,
      });
    });
  }

  ngOnInit(): void {
    const cached = this.cache.get<MovementSummaryResponse>('spent');

    if (cached) {
      this.applySummary(cached.data);
      this.isLoading = false;
      if (cached.fresh) return;
    } else {
      this.isLoading = true;
    }

    this.spentService.getSummary().subscribe({
      next: (data) => {
        this.applySummary(data);
        this.cache.set('spent', data);
        this.isLoading = false;
      },
      error: (err) => {
        console.error('Error al obtener los gastos: ', err);
        if (!cached) this.toast.error('No se pudieron cargar los gastos.');
        this.isLoading = false;
      },
    });
  }

  private applySummary(data: MovementSummaryResponse) {
    this.summary.set(data);
  }

  saveBills() {
    if (!this.billsForm.valid) {
      this.billsForm.markAllAsTouched();
      this.toast.warning('Completa el nombre y el monto del gasto.');
      return;
    }

    const { nameBills, cashBills, currency } = this.billsForm.getRawValue();
    const amount = parseMaskedAmount(cashBills);

    if (!isPositiveAmount(amount)) {
      this.toast.warning('El monto debe ser mayor a 0.');
      return;
    }

    this.isLoading = true;

    this.spentService.add({ nameSpent: nameBills, amountSpent: amount, currency }).subscribe({
      next: (data) => {
        this.cache.clearUser();
        this.cache.set('spent', data);

        this.applySummary(data);
        this.isLoading = false;
        this.billsDisplay = false;
        this.billsForm.reset();
        this.toast.success('Gasto guardado.');
      },
      error: (err) => {
        console.error('Error al guardar el gasto: ', err);
        this.toast.error(err.error?.error ?? 'No se pudo guardar el gasto.');
        this.isLoading = false;
      },
    });
  }

  closeBillsForm() {
    this.billsForm.reset();
    this.billsDisplay = false;
  }

  openBillsForm() {
    this.billsForm.reset({
      nameBills: '',
      cashBills: '',
      currency: this.currency.selected(),
    });
    this.billsDisplay = true;
  }
}
