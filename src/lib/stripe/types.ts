export interface StripeCustomer {
  id: string
  email?: string
  name?: string
  phone?: string
  metadata?: Record<string, string>
}

export interface StripePaymentIntent {
  id: string
  amount: number
  currency: string
  status: string
  client_secret?: string
}

export interface StripeSubscription {
  id: string
  customer: string
  status: string
  current_period_end: number
  items: {
    data: Array<{
      price: {
        id: string
        unit_amount: number
        currency: string
      }
    }>
  }
}

export interface RefundRequest {
  paymentId: string
  amount?: number // Se não especificado, reembolso total
  reason?: string
}

export interface DepositRequest {
  amount: number
  appointmentId: string
  customerId?: string
}

