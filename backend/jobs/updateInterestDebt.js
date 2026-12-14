import { Debts } from '../models/debts.js';
import { startOfCaracasDay } from '../utils/date.js';

/**
 * Aplica los intereses del período a las deudas con interés.
 * Idempotente por día: `lastInterestAppliedAt` evita aplicar dos veces el
 * mismo día aunque la tarea se ejecute o reintente varias veces.
 */
export const applyDebtInterest = async () => {
  const startOfToday = startOfCaracasDay();

  const result = await Debts.updateMany(
    {
      interest: 1,
      $or: [
        { lastInterestAppliedAt: { $lt: startOfToday } },
        { lastInterestAppliedAt: { $exists: false } },
        { lastInterestAppliedAt: null },
      ],
    },
    [
      {
        $set: {
          totalDebt: {
            $add: [
              '$totalDebt',
              {
                $multiply: ['$saveDebtTotal', { $divide: ['$percentageInterest', 100] }],
              },
            ],
          },
          lastInterestAppliedAt: new Date(),
        },
      },
    ],
    { updatePipeline: true },
  );

  return { modified: result.modifiedCount };
};
