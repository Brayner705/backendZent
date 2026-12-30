import { Component, inject, OnInit } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { NgxMaskDirective } from 'ngx-mask';
import { DebtService } from '../../services/debt';
import { ToastService } from '../../services/toast';
import { CacheService } from '../../services/cache';
import { CurrencyService } from '../../services/currency';
import { StatusLoad } from '../../components/status-load/status-load';
import { ConfirmDialogComponent } from '../../components/confirm-dialog/confirm-dialog';
import { ModalDirective } from '../../directives/accessible-modal';
import {
  formatMaskedAmount,
  isPositiveAmount,
  parseMaskedAmount,
  round2,
} from '../../utils/money';
import type {
  Debt,
  DebtEditInterface,
  DebtsInterface,
  DebtUpdateInterface,
} from '../../interfaces/debts';
import type { CurrencyCode } from '../../interfaces/currency';

export interface DebtTotals {
  currency: CurrencyCode;
  pending: number;
  paid: number;
  original: number;
}

const CURRENCY_ORDER: CurrencyCode[] = ['VES', 'USD', 'PEN'];

@Component({
  selector: 'app-debts',
  imports: [
    ReactiveFormsModule,
    RouterLink,
    RouterLinkActive,
    StatusLoad,
    NgxMaskDirective,
    DecimalPipe,
    ModalDirective,
    ConfirmDialogComponent,
  ],
  templateUrl: './debts.html',
  styleUrl: './debts.css',
})
export class Debts implements OnInit {
  readonly currency = inject(CurrencyService);

  private readonly debtService = inject(DebtService);
  private readonly toast = inject(ToastService);
  private readonly cache = inject(CacheService);
  private readonly fb = inject(NonNullableFormBuilder);

  isLoading = false;

  /** 0 vacío, 1 lista, 2 formulario (crear/editar), 3 abono, 4 confirmar eliminación */
  displayDebts = 0;

  selectedDebt: Debt | null = null;
  editingDebtId: string | null = null;

  porcentaje = 0;
  nameDebt = '';
  totalPaid = 0;
  totalDebt = 0;
  totalOriginal = 0;
  selectedCurrency: CurrencyCode = 'VES';

  allDebts: Debt[] = [];
  debtTotals: DebtTotals[] = [];
  typeDebts = false;

  readonly DebtsForm = this.fb.group({
    nameDebts: ['', [Validators.required]],
    totalDebt: ['', [Validators.required]],
    interestOption: [0],
    percentageInterest: [0],
    currency: ['VES' as CurrencyCode],
  });

  readonly updateDebt = this.fb.group({
    amountPaid: ['', [Validators.required]],
  });

  constructor() {
    this.DebtsForm.controls.interestOption.valueChanges.subscribe((valor) => {
      const interestControl = this.DebtsForm.controls.percentageInterest;

      this.typeDebts = valor === 1;

      if (this.typeDebts) {
        interestControl.setValidators([Validators.required, Validators.min(1)]);
      } else {
        interestControl.clearValidators();
      }

      interestControl.patchValue(0);
      interestControl.updateValueAndValidity();
    });
  }

  ngOnInit(): void {
    const cached = this.cache.get<Debt[]>('debts');

    if (cached) {
      this.applyDebts(cached.data);
      this.isLoading = false;
      if (cached.fresh) return;
    } else {
      this.isLoading = true;
    }

    this.debtService.getAll().subscribe({
      next: (data) => {
        this.cache.set('debts', data.userDebts);
        this.applyDebts(data.userDebts);
        this.isLoading = false;
      },
      error: (err) => {
        console.error('hubo un error: ', err);
        if (!cached) this.toast.error('No se pudieron cargar las deudas.');
        this.isLoading = false;
      },
    });
  }

  private applyDebts(debts: Debt[]) {
    this.allDebts = debts;
    this.computeTotals();

    if (this.displayDebts === 0 || this.displayDebts === 1) {
      this.displayDebts = debts.length > 0 ? 1 : 0;
    }
  }

  /** Suma pendiente, pagado y original de todas las deudas, separado por moneda. */
  private computeTotals() {
    const totals = new Map<CurrencyCode, DebtTotals>();

    for (const debt of this.allDebts) {
      const currency = debt.currency || 'VES';
      const current = totals.get(currency) ?? {
        currency,
        pending: 0,
        paid: 0,
        original: 0,
      };

      current.pending = round2(current.pending + (Number(debt.totalDebt) || 0));
      current.paid = round2(current.paid + (Number(debt.totalPaid) || 0));
      current.original = round2(current.original + (Number(debt.saveDebtTotal) || 0));
      totals.set(currency, current);
    }

    this.debtTotals = CURRENCY_ORDER.filter((currency) => totals.has(currency)).map(
      (currency) => totals.get(currency) as DebtTotals,
    );
  }

  private afterMutation(debts: Debt[], message: string) {
    this.cache.clearUser();
    this.cache.set('debts', debts);
    this.selectedDebt = null;
    this.editingDebtId = null;
    this.allDebts = debts;
    this.computeTotals();
    this.displayDebts = debts.length > 0 ? 1 : 0;
    this.toast.success(message);
  }

  openDebtsForm() {
    this.editingDebtId = null;
    this.typeDebts = false;
    this.DebtsForm.controls.percentageInterest.clearValidators();
    this.DebtsForm.controls.percentageInterest.updateValueAndValidity();
    this.DebtsForm.reset({
      nameDebts: '',
      totalDebt: '',
      interestOption: 0,
      percentageInterest: 0,
      currency: this.currency.selected(),
    });
    this.displayDebts = 2;
  }

  openEditDebt(debt: Debt) {
    this.editingDebtId = debt._id;
    this.selectedDebt = debt;
    this.typeDebts = debt.interest === 1;

    const interestControl = this.DebtsForm.controls.percentageInterest;
    if (this.typeDebts) {
      interestControl.setValidators([Validators.required, Validators.min(1)]);
    } else {
      interestControl.clearValidators();
    }
    interestControl.updateValueAndValidity();

    this.DebtsForm.reset(
      {
        nameDebts: debt.nameDebts,
        totalDebt: formatMaskedAmount(debt.saveDebtTotal),
        interestOption: debt.interest,
        percentageInterest: debt.percentageInterest,
        currency: debt.currency,
      },
      { emitEvent: false },
    );
    this.displayDebts = 2;
  }

  closeDebtsForm() {
    this.DebtsForm.reset({
      nameDebts: '',
      totalDebt: '',
      interestOption: 0,
      percentageInterest: 0,
      currency: this.currency.selected(),
    });
    this.editingDebtId = null;
    this.selectedDebt = null;
    this.typeDebts = false;
    this.displayDebts = this.allDebts.length > 0 ? 1 : 0;
  }

  saveDebts() {
    if (!this.DebtsForm.valid) {
      this.DebtsForm.markAllAsTouched();
      this.toast.warning('Completa el nombre y el monto de la deuda.');
      return;
    }

    const raw = this.DebtsForm.getRawValue();
    const totalDebtAmount = parseMaskedAmount(raw.totalDebt);
    const interestOption = Number(raw.interestOption ?? 0);
    const percentageInterest = Number(raw.percentageInterest ?? 0);

    if (!isPositiveAmount(totalDebtAmount)) {
      this.toast.warning('El monto debe ser mayor a 0.');
      return;
    }

    if (
      interestOption === 1 &&
      (!Number.isFinite(percentageInterest) || percentageInterest <= 0 || percentageInterest > 100)
    ) {
      this.toast.warning('El porcentaje de interés debe estar entre 1 y 100.');
      return;
    }

    const payload: DebtsInterface = {
      nameDebts: raw.nameDebts,
      totalDebt: totalDebtAmount,
      interestOption,
      percentageInterest: interestOption === 1 ? percentageInterest : 0,
      currency: raw.currency,
    };

    const isEdit = Boolean(this.editingDebtId);
    this.isLoading = true;

    const request$ = isEdit
      ? this.debtService.edit(this.editingDebtId as string, payload as DebtEditInterface)
      : this.debtService.add(payload);

    request$.subscribe({
      next: (data) => {
        this.isLoading = false;
        this.DebtsForm.reset({
          nameDebts: '',
          totalDebt: '',
          interestOption: 0,
          percentageInterest: 0,
          currency: this.currency.selected(),
        });
        this.typeDebts = false;
        this.afterMutation(data.userDebts, isEdit ? 'Deuda actualizada.' : 'Deuda registrada.');
      },
      error: (err) => {
        console.error('Ocurrio un error: ', err.error);
        this.toast.error(err.error?.message ?? 'No se pudo guardar la deuda.');
        this.isLoading = false;
      },
    });
  }

  openDebts(id: string) {
    const findObject = this.allDebts.find((debt) => debt._id == id);

    if (!findObject) return;

    this.selectedDebt = findObject;
    this.nameDebt = findObject.nameDebts;
    this.totalPaid = findObject.totalPaid;
    this.totalDebt = findObject.totalDebt;
    this.totalOriginal = findObject.saveDebtTotal;
    this.porcentaje = findObject.percentagePaid;
    this.selectedCurrency = findObject.currency || 'VES';
    this.updateDebt.reset({ amountPaid: '' });
    this.displayDebts = 3;
  }

  closeDebt() {
    this.updateDebt.reset({ amountPaid: '' });
    this.selectedDebt = null;
    this.displayDebts = this.allDebts.length > 0 ? 1 : 0;
  }

  updateDebts() {
    if (!this.updateDebt.valid) {
      this.updateDebt.markAllAsTouched();
      this.toast.warning('Indica el monto a pagar.');
      return;
    }

    const amountPaid = parseMaskedAmount(this.updateDebt.getRawValue().amountPaid);

    if (!isPositiveAmount(amountPaid)) {
      this.toast.warning('El monto debe ser mayor a 0.');
      return;
    }

    this.isLoading = true;
    const update: DebtUpdateInterface = {
      nameDebt: this.nameDebt,
      amountPaid,
    };

    this.debtService.update(update).subscribe({
      next: (data) => {
        this.isLoading = false;
        this.updateDebt.reset({ amountPaid: '' });
        this.afterMutation(data.currentDebts, 'Abono registrado.');
      },
      error: (err) => {
        console.error('Ocurrio un error al actualizar: ', err.error);
        this.toast.error(err.error?.message ?? 'No se pudo registrar el abono.');
        this.isLoading = false;
      },
    });
  }

  askDeleteDebt(debt: Debt) {
    this.selectedDebt = debt;
    this.displayDebts = 4;
  }

  cancelDeleteDebt() {
    this.selectedDebt = null;
    this.displayDebts = this.allDebts.length > 0 ? 1 : 0;
  }

  confirmDeleteDebt() {
    const debt = this.selectedDebt;
    if (!debt) return;

    this.isLoading = true;

    this.debtService.remove(debt._id).subscribe({
      next: (data) => {
        this.isLoading = false;
        this.afterMutation(data.userDebts, 'Deuda eliminada.');
      },
      error: (err) => {
        console.error('Ocurrio un error al eliminar: ', err.error);
        this.toast.error(err.error?.message ?? 'No se pudo eliminar la deuda.');
        this.isLoading = false;
      },
    });
  }
}
