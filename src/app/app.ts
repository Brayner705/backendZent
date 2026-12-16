import { Component, DOCUMENT, inject, signal, OnInit } from '@angular/core';
import { NavigationEnd, Router, RouterOutlet } from '@angular/router';
import { filter } from 'rxjs';
import { ExchangeRateService } from './services/exchange-rate';
import { Nav } from './components/nav/nav';
import { ToastContainer } from './components/toast/toast';
import { SessionService } from './services/session';
import { ThemeService } from './services/theme';
import { NativeService } from './services/native';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, Nav, ToastContainer],
  templateUrl: './app.html',
  styleUrl: './app.css',
})
export class App implements OnInit {
  protected readonly title = signal('Zent');

  private readonly exchangeRates = inject(ExchangeRateService);
  private readonly session = inject(SessionService);
  private readonly theme = inject(ThemeService);
  private readonly native = inject(NativeService);
  private readonly router = inject(Router);
  private readonly document = inject(DOCUMENT);

  readonly isLogginValue = this.session.isLoggin;

  constructor() {
    this.theme.restore();
    void this.native.init();

    // Al cambiar de página, mueve el foco al contenido para que los lectores
    // de pantalla anuncien la nueva vista sin dejarlo en el menú.
    this.router.events.pipe(filter((event) => event instanceof NavigationEnd)).subscribe(() => {
      requestAnimationFrame(() => {
        this.document.getElementById('main-content')?.focus();
      });
    });
  }

  ngOnInit(): void {
    this.exchangeRates.refresh();
  }
}
