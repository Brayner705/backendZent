import { Component, computed, DOCUMENT, inject, signal, OnInit, OnDestroy } from '@angular/core';
import { DecimalPipe, CurrencyPipe, DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { priceBCV, priceParalelo } from '../../services/exchange-rate';
import { currentBalance, setCurrentBalance } from '../../services/balance';
import { SessionService } from '../../services/session';
import { ToastService } from '../../services/toast';
import { StatusLoad } from '../../components/status-load/status-load';
import { contrastRatio, MIN_CONTRAST } from '../../utils/contrast';
import type { HistoryEntry } from '../../interfaces/history';

const DEFAULT_BACKGROUND = '#0a1626';
const DEFAULT_TEXT = '#86c7ed';

@Component({
  selector: 'app-dashboard',
  imports: [RouterLink, CurrencyPipe, DatePipe, StatusLoad, FormsModule, DecimalPipe],
  templateUrl: './dashboard.html',
  styleUrl: './dashboard.css',
})
export class Dashboard implements OnInit, OnDestroy {
  // settings
  isShowDollar: string = 'true';
  typeCoin: { id: number; name: string; coin: string }[] = [
    { id: 1, name: 'Bolívares', coin: 'Bs' },
    { id: 2, name: 'Dólar', coin: '$' },
    { id: 3, name: 'Soles', coin: 'S/' },
  ];
  coinSelected = signal<string>('Bs');

  primaryColor: string = DEFAULT_BACKGROUND;
  secundaryColor: string = DEFAULT_TEXT;

  isSetting: boolean = false;

  // dashboard
  isloading: boolean = false;
  bcvPrice = priceBCV;
  paraleloPrice = priceParalelo;
  totalMoneyDollar = computed(() => {
    const balance = currentBalance();
    const price = this.bcvPrice();

    if (price <= 0 || balance <= 0) return 0;

    return balance / price;
  });

  private readonly session = inject(SessionService);
  private readonly toast = inject(ToastService);
  private readonly document = inject(DOCUMENT);

  existHistory: boolean = false;
  currentBalanceShow = currentBalance;
  username = '';
  histories: HistoryEntry[] = [];
  nameGoal: string = 'No existen metas aún';
  percentage: number = 0;

  router = inject(Router);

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

  save() {
    const ratio = contrastRatio(this.primaryColor, this.secundaryColor);

    if (ratio < MIN_CONTRAST) {
      this.toast.error(
        `El contraste entre fondo y texto es ${ratio.toFixed(1)}:1. Necesitas al menos 4.5:1 para que la app sea legible.`,
      );
      return;
    }

    if (
      (this.coinSelected() === '$' || this.coinSelected() === 'S/') &&
      this.isShowDollar === 'true'
    ) {
      this.isShowDollar = 'false';
    }

    localStorage.setItem('backgroundColor', this.primaryColor);
    localStorage.setItem('primaryText', this.secundaryColor);
    localStorage.setItem('isShowDollar', this.isShowDollar);
    localStorage.setItem('coinSelected', this.coinSelected());

    this.applyTheme();
    this.isSetting = false;
    this.toast.success('Ajustes guardados.');
  }

  ngOnInit(): void {
    this.isloading = true;
    this.isShowDollar = localStorage.getItem('isShowDollar') || 'true';
    this.coinSelected.set(localStorage.getItem('coinSelected') || 'Bs');

    this.applyStoredTheme();

    this.session.getDashboard().subscribe({
      next: (data) => {
        setCurrentBalance(data.totalMoney);
        this.username = data.username;

        this.nameGoal = data.goal.nameGoal;
        this.percentage = data.goal.percentage;

        if (data.lastHistory.length > 0) {
          this.existHistory = true;
          this.histories = data.lastHistory;
        } else {
          this.existHistory = false;
        }
        this.isloading = false;
      },
      error: (err) => {
        console.error('Ocurrió un error con los datos: ', err);
        this.toast.error('No se pudieron cargar los datos del tablero.');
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
    } else {
      this.isShowDollar = localStorage.getItem('isShowDollar') || 'true';
      this.coinSelected.set(localStorage.getItem('coinSelected') || 'Bs');
    }

    this.isSetting = !this.isSetting;
  }

  logout() {
    this.session.logout();
    this.toast.info('Sesión cerrada.');
    this.router.navigate(['/login']);
  }
}
