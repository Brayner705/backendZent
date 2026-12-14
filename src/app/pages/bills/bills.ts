import { Component, effect, inject, signal, OnInit } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { NgApexchartsModule } from 'ng-apexcharts';
import { SpentService } from '../../services/spent';
import { ToastService } from '../../services/toast';
import { DatePipe, DecimalPipe } from '@angular/common';
import { StatusLoad } from '../../components/status-load/status-load';
import { NgxMaskDirective } from 'ngx-mask';
import { ModalDirective } from '../../directives/accessible-modal';
import { isPositiveAmount, parseMaskedAmount } from '../../utils/money';
import type { HistoryEntry } from '../../interfaces/history';

@Component({
  selector: 'app-bills',
  imports: [
    ReactiveFormsModule,
    NgApexchartsModule,
    DatePipe,
    StatusLoad,
    DecimalPipe,
    NgxMaskDirective,
    ModalDirective,
  ],
  templateUrl: './bills.html',
  styleUrl: './bills.css',
})
export class Bills implements OnInit {
  coinSelected = localStorage.getItem('coinSelected');
  private readonly spentService = inject(SpentService);
  private readonly toast = inject(ToastService);
  private readonly fb = inject(NonNullableFormBuilder);
  readonly billsForm = this.fb.group({
    nameBills: ['', [Validators.required, Validators.minLength(2)]],
    cashBills: ['', [Validators.required]],
  });
  totalBills = signal(0);
  existBills: boolean = false;
  historyBills: HistoryEntry[] = [];
  week1 = signal(0);
  week2 = signal(0);
  week3 = signal(0);
  week4 = signal(0);
  week5 = signal(0);
  isLoading: boolean = false;

  constructor() {
    effect(() => {
      const data = [this.week1(), this.week2(), this.week3(), this.week4(), this.week5()];

      // update reference

      this.series = [
        {
          name: 'Gastos',
          data: data,
        },
      ];
    });
  }

  billsDisplay: boolean = false;

  series: { name: string; data: number[] }[] = [];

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

  ngOnInit(): void {
    this.isLoading = true;
    this.spentService.getSummary().subscribe({
      next: (data) => {
        this.existBills = Boolean(data.status);

        // Update total Bills
        this.totalBills.set(data.totalSpent);

        // Update Bills history
        this.historyBills = data.history;

        //Update graphic
        this.week1.set(data.week1);
        this.week2.set(data.week2);
        this.week3.set(data.week3);
        this.week4.set(data.week4);
        this.week5.set(data.week5);
        this.isLoading = false;
      },
      error: (err) => {
        console.error(`Error: `, err.error.status);
        this.isLoading = false;
      },
    });
  }

  saveBills() {
    if (!this.billsForm.valid) {
      this.billsForm.markAllAsTouched();
      this.toast.warning('Completa el nombre y el monto del gasto.');
      return;
    }

    const amount = parseMaskedAmount(this.billsForm.getRawValue().cashBills);

    if (!isPositiveAmount(amount)) {
      this.toast.warning('El monto debe ser mayor a 0.');
      return;
    }

    this.isLoading = true;
    const sendBills = {
      nameSpent: this.billsForm.getRawValue().nameBills,
      amountSpent: amount,
    };

    this.spentService.add(sendBills).subscribe({
      next: (data) => {
        // Set total spent
        this.totalBills.set(data.totalSpent);

        // Set last 5 histories
        this.historyBills = data.history;

        // Update Graphic
        this.week1.set(data.week1);
        this.week2.set(data.week2);
        this.week3.set(data.week3);
        this.week4.set(data.week4);
        this.week5.set(data.week5);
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
    this.billsForm.reset();
    this.billsDisplay = true;
  }
}
