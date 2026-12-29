const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000'

export interface CreateOrderRequest {
  amount: number
  currency?: string
  receipt?: string
  notes?: Record<string, string>
}

export interface CreateOrderResponse {
  success: boolean
  order_id: string
  amount: number
  currency: string
  key_id: string
  order: Record<string, unknown>
}

export interface VerifyPaymentRequest {
  razorpay_order_id: string
  razorpay_payment_id: string
  razorpay_signature: string
}

export interface VerifyPaymentResponse {
  success: boolean
  payment_id: string
  status: string
  amount: number
  method?: string
}

export interface PaymentHistoryResponse {
  success: boolean
  payments: Array<{
    id: string
    razorpay_order_id: string
    razorpay_payment_id: string
    amount: number
    currency: string
    status: string
    method?: string
    receipt: string
    created_at: string
    paid_at?: string
  }>
  total_count: number
  has_more: boolean
}

class PaymentAPI {
  private async makeRequest<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
    try {
      const response = await fetch(`${API_BASE_URL}${endpoint}`, {
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          ...options.headers,
        },
        ...options,
      })

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({ detail: 'Unknown error' }))
        throw new Error(errorData.detail || `HTTP ${response.status}`)
      }

      return await response.json()
    } catch (error) {
      console.error('Payment API Error:', error)
      throw error
    }
  }

  async createOrder(data: CreateOrderRequest): Promise<CreateOrderResponse> {
    return this.makeRequest<CreateOrderResponse>('/api/payments/orders/create', {
      method: 'POST',
      body: JSON.stringify(data),
    })
  }

  async verifyPayment(data: VerifyPaymentRequest): Promise<VerifyPaymentResponse> {
    return this.makeRequest<VerifyPaymentResponse>('/api/payments/orders/verify', {
      method: 'POST',
      body: JSON.stringify(data),
    })
  }

  async getOrder(orderId: string): Promise<unknown> {
    return this.makeRequest(`/api/payments/orders/${orderId}`)
  }

  async getPaymentHistory(limit = 10, offset = 0): Promise<PaymentHistoryResponse> {
    return this.makeRequest<PaymentHistoryResponse>(
      `/api/payments/history?limit=${limit}&offset=${offset}`
    )
  }

  async testOrder(): Promise<CreateOrderResponse> {
    return this.makeRequest<CreateOrderResponse>('/api/payments/test-order')
  }

  async checkHealth(): Promise<unknown> {
    return this.makeRequest('/api/payments/health')
  }
}

export const paymentAPI = new PaymentAPI()