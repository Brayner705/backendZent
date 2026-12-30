import { Component, computed, DOCUMENT, inject, OnDestroy, OnInit, signal } from '@angular/core';
import { DatePipe, DecimalPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { CurrencyService, type PrimaryCurrencyCode } from '../../services/currency';
import { AppLockService } from '../../services/app-lock';
import { BiometricLoginService } from '../../services/biometric-login';
import { CacheService } from '../../services/cache';
import { ProfileService } from '../../services/profile';
import { SessionService } from '../../services/session';
import {
  isLightThemeBackground,
  THEME_PRESETS,
  ThemeService,
  type ThemePreset,
} from '../../services/theme';
import { ToastService } from '../../services/toast';
import { contrastRatio, MIN_CONTRAST } from '../../utils/contrast';
import { StatusLoad } from '../../components/status-load/status-load';
import { ConfirmDialogComponent } from '../../components/confirm-dialog/confirm-dialog';
import type { BalanceSettings, DashboardResponse, ProfileResponse } from '../../interfaces/api';

const DEFAULT_BALANCE_SETTINGS: BalanceSettings = {
  debts: true,
  loans: true,
  savings: false,
};

const PROFILE_CACHE_KEY = 'profile:v2';

@Component({
  selector: 'app-profile',
  imports: [FormsModule, DatePipe, DecimalPipe, StatusLoad, ConfirmDialogComponent],
  templateUrl: './profile.html',
  styleUrl: './profile.css',
})
export class Profile implements OnInit, OnDestroy {
  readonly currency = inject(CurrencyService);
  readonly theme = inject(ThemeService);
  readonly appLock = inject(AppLockService);
  readonly biometric = inject(BiometricLoginService);

  private readonly profileService = inject(ProfileService);
  private readonly cache = inject(CacheService);
  private readonly session = inject(SessionService);
  private readonly toast = inject(ToastService);
  private readonly router = inject(Router);
  private readonly document = inject(DOCUMENT);

  readonly isLoading = signal(false);
  readonly isResetting = signal(false);
  readonly isSavingBalance = signal(false);
  readonly isSavingCurrency = signal(false);
  readonly isUpdatingLock = signal(false);
  readonly confirmReset = signal(false);
  readonly username = signal('');
  readonly createdAt = signal<string | null>(null);
  readonly balanceSettings = signal<BalanceSettings>(DEFAULT_BALANCE_SETTINGS);
  readonly initial = computed(() => this.username().trim().charAt(0).toUpperCase() || 'Z');

  readonly themePresets = THEME_PRESETS;
  readonly darkThemes = THEME_PRESETS.filter((preset) => preset.mode === 'dark');
  readonly lightThemes = THEME_PRESETS.filter((preset) => preset.mode === 'light');

  primaryColor = this.theme.background();
  secundaryColor = this.theme.text();
  themeDirty = false;

  /** Tema predefinido que coincide con los colores actuales (si hay). */
  get activePresetId(): string | null {
    const background = this.primaryColor.toLowerCase();
    const text = this.secundaryColor.toLowerCase();

    return (
      this.themePresets.find(
        (preset) =>
          preset.background.toLowerCase() === background && preset.text.toLowerCase() === text,
      )?.id ?? null
    );
  }

  get activeThemeName(): string {
    return (
      this.themePresets.find((preset) => preset.id === this.activePresetId)?.name ?? 'Personalizado'
    );
  }

  get modeLabel(): string {
    return isLightThemeBackground(this.primaryColor) ? 'Claro' : 'Oscuro';
  }

  get contrastValue(): number {
    return contrastRatio(this.primaryColor, this.secundaryColor);
  }

  get contrastOk(): boolean {
    return this.contrastValue >= MIN_CONTRAST;
  }

  /** Los temas predefinidos se aplican al instante y se guardan. */
  selectPreset(preset: ThemePreset) {
    this.theme.commit(preset.background, preset.text);
    this.primaryColor = preset.background;
    this.secundaryColor = preset.text;
    this.themeDirty = false;
    this.toast.success(`Tema «${preset.name}» aplicado.`);
  }

  scrollToSection(id: string) {
    const section = this.document.getElementById(id);
    section?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  ngOnInit(): void {
    void this.appLock.refreshAvailability();

    const cached = this.cache.get<ProfileResponse>(PROFILE_CACHE_KEY, 5 * 60_000);
    const dashboard = this.cache.get<DashboardResponse>('dashboard');

    if (cached) {
      this.applyProfile(cached.data);
      if (cached.fresh) return;
    } else if (dashboard) {
      if (dashboard.data.username) this.username.set(dashboard.data.username);
    } else {
      this.isLoading.set(true);
    }

    this.profileService.getProfile().subscribe({
      next: (data) => {
        this.cache.set(PROFILE_CACHE_KEY, data);
        this.applyProfile(data);
        this.isLoading.set(false);
      },
      error: (err) => {
        console.error('No se pudo cargar el perfil: ', err);
        if (!cached && !dashboard) {
          this.toast.error('No se pudo cargar el perfil.');
        }
        this.isLoading.set(false);
      },
    });
  }

  ngOnDestroy(): void {
    // Si se sale sin guardar, se descartan los cambios de color no confirmados.
    if (this.themeDirty) this.theme.restore();
  }

  private applyProfile(data: ProfileResponse) {
    this.username.set(data.username ?? '');
    this.createdAt.set(data.createdAt ?? null);
    this.balanceSettings.set(
      data.balanceSettings
        ? { ...DEFAULT_BALANCE_SETTINGS, ...data.balanceSettings }
        : { ...DEFAULT_BALANCE_SETTINGS },
    );

    if (data.preferredCurrency) {
      this.currency.applyPrimaryCurrency(data.preferredCurrency);
    }
  }

  toggleBalance(key: keyof BalanceSettings, event: Event) {
    if (this.isSavingBalance()) {
      (event.target as HTMLInputElement).checked = this.balanceSettings()[key];
      return;
    }

    const input = event.target as HTMLInputElement;
    const checked = input.checked;
    const previous = this.balanceSettings();
    const next: BalanceSettings = { ...previous, [key]: checked };

    this.balanceSettings.set(next);
    this.isSavingBalance.set(true);

    this.profileService.updateBalanceSettings(next).subscribe({
      next: (data) => {
        const settings = data.balanceSettings ?? next;

        this.balanceSettings.set(settings);
        this.isSavingBalance.set(false);
        this.cache.set(PROFILE_CACHE_KEY, {
          username: this.username(),
          createdAt: this.createdAt() ?? undefined,
          balanceSettings: settings,
        } satisfies ProfileResponse);
        this.toast.success('Preferencias de saldo actualizadas.');
      },
      error: (err) => {
        console.error('No se pudieron actualizar las preferencias de saldo: ', err);
        this.balanceSettings.set(previous);
        input.checked = previous[key];
        this.isSavingBalance.set(false);
        this.toast.error(
          err.error?.error ?? 'No se pudieron actualizar las preferencias de saldo.',
        );
      },
    });
  }

  async toggleAppLock(event: Event) {
    const input = event.target as HTMLInputElement;

    if (this.isUpdatingLock()) {
      input.checked = this.appLock.enabled();
      return;
    }

    const shouldEnable = input.checked;
    this.isUpdatingLock.set(true);

    if (shouldEnable) {
      const enabled = await this.appLock.enable();
      this.isUpdatingLock.set(false);
      input.checked = enabled;

      if (enabled) {
        this.registerBiometricCredential();
        this.toast.success('Desbloqueo con huella o PIN activado.');
      } else {
        const message = this.appLock.errorMessage() ?? 'No se pudo activar el bloqueo.';
        if (this.appLock.errorKind() === 'cancelled') {
          this.toast.info(message);
        } else {
          this.toast.error(message);
        }
        this.appLock.clearError();
      }

      return;
    }

    this.appLock.disable();
    this.biometric.revokeDevice();
    this.isUpdatingLock.set(false);
    input.checked = false;
    this.toast.info('Desbloqueo con huella o PIN desactivado.');
  }

  /** Guarda la credencial que permite entrar desde el login con la huella. */
  private registerBiometricCredential() {
    this.biometric.registerDevice(this.username()).subscribe({
      error: (err) => {
        console.error('No se pudo preparar el login biométrico: ', err);
        this.toast.warning(
          'El bloqueo se activó, pero el login con huella no se pudo preparar. Inténtalo de nuevo.',
        );
      },
    });
  }

  private previewTheme() {
    this.themeDirty = true;
    this.theme.preview(this.primaryColor, this.secundaryColor);
  }

  changeColorBackground(event: Event) {
    this.primaryColor = (event.target as HTMLInputElement).value;
    this.previewTheme();
  }

  changeColorTitle(event: Event) {
    this.secundaryColor = (event.target as HTMLInputElement).value;
    this.previewTheme();
  }

  selectCurrency(code: PrimaryCurrencyCode) {
    if (this.isSavingCurrency() || code === this.currency.selected()) return;

    const previous = this.currency.selected();
    this.currency.applyPrimaryCurrency(code);
    this.isSavingCurrency.set(true);

    this.profileService.updatePrimaryCurrency(code).subscribe({
      next: (data) => {
        const next = data.primaryCurrency ?? code;
        this.currency.applyPrimaryCurrency(next);
        this.cache.clearUser();
        this.cache.set(PROFILE_CACHE_KEY, {
          username: this.username(),
          createdAt: this.createdAt() ?? undefined,
          balanceSettings: this.balanceSettings(),
          preferredCurrency: next,
        } satisfies ProfileResponse);
        this.isSavingCurrency.set(false);
        this.toast.success(`Moneda principal: ${this.currency.name(next)}.`);
      },
      error: (err) => {
        this.currency.applyPrimaryCurrency(previous);
        console.error('No se pudo cambiar la moneda principal: ', err);
        this.isSavingCurrency.set(false);
        this.toast.error(err.error?.error ?? 'No se pudo cambiar la moneda principal.');
      },
    });
  }

  saveSettings() {
    const ratio = contrastRatio(this.primaryColor, this.secundaryColor);

    if (ratio < MIN_CONTRAST) {
      this.toast.error(
        `El contraste entre fondo y acento es ${ratio.toFixed(1)}:1. Necesitas al menos 4.5:1 para que la app sea legible.`,
      );
      return;
    }

    this.theme.commit(this.primaryColor, this.secundaryColor);
    this.themeDirty = false;
    this.toast.success('Tema personalizado guardado.');
  }

  discardThemeChanges() {
    this.theme.restore();
    this.primaryColor = this.theme.background();
    this.secundaryColor = this.theme.text();
    this.themeDirty = false;
    this.toast.info('Cambios de color descartados.');
  }

  askReset() {
    this.confirmReset.set(true);
  }

  cancelReset() {
    this.confirmReset.set(false);
  }

  resetApp() {
    if (this.isResetting()) return;

    this.isResetting.set(true);

    this.profileService.resetApp().subscribe({
      next: () => {
        this.isResetting.set(false);
        this.confirmReset.set(false);
        this.cache.clearAll();
        this.theme.reset();
        this.themeDirty = false;
        this.currency.setSelected('VES');
        this.balanceSettings.set({ ...DEFAULT_BALANCE_SETTINGS });
        this.primaryColor = this.theme.background();
        this.secundaryColor = this.theme.text();
        this.toast.success('Aplicación restablecida.');
        this.router.navigate(['/dashboard']);
      },
      error: (err) => {
        console.error('No se pudo restablecer la aplicación: ', err);
        this.toast.error(err.error?.error ?? 'No se pudo restablecer la aplicación.');
        this.isResetting.set(false);
      },
    });
  }

  logout() {
    if (this.themeDirty) this.theme.restore();
    this.themeDirty = false;
    this.session.logout();
    this.toast.info('Sesión cerrada.');
    this.router.navigate(['/login']);
  }
}
