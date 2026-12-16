import { Component, inject, signal } from '@angular/core';
import { Router, RouterLink, RouterLinkActive } from '@angular/router';
import { ModalDirective } from '../../directives/accessible-modal';

const MORE_ROUTES = ['/debts', '/for-charge', '/goal', '/history', '/profile'];

@Component({
  selector: 'app-nav',
  imports: [RouterLink, RouterLinkActive, ModalDirective],
  templateUrl: './nav.html',
  styleUrl: './nav.css',
})
export class Nav {
  private readonly router = inject(Router);

  readonly sheetOpen = signal(false);

  toggleSheet() {
    this.sheetOpen.update((open) => !open);
  }

  closeSheet() {
    this.sheetOpen.set(false);
  }

  isMoreSection(): boolean {
    const url = this.router.url.split('?')[0].split('#')[0];
    return MORE_ROUTES.some((path) => url === path || url.startsWith(`${path}/`));
  }
}
