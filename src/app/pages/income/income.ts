import { Component, effect, inject, signal, OnInit } from '@angular/core';
import { NgApexchartsModule } from 'ng-apexcharts';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { currentBalance } from '../../services/balance';
import { IncomeService } from '../../services/income';
import { ToastService } from '../../services/toast';
import { DatePipe, DecimalPipe } from '@angular/common';
import { StatusLoad } from '../../components/status-load/status-load';
import { NgxMaskDirective } from 'ngx-mask';
import { ModalDirective } from '../../directives/accessible-modal';
import { isPositiveAmount, parseMaskedAmount } from '../../utils/money';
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
  coinSelected = localStorage.getItem('coinSelected');
  isloading: boolean = false;
  private readonly incomeService = inject(IncomeService);
  private readonly toast = inject(ToastService);
  private readonly fb = inject(NonNullableFormBuilder);
  totalMoneyIncome: number = 0;
  historyIncome: HistoryEntry[] = [];
  existIncome: boolean = false;
  incomeDisplay: boolean = false;
  incomeForm = this.fb.group({
    nameIncome: ['', [Validators.required, Validators.minLength(2)]],
    cashIncome: ['', [Validators.required]],
  });
  currentBalanceShow = currentBalance;
  public weekDataSignal = signal<number[]>([0, 0, 0, 0, 0]);

  totalWeek = [
    {
      week: 1,
      money: signal(0),
    },
    {
      week: 2,
      money: signal(0),
    },
    {
      week: 3,
      money: signal(0),
    },
    {
      week: 4,
      money: signal(0),
    },
    {
      week: 5,
      money: signal(0),
    },
  ];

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
      const newValues = this.weekDataSignal();

      this.series = [
        {
          name: 'Ingresos',
          data: [...newValues],
        },
      ];
    });
  }

  //Al cargar el componente
  ngOnInit(): void {
    this.isloading = true;
    // Obtiendo valores semanales y total mes
    this.incomeService.getSummary().subscribe({
      next: (data) => {
        // Filling array totalWeek
        this.totalWeek[0].money.set(data.week1);
        this.totalWeek[1].money.set(data.week2);
        this.totalWeek[2].money.set(data.week3);
        this.totalWeek[3].money.set(data.week4);
        this.totalWeek[4].money.set(data.week5);

        this.weekDataSignal.set([
          this.totalWeek[0].money(),
          this.totalWeek[1].money(),
          this.totalWeek[2].money(),
          this.totalWeek[3].money(),
          this.totalWeek[4].money(),
        ]);

        this.totalMoneyIncome = data.totalIncome;
        // Get histories
        this.existIncome = Boolean(data.status);
        this.historyIncome = data.history;
        this.isloading = false;
      },
      error: (err) => {
        console.error('Error al obtener los ingresos: ', err);
        this.isloading = false;
      },
    });
  }

  // Save income
  saveIncome() {
    if (!this.incomeForm.valid) {
      this.incomeForm.markAllAsTouched();
      this.toast.warning('Completa el nombre y el monto del ingreso.');
      return;
    }

    const amount = parseMaskedAmount(this.incomeForm.getRawValue().cashIncome);

    if (!isPositiveAmount(amount)) {
      this.toast.warning('El monto debe ser mayor a 0.');
      return;
    }

    // Send date to backend
    this.isloading = true;
    this.incomeService
      .add({
        nameMovement: this.incomeForm.getRawValue().nameIncome,
        money: amount,
      })
      .subscribe({
        next: (data) => {
          // Filling array totalWeek
          this.totalWeek[0].money.set(data.user.week1);
          this.totalWeek[1].money.set(data.user.week2);
          this.totalWeek[2].money.set(data.user.week3);
          this.totalWeek[3].money.set(data.user.week4);
          this.totalWeek[4].money.set(data.user.week5);

          this.weekDataSignal.set([
            this.totalWeek[0].money(),
            this.totalWeek[1].money(),
            this.totalWeek[2].money(),
            this.totalWeek[3].money(),
            this.totalWeek[4].money(),
          ]);

          this.totalMoneyIncome = data.user.totalIncome;
          this.historyIncome = data.user.historiesIncome;
          this.isloading = false;

          // Cleaning field and closing windows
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
    this.incomeForm.reset();
    this.incomeDisplay = true;
  }
}
