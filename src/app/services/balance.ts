import { signal } from '@angular/core';

/** Saldo actual del usuario, compartido entre pantallas. */
export const currentBalance = signal(0);

export const setCurrentBalance = (value: number) => currentBalance.set(value);

export const resetCurrentBalance = () => currentBalance.set(0);
