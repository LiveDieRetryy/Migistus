export class RefundValidationError extends Error {
  constructor(message: string, public status: number = 400) {
    super(message);
  }
}

export function validateRefundAmount(
  orderTotal: number,
  alreadyRequested: number,
  requestedAmount: number
): void {
  if (!Number.isFinite(requestedAmount) || requestedAmount <= 0) {
    throw new RefundValidationError('Refund amount must be greater than zero');
  }

  const remaining = Math.round((orderTotal - alreadyRequested) * 100) / 100;
  if (remaining <= 0 || Math.round(requestedAmount * 100) > Math.round(remaining * 100)) {
    throw new RefundValidationError(
      `Refund amount exceeds the remaining refundable balance of ${remaining.toFixed(2)}`
    );
  }
}
