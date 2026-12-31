export interface DiscountPublicDto {
  displayCode: string;
  eventTitle: string;
  eventType: string;
  eventId: string;
  originalAmount: number;
  discountAmount: number;
  finalAmount: number;
  currency: string;
  expiresAt: string;
  status: string;
}