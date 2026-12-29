interface RazorpayOptions {
  key: string
  amount: number
  currency: string
  name: string
  description?: string
  order_id: string
  handler: (response: RazorpayResponse) => void
  prefill?: {
    name?: string
    email?: string
    contact?: string
  }
  theme?: {
    color: string
  }
  modal?: {
    ondismiss: () => void
  }
}

interface RazorpayResponse {
  razorpay_payment_id: string
  razorpay_order_id: string
  razorpay_signature: string
}

interface RazorpayInstance {
  open(): void
  close(): void
}

declare global {
  interface Window {
    Razorpay: new (options: RazorpayOptions) => RazorpayInstance
  }
}

export class RazorpayManager {
  private static instance: RazorpayManager
  private isScriptLoaded = false
  private scriptPromise: Promise<void> | null = null

  private constructor() {}

  static getInstance(): RazorpayManager {
    if (!RazorpayManager.instance) {
      RazorpayManager.instance = new RazorpayManager()
    }
    return RazorpayManager.instance
  }

  async loadScript(): Promise<void> {
    if (this.isScriptLoaded) {
      return Promise.resolve()
    }

    if (this.scriptPromise) {
      return this.scriptPromise
    }

    this.scriptPromise = new Promise((resolve, reject) => {
      const script = document.createElement('script')
      script.src = 'https://checkout.razorpay.com/v1/checkout.js'
      script.async = true
      
      script.onload = () => {
        this.isScriptLoaded = true
        resolve()
      }
      
      script.onerror = () => {
        reject(new Error('Failed to load Razorpay script'))
      }
      
      document.head.appendChild(script)
    })

    return this.scriptPromise
  }

  async openCheckout(options: Omit<RazorpayOptions, 'key' | 'handler'> & { key?: string }): Promise<RazorpayResponse> {
    await this.loadScript()

    return new Promise((resolve, reject) => {
      const razorpayOptions: RazorpayOptions = {
        ...options,
        key: options.key || process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID || '',
        handler: (response: RazorpayResponse) => {
          resolve(response)
        },
        modal: {
          ondismiss: () => {
            reject(new Error('Payment cancelled by user'))
          },
          ...options.modal,
        },
      }

      if (!window.Razorpay) {
        reject(new Error('Razorpay script not loaded'))
        return
      }

      const rzp = new window.Razorpay(razorpayOptions)
      rzp.open()
    })
  }

  async makePayment({
    orderId,
    amount,
    currency = 'INR',
    name = 'AI Document Tutor',
    description,
    userDetails,
    razorpayKeyId,
  }: {
    orderId: string
    amount: number
    currency?: string
    name?: string
    description?: string
    userDetails?: {
      name?: string
      email?: string
      contact?: string
    }
    razorpayKeyId?: string
  }): Promise<RazorpayResponse> {
    return this.openCheckout({
      key: razorpayKeyId,
      amount,
      currency,
      name,
      description,
      order_id: orderId,
      prefill: userDetails,
      theme: {
        color: '#000000',
      },
    })
  }
}

export const razorpayManager = RazorpayManager.getInstance()