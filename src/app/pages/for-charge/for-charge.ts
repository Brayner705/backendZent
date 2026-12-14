import { Component, inject, OnInit } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { NgApexchartsModule } from 'ng-apexcharts';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { currentBalance } from '../../services/balance';
import { LoanService } from '../../services/loan';
import { ToastService } from '../../services/toast';
import { StatusLoad } from '../../components/status-load/status-load';
import { NgxMaskDirective } from 'ngx-mask';
import { ModalDirective } from '../../directives/accessible-modal';
import { isPositiveAmount, parseMaskedAmount } from '../../utils/money';
import type { Loan as LoanModel } from '../../interfaces/loan';

@Component({
  selector: 'app-for-charge',
  imports: [
    NgApexchartsModule,
    ReactiveFormsModule,
    StatusLoad,
    NgxMaskDirective,
    DecimalPipe,
    ModalDirective,
  ],
  templateUrl: './for-charge.html',
  styleUrl: './for-charge.css',
})
export class ForCharge implements OnInit {
  private readonly loanService = inject(LoanService);
  private readonly toast = inject(ToastService);
  private readonly fb = inject(NonNullableFormBuilder);
  loanForm = this.fb.group({
    nameLoan: ['', [Validators.required]],
    stockLoan: ['', [Validators.required]],
    categoryLoan: ['Clientes'],
  });
  ifPay: boolean = false;
  currentBalanceShow = currentBalance;
  updateLoans = this.fb.group({
    amountPaid: ['', [Validators.required]],
  });

  nameLoan: string = '';
  totalPaidLoan: number = 0;
  totalLoan: number = 0;
  loanPercentage: number = 0;
  typeLoan: string = '';

  loans: LoanModel[] = [];

  porcentaje: number = 58;
  displayCharge: number = 1;
  // 1 - Pantalla normal
  // 2 - Registrar prestamo
  // 3 - Pagar prestamo

  isLoading: boolean = false;

  options = ['Todo', 'Cliente', 'Amigos', 'Otros'];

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
    enabled: false, // Asegúrate de que estén activados
  };

  selectItem(index: number) {
    this.activeIndex = index;
    this.loans = [];
    this.isLoading = true;
    let client = 0;
    let friend = 0;
    let others = 0;

    if (this.activeIndex == 0) {
      this.loanService.getAll().subscribe({
        next: (data) => {
          this.loans = data.allLoans;
          this.loans.forEach((loan) => {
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
          this.isLoading = false;
        },
        error: (err) => {
          console.error('Ha ocurrido un error: ', err);
          this.isLoading = false;
        },
      });
    }
    if (this.activeIndex == 1) {
      this.loanService.getByType('Clientes').subscribe({
        next: (data) => {
          this.loans = data.loan;
          this.series = [this.loans.length, 0, 0];

          this.isLoading = false;
        },
        error: (err) => {
          console.error('Ha ocurrido un error: ', err);
          this.isLoading = false;
        },
      });
    }
    if (this.activeIndex == 2) {
      this.loanService.getByType('Amigos').subscribe({
        next: (data) => {
          this.loans = data.loan;
          this.series = [0, this.loans.length, 0];
          this.isLoading = false;
        },
        error: (err) => {
          console.error('Ha ocurrido un error: ', err);
          this.isLoading = false;
        },
      });
    }
    if (this.activeIndex == 3) {
      this.loanService.getByType('Otros').subscribe({
        next: (data) => {
          this.loans = data.loan;
          this.series = [0, 0, this.loans.length];
          this.isLoading = false;
        },
        error: (err) => {
          console.error('Ha ocurrido un error: ', err);
          this.isLoading = false;
        },
      });
    }
  }

  ngOnInit(): void {
    this.isLoading = true;
    // Load all loans
    this.loanService.getAll().subscribe({
      next: (data) => {
        let client = 0;
        let friend = 0;
        let others = 0;
        this.loans = data.allLoans;
        this.loans.forEach((loan) => {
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
        this.isLoading = false;
      },
      error: (err) => {
        console.error('Ha ocurrido un error: ', err);
        this.isLoading = false;
      },
    });
  }

  openLoanForm() {
    this.displayCharge = 2;
  }
  closeLoanForm() {
    this.loanForm.reset({
      nameLoan: '',
      stockLoan: '',
      categoryLoan: 'Clientes',
    });
    this.displayCharge = 1;
  }
  saveLoan() {
    if (!this.loanForm.valid) {
      this.loanForm.markAllAsTouched();
      this.toast.warning('Completa el nombre y el monto del préstamo.');
      return;
    }

    const amount = parseMaskedAmount(this.loanForm.getRawValue().stockLoan);

    if (!isPositiveAmount(amount)) {
      this.toast.warning('El monto debe ser mayor a 0.');
      return;
    }

    this.isLoading = true;
    const objectLoan = {
      nameLoand: this.loanForm.getRawValue().nameLoan,
      amountLoand: amount,
      typeLoand: this.loanForm.getRawValue().categoryLoan,
    };

    this.loanService.create(objectLoan).subscribe({
      next: (data) => {
        this.loans = data.allLoans;
        this.selectItem(0);

        this.displayCharge = 1;
        this.loanForm.reset({
          nameLoan: '',
          stockLoan: '',
          categoryLoan: 'Clientes',
        });
        this.toast.success('Préstamo registrado.');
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
      currentCoin: localStorage.getItem('coinSelected') || 'Bs',
    };

    this.loanService.pay(objectLoan).subscribe({
      next: (data) => {
        this.loans = data.currentLoans;
        this.isLoading = false;

        this.updateLoans.reset();
        this.displayCharge = 1;
        this.toast.success('Abono registrado.');
      },
      error: (err) => {
        this.toast.error(err.error?.message ?? 'No se pudo registrar el abono.');
        this.isLoading = false;
      },
    });
  }
}
