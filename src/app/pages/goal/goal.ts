import { Component, inject, signal, OnInit } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { GoalService } from '../../services/goal';
import { ToastService } from '../../services/toast';
import { StatusLoad } from '../../components/status-load/status-load';
import { NgxMaskDirective } from 'ngx-mask';
import { ModalDirective } from '../../directives/accessible-modal';
import { isPositiveAmount, parseMaskedAmount } from '../../utils/money';
import type { Goal as SavingsGoal } from '../../interfaces/goal';

@Component({
  selector: 'app-goal',
  imports: [ReactiveFormsModule, StatusLoad, NgxMaskDirective, DecimalPipe, ModalDirective],
  templateUrl: './goal.html',
  styleUrl: './goal.css',
})
export class Goal implements OnInit {
  private readonly goalService = inject(GoalService);
  private readonly toast = inject(ToastService);
  private readonly fb = inject(NonNullableFormBuilder);
  readonly isLoading = signal(false);

  readonly goalForm = this.fb.group({
    nameGoal: ['', [Validators.required]],
    totalGoal: ['', [Validators.required]],
  });

  readonly savingForm = this.fb.group({
    categorySaving: ['', [Validators.required]],
    totalToSave: ['', [Validators.required]],
  });

  porcentaje: number = 0;

  goals: SavingsGoal[] = [];

  goalDisplay: boolean = false;
  savingDisplay: boolean = false;

  ngOnInit(): void {
    this.isLoading.set(true);
    this.goalService.getAll().subscribe({
      next: (data) => {
        this.goals = data.goals;
        this.isLoading.set(false);
      },
      error: (err) => {
        console.error('Hubo un error en obtener las metas: ', err.error);
        this.isLoading.set(false);
      },
    });
  }

  openGoalForm() {
    this.goalDisplay = !this.goalDisplay;
  }

  closeGoalForm() {
    this.goalDisplay = !this.goalDisplay;
    this.goalForm.reset();
  }

  openSavingForm() {
    this.savingDisplay = !this.savingDisplay;
  }

  closeSavingForm() {
    this.savingDisplay = !this.savingDisplay;
    this.savingForm.reset();
  }

  saveGoal() {
    if (!this.goalForm.valid) {
      this.goalForm.markAllAsTouched();
      this.toast.warning('Completa el nombre y el monto de la meta.');
      return;
    }

    const totalGoal = parseMaskedAmount(this.goalForm.getRawValue().totalGoal);

    if (!isPositiveAmount(totalGoal)) {
      this.toast.warning('El monto debe ser mayor a 0.');
      return;
    }

    this.isLoading.set(true);
    this.goalService
      .create({
        nameGoal: this.goalForm.getRawValue().nameGoal,
        totalGoal,
      })
      .subscribe({
        next: (data) => {
          this.goals = data.goals;
          this.isLoading.set(false);

          this.openGoalForm();
          this.goalForm.reset();
          this.toast.success('Meta creada.');
        },
        error: (err) => {
          console.error('Ha ocurrido un error al obtener los datos: ', err.error);
          this.toast.error(err.error?.message ?? 'No se pudo guardar la meta.');
          this.isLoading.set(false);
        },
      });
  }

  saveSaving() {
    if (!this.savingForm.valid) {
      this.savingForm.markAllAsTouched();
      this.toast.warning('Selecciona una meta e indica el monto.');
      return;
    }

    const amount = parseMaskedAmount(this.savingForm.getRawValue().totalToSave);

    if (!isPositiveAmount(amount)) {
      this.toast.warning('El monto a guardar debe ser mayor a 0.');
      return;
    }

    this.isLoading.set(true);
    const update = {
      nameGoal: this.savingForm.getRawValue().categorySaving,
      totalToSaved: amount,
    };

    this.goalService.update(update).subscribe({
      next: (data) => {
        this.goals = data.goals;
        this.isLoading.set(false);

        this.closeSavingForm();
        this.savingForm.reset();
        this.toast.success('Ahorro registrado.');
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
}
