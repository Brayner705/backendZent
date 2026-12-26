import { afterNextRender, Component, ElementRef, inject, viewChild } from '@angular/core';
import { Router } from '@angular/router';
import { AppLockService } from '../../services/app-lock';
import { SessionService } from '../../services/session';
import { ToastService } from '../../services/toast';

@Component({
  selector: 'app-lock',
  templateUrl: './app-lock.html',
  styleUrl: './app-lock.css',
})
export class AppLock {
  protected readonly appLock = inject(AppLockService);

  private readonly session = inject(SessionService);
  private readonly toast = inject(ToastService);
  private readonly router = inject(Router);
  private readonly unlockButton = viewChild<ElementRef<HTMLButtonElement>>('unlockButton');

  constructor() {
    afterNextRender(() => this.unlockButton()?.nativeElement.focus());
  }

  unlock(): void {
    if (this.appLock.isAuthenticating()) return;
    void this.appLock.unlock();
  }

  async logout(): Promise<void> {
    this.appLock.reset();
    this.session.logout();
    this.toast.info('Sesión cerrada.');
    await this.router.navigate(['/login']);
  }
}
