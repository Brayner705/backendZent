import { Component, input, output } from '@angular/core';
import { ModalDirective } from '../../directives/accessible-modal';

@Component({
  selector: 'app-confirm-dialog',
  imports: [ModalDirective],
  templateUrl: './confirm-dialog.html',
  styleUrl: './confirm-dialog.css',
})
export class ConfirmDialogComponent {
  private static nextId = 0;

  readonly titleId = `confirm-dialog-title-${(ConfirmDialogComponent.nextId += 1)}`;
  readonly title = input.required<string>();
  readonly message = input.required<string>();
  readonly confirmLabel = input('Eliminar');
  readonly cancelLabel = input('Cancelar');
  readonly confirmed = output<void>();
  readonly cancelled = output<void>();
}
