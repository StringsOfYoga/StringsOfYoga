export interface RegistrationFee {
  id: string;
  eventType: 'workshop' | 'course' | string;
  eventId: string;
  eventTitle: string;
  amount: number;
  discountAmount?: number | null;
  currency: string;
  active: boolean;
  updatedAt: string;
}