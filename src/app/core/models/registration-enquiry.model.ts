export interface RegistrationEnquiry {
  id: string;
  reference: string;
  customerKey: string;
  name: string;
  email: string;
  phone: string;
  category: string;
  message: string;
  eventType: 'workshop' | 'course' | string;
  eventId: string;
  eventTitle: string;
  status: 'PENDING' | 'IN_REVIEW' | 'RESPONDED' | 'OFFER_SENT' | 'CLOSED' | string;
  adminResponse: string;
  relatedRegistrationId: string;
  createdAt: string;
  updatedAt: string;
}