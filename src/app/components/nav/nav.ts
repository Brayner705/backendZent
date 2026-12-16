import { Component, inject, signal } from '@angular/core';
import { Router, RouterLink, RouterLinkActive } from '@angular/router';
import { ModalDirective } from '../../directives/accessible-modal';

@Component({
  selector: 'app-nav',
  imports: [RouterLink, RouterLinkActive, ModalDirective],
  templateUrl: './nav.html',
  styleUrl: './nav.css',
})
export class Nav {
  private readonly router = inject(Router);

  readonly registerOpen = signal(false);

  toggleRegister() {
    this.registerOpen.update((open) => !open);
  }

  closeRegister() {
    this.registerOpen.set(false);
  }

  isDebtSection(): boolean {
    const url = this.router.url.split('?')[0].split('#')[0];
    return url === '/debts' || url.startsWith('/debts/') || url === '/for-charge';
  }
}
