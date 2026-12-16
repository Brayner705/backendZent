import {
  AfterViewInit,
  Directive,
  DOCUMENT,
  ElementRef,
  EventEmitter,
  inject,
  OnDestroy,
  Output,
} from '@angular/core';

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

/**
 * Convierte un panel en un diálogo accesible:
 * - mueve el foco al primer control al abrirse,
 * - atrapa Tab/Shift+Tab dentro,
 * - cierra con Escape,
 * - devuelve el foco al control que lo abrió.
 */
@Directive({
  selector: '[appModal]',
  standalone: true,
})
export class ModalDirective implements AfterViewInit, OnDestroy {
  private readonly element = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly document = inject(DOCUMENT);
  private readonly previouslyFocused = this.document.activeElement as HTMLElement | null;

  @Output() readonly appModalClose = new EventEmitter<void>();

  private readonly onKeydown = (event: KeyboardEvent) => {
    if (event.key === 'Escape') {
      event.preventDefault();
      this.appModalClose.emit();
      return;
    }

    if (event.key !== 'Tab') return;

    const focusable = this.focusableElements();
    if (focusable.length === 0) {
      event.preventDefault();
      return;
    }

    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    const active = this.document.activeElement;

    if (event.shiftKey && (active === first || active === this.element.nativeElement)) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && active === last) {
      event.preventDefault();
      first.focus();
    }
  };

  ngAfterViewInit(): void {
    const host = this.element.nativeElement;
    if (!host.hasAttribute('tabindex')) host.setAttribute('tabindex', '-1');

    this.document.addEventListener('keydown', this.onKeydown);

    queueMicrotask(() => {
      const preferred = host.querySelector<HTMLElement>(
        'input:not([type="hidden"]), select, textarea',
      );
      (preferred ?? this.focusableElements()[0] ?? host).focus();
    });
  }

  ngOnDestroy(): void {
    this.document.removeEventListener('keydown', this.onKeydown);
    this.previouslyFocused?.focus?.();
  }

  private focusableElements(): HTMLElement[] {
    return Array.from(this.element.nativeElement.querySelectorAll<HTMLElement>(FOCUSABLE)).filter(
      (element) => element.offsetParent !== null || element === this.document.activeElement,
    );
  }
}
