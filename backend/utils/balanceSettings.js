export const DEFAULT_BALANCE_SETTINGS = {
  debts: true,
  loans: true,
  savings: false,
};

export const normalizeBalanceSettings = (settings) => ({
  debts: typeof settings?.debts === 'boolean' ? settings.debts : DEFAULT_BALANCE_SETTINGS.debts,
  loans: typeof settings?.loans === 'boolean' ? settings.loans : DEFAULT_BALANCE_SETTINGS.loans,
  savings:
    typeof settings?.savings === 'boolean' ? settings.savings : DEFAULT_BALANCE_SETTINGS.savings,
});

/** Completa las preferencias faltantes de usuarios creados antes de existir. */
export const ensureBalanceSettings = (user) => {
  if (!user) return false;

  const normalized = normalizeBalanceSettings(user.balanceSettings);
  const current = user.balanceSettings;

  if (
    !current ||
    current.debts !== normalized.debts ||
    current.loans !== normalized.loans ||
    current.savings !== normalized.savings
  ) {
    user.balanceSettings = normalized;
    return true;
  }

  return false;
};
