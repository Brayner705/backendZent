import { Component, effect, inject, OnInit } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { NgApexchartsModule } from 'ng-apexcharts';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { LoanService } from '../../services/loan';
import { ToastService } from '../../services/toast';
import { CacheService } from '../../services/cache';
import { CurrencyService } from '../../services/currency';
import { ThemeService } from '../../services/theme';
import { StatusLoad } from '../../components/status-load/status-load';
import { ConfirmDialogComponent } from '../../components/confirm-dialog/confirm-dialog';
import { NgxMaskDirective } from 'ngx-mask';
import { ModalDirective } from '../../directives/accessible-modal';
import { formatMaskedAmount, isPositiveAmount, parseMaskedAmount, round2 } from '../../utils/money';
import type { Loan as LoanModel, LoanCreate, LoanEdit } from '../../interfaces/loan';
import type { CurrencyCode } from '../../interfaces/currency';

export interface LoanTotals {
  currency: CurrencyCode;
  lent: number;
  paid: number;
  pending: number;
}

const CURRENCY_ORDER: CurrencyCode[] = ['VES', 'USD', 'PEN'];

@Component({
  selector: 'app-for-charge',
  imports: [
    NgApexchartsModule,
    ReactiveFormsModule,
    RouterLink,
    RouterLinkActive,
    StatusLoad,
    NgxMaskDirective,
    DecimalPipe,
    ModalDirective,
    ConfirmDialogComponent,
  ],
  templateUrl: './for-charge.html',
  styleUrl: './for-charge.css',
})
export class ForCharge implements OnInit {
  readonly currency = inject(CurrencyService);

  private readonly loanService = inject(LoanService);
  private readonly toast = inject(ToastService);
  private readonly cache = inject(CacheService);
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly theme = inject(ThemeService);

  loanForm = this.fb.group({
    nameLoan: ['', [Validators.required]],
    stockLoan: ['', [Validators.required]],
    categoryLoan: ['Clientes'],
    currency: ['VES' as CurrencyCode],
  });

  updateLoans = this.fb.group({
    amountPaid: ['', [Validators.required]],
  });

  nameLoan: string = '';
  totalPaidLoan: number = 0;
  totalLoan: number = 0;
  loanPercentage: number = 0;
  typeLoan: string = '';
  selectedCurrency: CurrencyCode = 'VES';
  editingLoanId: string | null = null;

  /** Lista filtrada según la categoría activa. */
  loans: LoanModel[] = [];
  /** Totales de todos los préstamos, separados por moneda. */
  loanTotals: LoanTotals[] = [];
  /** Todos los préstamos del usuario (para la gráfica). */
  private allLoans: LoanModel[] = [];

  displayCharge: number = 1;
  // 1 - Pantalla normal
  // 2 - Registrar / editar préstamo
  // 3 - Pagar préstamo
  // 4 - Confirmar eliminación

  isLoading: boolean = false;

  options = ['Todo', 'Cliente', 'Amigos', 'Otros'];
  private readonly categoryByIndex = ['', 'Clientes', 'Amigos', 'Otros'];

  activeIndex: number | null = 0;

  public series = [0, 0, 0];
  public chart: any = {
    type: 'pie',
    height: 180,
    toolbar: { show: false },
  };

  colores = ['#86C7ED', '#54A0FF', '#10AC84'];
  label = ['Clientes', 'Amigos', 'Otros'];

  legend: any = {
    fontSize: '13px',
    markers: { size: 5 },
    labels: {
      colors: '#eaf3fb',
      userSeriesColors: false,
    },
  };

  public dataLabels: any = {
    enabled: false,
  };

  constructor() {
    effect(() => {
      const palette = this.theme.palette();
      this.colores = [palette.accent, palette.chart2, palette.chart3];
      this.legend = {
        ...this.legend,
        labels: { ...this.legend.labels, colors: palette.textTitle },
      };
    });
  }

  ngOnInit(): void {
    const cached = this.cache.get<LoanModel[]>('loans');

    if (cached) {
      this.applyLoans(cached.data);
      this.isLoading = false;
      if (cached.fresh) return;
    } else {
      this.isLoading = true;
    }

    this.loanService.getAll().subscribe({
      next: (data) => {
        this.cache.set('loans', data.allLoans);
        this.applyLoans(data.allLoans);
        this.isLoading = false;
      },
      error: (err) => {
        console.error('Ha ocurrido un error: ', err);
        if (!cached) this.toast.error('No se pudieron cargar los préstamos.');
        this.isLoading = false;
      },
    });
  }

  private applyLoans(allLoans: LoanModel[]) {
    this.allLoans = allLoans;

    let client = 0;
    let friend = 0;
    let others = 0;

    allLoans.forEach((loan) => {
      switch (loan.typeLoand) {
        case 'Clientes':
          client += 1;
          break;
        case 'Amigos':
          friend += 1;
          break;
        default:
          others += 1;
          break;
      }
    });

    this.series = [client, friend, others];
    this.computeTotals();
    this.filterLoans();
  }

  /** Suma prestado, cobrado y pendiente de todos los préstamos, por moneda. */
  private computeTotals() {
    const totals = new Map<CurrencyCode, LoanTotals>();

    for (const loan of this.allLoans) {
      const currency = loan.currency || 'VES';
      const current = totals.get(currency) ?? {
        currency,
        lent: 0,
        paid: 0,
        pending: 0,
      };

      current.lent = round2(current.lent + (Number(loan.totalLoanded) || 0));
      current.paid = round2(current.paid + (Number(loan.totalPaid) || 0));
      current.pending = round2(current.lent - current.paid);
      totals.set(currency, current);
    }

    this.loanTotals = CURRENCY_ORDER.filter((currency) => totals.has(currency)).map(
      (currency) => totals.get(currency) as LoanTotals,
    );
  }

  private filterLoans() {
    const category = this.categoryByIndex[this.activeIndex ?? 0] ?? '';
    this.loans = category
      ? this.allLoans.filter((loan) => loan.typeLoand === category)
      : [...this.allLoans];
  }

  private afterMutation(allLoans: LoanModel[], message: string, resetFilter = false) {
    this.cache.clearUser();
    this.cache.set('loans', allLoans);
    this.editingLoanId = null;
    if (resetFilter) this.activeIndex = 0;
    this.applyLoans(allLoans);
    this.displayCharge = 1;
    this.toast.success(message);
  }

  selectItem(index: number) {
    this.activeIndex = index;
    this.filterLoans();
  }

  /** Monto que falta por cobrar de un préstamo. */
  remainingOf(loan: LoanModel): number {
    return round2(Math.max(0, (Number(loan.totalLoanded) || 0) - (Number(loan.totalPaid) || 0)));
  }

  openLoanForm() {
    this.editingLoanId = null;
    this.loanForm.reset({
      nameLoan: '',
      stockLoan: '',
      categoryLoan: 'Clientes',
      currency: this.currency.selected(),
    });
    this.displayCharge = 2;
  }

  openEditLoan(loan: LoanModel) {
    this.editingLoanId = loan._id;
    this.loanForm.reset({
      nameLoan: loan.nameLoand,
      stockLoan: formatMaskedAmount(loan.totalLoanded),
      categoryLoan: loan.typeLoand,
      currency: loan.currency || 'VES',
    });
    this.displayCharge = 2;
  }

  closeLoanForm() {
    this.loanForm.reset({
      nameLoan: '',
      stockLoan: '',
      categoryLoan: 'Clientes',
      currency: this.currency.selected(),
    });
    this.updateLoans.reset();
    this.displayCharge = 1;
  }

  saveLoan() {
    if (!this.loanForm.valid) {
      this.loanForm.markAllAsTouched();
      this.toast.warning('Completa el nombre y el monto del préstamo.');
      return;
    }

    const raw = this.loanForm.getRawValue();
    const amount = parseMaskedAmount(raw.stockLoan);

    if (!isPositiveAmount(amount)) {
      this.toast.warning('El monto debe ser mayor a 0.');
      return;
    }

    this.isLoading = true;
    const isEdit = Boolean(this.editingLoanId);

    if (isEdit) {
      const payload: LoanEdit = {
        nameLoand: raw.nameLoan,
        amountLoand: amount,
        typeLoand: raw.categoryLoan,
        currency: raw.currency,
      };

      this.loanService.edit(this.editingLoanId as string, payload).subscribe({
        next: (data) => {
          this.isLoading = false;
          this.loanForm.reset({
            nameLoan: '',
            stockLoan: '',
            categoryLoan: 'Clientes',
            currency: this.currency.selected(),
          });
          this.afterMutation(data.currentLoans, 'Préstamo actualizado.');
        },
        error: (err) => {
          console.error('Ha ocurrido un error: ', err);
          this.toast.error(err.error?.message ?? 'No se pudo actualizar el préstamo.');
          this.isLoading = false;
        },
      });
      return;
    }

    const payload: LoanCreate = {
      nameLoand: raw.nameLoan,
      amountLoand: amount,
      typeLoand: raw.categoryLoan,
      currency: raw.currency,
    };

    this.loanService.create(payload).subscribe({
      next: (data) => {
        this.isLoading = false;
        this.loanForm.reset({
          nameLoan: '',
          stockLoan: '',
          categoryLoan: 'Clientes',
          currency: this.currency.selected(),
        });
        this.afterMutation(data.allLoans, 'Préstamo registrado.', true);
      },
      error: (err) => {
        console.error('Ha ocurrido un error: ', err);
        this.toast.error(err.error?.message ?? 'No se pudo guardar el préstamo.');
        this.isLoading = false;
      },
    });
  }

  pay(id: string) {
    const findObject = this.loans.find((loan) => loan._id == id);

    if (!findObject) return;

    this.displayCharge = 3;

    this.nameLoan = findObject.nameLoand;
    this.totalLoan = findObject.totalLoanded;
    this.totalPaidLoan = findObject.totalPaid;
    this.loanPercentage = findObject.percentage;
    this.typeLoan = findObject.typeLoand;
    this.selectedCurrency = findObject.currency || 'VES';
    this.updateLoans.reset({ amountPaid: '' });
  }

  updateLoan() {
    if (!this.updateLoans.valid) {
      this.updateLoans.markAllAsTouched();
      this.toast.warning('Indica el monto a pagar.');
      return;
    }

    const amount = parseMaskedAmount(this.updateLoans.getRawValue().amountPaid);

    if (!isPositiveAmount(amount)) {
      this.toast.warning('El monto debe ser mayor a 0.');
      return;
    }

    this.isLoading = true;
    const objectLoan = {
      nameLoand: this.nameLoan,
      amountLoand: amount,
    };

    this.loanService.pay(objectLoan).subscribe({
      next: (data) => {
        this.isLoading = false;
        this.updateLoans.reset({ amountPaid: '' });
        this.afterMutation(data.currentLoans, 'Abono registrado.');
      },
      error: (err) => {
        this.toast.error(err.error?.message ?? 'No se pudo registrar el abono.');
        this.isLoading = false;
      },
    });
  }

  askDeleteLoan(loan: LoanModel) {
    this.editingLoanId = loan._id;
    this.nameLoan = loan.nameLoand;
    this.displayCharge = 4;
  }

  cancelDeleteLoan() {
    this.editingLoanId = null;
    this.displayCharge = 1;
  }

  confirmDeleteLoan() {
    const loanId = this.editingLoanId;
    if (!loanId) return;

    this.isLoading = true;

    this.loanService.remove(loanId).subscribe({
      next: (data) => {
        this.isLoading = false;
        this.afterMutation(data.currentLoans, 'Préstamo eliminado.');
      },
      error: (err) => {
        console.error('Ha ocurrido un error al eliminar: ', err);
        this.toast.error(err.error?.message ?? 'No se pudo eliminar el préstamo.');
        this.isLoading = false;
      },
    });
  }
}
