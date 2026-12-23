import { Component, inject, signal, OnInit } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { GoalService } from '../../services/goal';
import { ToastService } from '../../services/toast';
import { CacheService } from '../../services/cache';
import { CurrencyService } from '../../services/currency';
import { StatusLoad } from '../../components/status-load/status-load';
import { ConfirmDialogComponent } from '../../components/confirm-dialog/confirm-dialog';
import { NgxMaskDirective } from 'ngx-mask';
import { ModalDirective } from '../../directives/accessible-modal';
import { formatMaskedAmount, isPositiveAmount, parseMaskedAmount } from '../../utils/money';
import type { Goal as SavingsGoal } from '../../interfaces/goal';
import type { CurrencyCode } from '../../interfaces/currency';

@Component({
  selector: 'app-goal',
  imports: [
    ReactiveFormsModule,
    StatusLoad,
    NgxMaskDirective,
    DecimalPipe,
    ModalDirective,
    ConfirmDialogComponent,
  ],
  templateUrl: './goal.html',
  styleUrl: './goal.css',
})
export class Goal implements OnInit {
  readonly currency = inject(CurrencyService);

  private readonly goalService = inject(GoalService);
  private readonly toast = inject(ToastService);
  private readonly cache = inject(CacheService);
  private readonly fb = inject(NonNullableFormBuilder);
  readonly isLoading = signal(false);

  readonly goalForm = this.fb.group({
    nameGoal: ['', [Validators.required]],
    totalGoal: ['', [Validators.required]],
    currency: ['VES' as CurrencyCode],
  });

  readonly savingForm = this.fb.group({
    totalToSave: ['', [Validators.required]],
  });

  goals: SavingsGoal[] = [];
  selectedGoal: SavingsGoal | null = null;
  editingGoalId: string | null = null;
  savingOperation: 'save' | 'withdraw' = 'save';

  /** 0 lista, 1 crear/editar meta, 2 agregar/retirar ahorro, 3 confirmar eliminación */
  display = 0;

  ngOnInit(): void {
    const cached = this.cache.get<SavingsGoal[]>('goals');

    if (cached) {
      this.goals = cached.data;
      this.isLoading.set(false);
      if (cached.fresh) return;
    } else {
      this.isLoading.set(true);
    }

    this.goalService.getAll().subscribe({
      next: (data) => {
        this.cache.set('goals', data.goals);
        this.goals = data.goals;
        this.isLoading.set(false);
      },
      error: (err) => {
        console.error('Hubo un error en obtener las metas: ', err.error);
        if (!cached) this.toast.error('No se pudieron cargar las metas.');
        this.isLoading.set(false);
      },
    });
  }

  private afterMutation(goals: SavingsGoal[], message: string) {
    this.cache.clearUser();
    this.cache.set('goals', goals);
    this.goals = goals;
    this.editingGoalId = null;
    this.selectedGoal = null;
    this.display = 0;
    this.toast.success(message);
  }

  openGoalForm() {
    this.editingGoalId = null;
    this.goalForm.reset({
      nameGoal: '',
      totalGoal: '',
      currency: this.currency.selected(),
    });
    this.display = 1;
  }

  openEditGoal(goal: SavingsGoal) {
    this.editingGoalId = goal._id;
    this.goalForm.reset({
      nameGoal: goal.nameGoal,
      totalGoal: formatMaskedAmount(goal.totalGoal),
      currency: goal.currency || 'VES',
    });
    this.display = 1;
  }

  closeGoalForm() {
    this.goalForm.reset({
      nameGoal: '',
      totalGoal: '',
      currency: this.currency.selected(),
    });
    this.editingGoalId = null;
    this.display = 0;
  }

  openSavingForm(goal: SavingsGoal, operation: 'save' | 'withdraw' = 'save') {
    this.selectedGoal = goal;
    this.savingOperation = operation;
    this.savingForm.reset({ totalToSave: '' });
    this.display = 2;
  }

  setSavingOperation(operation: 'save' | 'withdraw') {
    if (operation === 'withdraw' && !this.hasSavings(this.selectedGoal)) return;
    this.savingOperation = operation;
    this.savingForm.reset({ totalToSave: '' });
  }

  hasSavings(goal: SavingsGoal | null): boolean {
    return Boolean(goal && Number(goal.totalSaved) > 0);
  }

  closeSavingForm() {
    this.savingForm.reset();
    this.selectedGoal = null;
    this.savingOperation = 'save';
    this.display = 0;
  }

  saveGoal() {
    if (!this.goalForm.valid) {
      this.goalForm.markAllAsTouched();
      this.toast.warning('Completa el nombre y el monto de la meta.');
      return;
    }

    const raw = this.goalForm.getRawValue();
    const totalGoal = parseMaskedAmount(raw.totalGoal);

    if (!isPositiveAmount(totalGoal)) {
      this.toast.warning('El monto debe ser mayor a 0.');
      return;
    }

    this.isLoading.set(true);
    const isEdit = Boolean(this.editingGoalId);
    const payload = {
      nameGoal: raw.nameGoal,
      totalGoal,
      currency: raw.currency,
    };

    const request$ = isEdit
      ? this.goalService.edit(this.editingGoalId as string, payload)
      : this.goalService.create(payload);

    request$.subscribe({
      next: (data) => {
        this.isLoading.set(false);
        this.goalForm.reset({
          nameGoal: '',
          totalGoal: '',
          currency: this.currency.selected(),
        });
        this.afterMutation(data.goals, isEdit ? 'Meta actualizada.' : 'Meta creada.');
      },
      error: (err) => {
        console.error('Ha ocurrido un error al guardar la meta: ', err.error);
        this.toast.error(err.error?.message ?? 'No se pudo guardar la meta.');
        this.isLoading.set(false);
      },
    });
  }

  submitSaving() {
    if (!this.selectedGoal) return;

    const isWithdraw = this.savingOperation === 'withdraw';

    if (!this.savingForm.valid) {
      this.savingForm.markAllAsTouched();
      this.toast.warning(isWithdraw ? 'Indica el monto a retirar.' : 'Indica el monto a ahorrar.');
      return;
    }

    const amount = parseMaskedAmount(this.savingForm.getRawValue().totalToSave);

    if (!isPositiveAmount(amount)) {
      this.toast.warning(
        isWithdraw
          ? 'El monto a retirar debe ser mayor a 0.'
          : 'El monto a guardar debe ser mayor a 0.',
      );
      return;
    }

    if (isWithdraw && amount > Number(this.selectedGoal.totalSaved)) {
      this.toast.warning('El monto a retirar supera lo ahorrado en esta meta.');
      return;
    }

    this.isLoading.set(true);
    const goalId = this.selectedGoal._id;
    const request$ = isWithdraw
      ? this.goalService.withdraw(goalId, amount)
      : this.goalService.save(goalId, amount);

    request$.subscribe({
      next: (data) => {
        this.isLoading.set(false);
        this.savingForm.reset();
        this.afterMutation(data.goals, isWithdraw ? 'Ahorro retirado.' : 'Ahorro registrado.');
      },
      error: (err) => {
        if (err.error?.iscomplete) {
          this.toast.warning('Ya has cumplido con esta meta.');
        } else {
          this.toast.error(err.error?.message ?? 'No se pudo actualizar la meta.');
        }
        this.isLoading.set(false);
        console.error('Ha ocurrido un error al actualizar: ', err.error);
      },
    });
  }

  askDeleteGoal(goal: SavingsGoal) {
    this.selectedGoal = goal;
    this.display = 3;
  }

  cancelDeleteGoal() {
    this.selectedGoal = null;
    this.display = 0;
  }

  confirmDeleteGoal() {
    const goal = this.selectedGoal;
    if (!goal) return;

    this.isLoading.set(true);

    this.goalService.remove(goal._id).subscribe({
      next: (data) => {
        this.isLoading.set(false);
        this.afterMutation(data.goals, 'Meta eliminada.');
      },
      error: (err) => {
        console.error('Ha ocurrido un error al eliminar la meta: ', err.error);
        this.toast.error(err.error?.message ?? 'No se pudo eliminar la meta.');
        this.isLoading.set(false);
      },
    });
  }
}
