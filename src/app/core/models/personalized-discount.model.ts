export interface PersonalizedDiscount {
  id: string;
  enquiryId: string;
  customerKey: string;
  customerName: string;
  customerEmail: string;
  eventType: string;
  eventId: string;
  eventTitle: string;
  displayCode: string;
  originalAmount: number;
  discountType: 'Fixed' | 'Percentage' | string;
  discountValue: number;
  discountAmount: number;
  finalAmount: number;
  currency: string;
  status: 'ACTIVE' | 'RESERVED' | 'REDEEMED' | 'EXPIRED' | 'REVOKED' | string;
  usageLimit: number;
  redemptionCount: number;
  createdBy: string;
  notes: string;
  createdAt: string;
  expiresAt: string;
  deliveryStatus: string;
  sentAt?: string;
  offerLink?: string;
}