export interface EventCheckoutDto {
  eventType: string;
  eventId: string;
  eventTitle: string;
  amount: number;
  originalAmount?: number;
  discountAmount?: number;
  currency: string;
}
