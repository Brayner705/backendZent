import { Component, inject, OnInit } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { currentBalance } from '../../services/balance';
import { DebtService } from '../../services/debt';
import { ToastService } from '../../services/toast';
import { StatusLoad } from '../../components/status-load/status-load';
import { NgxMaskDirective } from 'ngx-mask';
import { ModalDirective } from '../../directives/accessible-modal';
import { isPositiveAmount, parseMaskedAmount } from '../../utils/money';
import type { Debt, DebtsInterface, DebtUpdateInterface } from '../../interfaces/debts';

@Component({
  selector: 'app-debts',
  imports: [ReactiveFormsModule, StatusLoad, NgxMaskDirective, DecimalPipe, ModalDirective],
  templateUrl: './debts.html',
  styleUrl: './debts.css',
})
export class Debts implements OnInit {
  isLoading: boolean = false;
  private readonly debtService = inject(DebtService);
  private readonly toast = inject(ToastService);
  private readonly fb = inject(NonNullableFormBuilder);
  porcentaje: number = 0;
  readonly DebtsForm = this.fb.group({
    nameDebts: ['', [Validators.required]],
    totalDebt: ['', [Validators.required]],
    interestOption: [0],
    percentageInterest: [0],
  });
  readonly updateDebt = this.fb.group({
    amountPaid: ['', [Validators.required]],
  });
  displayDebts: number = 0;
  // 1 - Show debts
  // 2 - add debt
  // 3 - Paid debt
  // 0 - Without debts
  currentBalanceShow = currentBalance;

  nameDebt: string = '';
  totalPaid: number = 0;
  totalDebt: number = 0;
  totalOriginal: number = 0;

  allDebts: Debt[] = [];

  typeDebts: boolean = false;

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
    this.isLoading = true;
    // Obtaining all Debts
    this.debtService.getAll().subscribe({
      next: (data) => {
        this.allDebts = data.userDebts;
        this.displayDebts = this.allDebts.length > 0 ? 1 : 0;
        this.isLoading = false;
      },
      error: (err) => {
        console.error('hubo un error: ', err);
        this.toast.error('No se pudieron cargar las deudas.');
        this.isLoading = false;
      },
    });
  }

  openDebtsForm() {
    this.displayDebts = 2;
  }

  openDebts(id: string) {
    const findObject = this.allDebts.find((debt) => debt._id == id);

    if (!findObject) return;

    this.displayDebts = 3;

    this.nameDebt = findObject.nameDebts;
    this.totalPaid = findObject.totalPaid;
    this.totalDebt = findObject.totalDebt;
    this.totalOriginal = findObject.saveDebtTotal;
    this.porcentaje = findObject.percentagePaid;
  }
  closeDebt() {
    this.displayDebts = 1;
    this.updateDebt.reset({
      amountPaid: '',
    });
  }

  closeDebtsForm() {
    this.DebtsForm.reset({
      nameDebts: '',
      totalDebt: '',
      interestOption: 0,
      percentageInterest: 0,
    });
    this.typeDebts = false;
    this.displayDebts = this.allDebts.length > 0 ? 1 : 0;
  }

  saveDebts() {
    if (!this.DebtsForm.valid) {
      this.DebtsForm.markAllAsTouched();
      this.toast.warning('Completa el nombre y el monto de la deuda.');
      return;
    }

    const totalDebt = parseMaskedAmount(this.DebtsForm.getRawValue().totalDebt);
    const interestOption = Number(this.DebtsForm.getRawValue().interestOption ?? 0);
    const percentageInterest = Number(this.DebtsForm.getRawValue().percentageInterest ?? 0);

    if (!isPositiveAmount(totalDebt)) {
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

    this.isLoading = true;
    const dataDebts: DebtsInterface = {
      nameDebts: this.DebtsForm.getRawValue().nameDebts,
      totalDebt,
      interestOption,
      percentageInterest: interestOption === 1 ? percentageInterest : 0,
    };

    this.debtService.add(dataDebts).subscribe({
      next: (data) => {
        this.allDebts = data.userDebts;
        this.isLoading = false;

        this.DebtsForm.reset({
          nameDebts: '',
          totalDebt: '',
          interestOption: 0,
          percentageInterest: 0,
        });
        this.displayDebts = 1;
        this.toast.success('Deuda registrada.');
      },
      error: (err) => {
        console.error('Ocurrio un error: ', err.error);
        this.toast.error(err.error?.message ?? 'No se pudo guardar la deuda.');
        this.isLoading = false;
      },
    });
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
      coinSelected: localStorage.getItem('coinSelected') || 'Bs',
    };

    this.debtService.update(update).subscribe({
      next: (data) => {
        this.allDebts = data.currentDebts;
        this.isLoading = false;

        this.updateDebt.reset({ amountPaid: '' });
        this.displayDebts = 1;
        this.toast.success('Abono registrado.');
      },
      error: (err) => {
        console.error('Ocurrio un error al actualizar: ', err.error);
        this.toast.error(err.error?.message ?? 'No se pudo registrar el abono.');
        this.isLoading = false;
      },
    });
  }
}
