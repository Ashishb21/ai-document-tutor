"use client"

import { useState, useEffect, Suspense } from "react"
import { useRouter, useSearchParams } from "next/navigation"
import { ArrowLeft } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { PlanSummary } from "@/components/payment/PlanSummary"
import { PaymentForm } from "@/components/payment/PaymentForm"
import { paymentAPI } from "@/lib/payment-api"
import { razorpayManager } from "@/lib/razorpay"
import { getErrorMessage } from "@/lib/utils"

interface PlanDetails {
  name: string
  price: string
  period: string
  billingCycle: 'monthly' | 'yearly'
  features: string[]
  subtitle?: string
}

const planFeatures = {
  pro: [
    "Unlimited uploads, pastes, and records",
    "Unlimited AI chats (100 / day with Learn+ mode)",
    "Unlimited quiz generation",
    "Unlimited practice exams",
    "Unlimited usage for voice mode",
    "10 podcasts / day",
    "Upload files, up to 2000 pages / 300 MB",
    "Priority customer support"
  ]
}

function PaymentPageContent() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [planDetails, setPlanDetails] = useState<PlanDetails | null>(null)

  useEffect(() => {
    // Parse URL parameters
    const plan = searchParams.get('plan') || 'pro'
    const cycle = (searchParams.get('cycle') || 'yearly') as 'monthly' | 'yearly'
    const price = searchParams.get('price') || (cycle === 'yearly' ? '1' : '2')

    if (plan === 'free') {
      // Redirect free plan to dashboard
      router.push('/dashboard')
      return
    }

    if (plan === 'team') {
      // Redirect team plan to contact
      router.push('/contact')
      return
    }

    const details: PlanDetails = {
      name: 'Pro',
      price: `₹${price}`,
      period: '/ month',
      billingCycle: cycle,
      features: planFeatures.pro,
      subtitle: cycle === 'yearly' ? '(billed annually)' : undefined
    }

    setPlanDetails(details)
  }, [searchParams, router])

  const handlePayment = async (formData: { name: string; email: string; phone: string }) => {
    if (!planDetails) return

    try {
      setLoading(true)
      setError(null)

      const price = planDetails.billingCycle === 'yearly' ? 1 : 2
      const amount = Math.round(price * 1.18) // Including 18% GST

      // Create order
      const orderResponse = await paymentAPI.createOrder({
        amount: amount,
        currency: 'INR',
        notes: {
          plan: 'pro',
          billing_cycle: planDetails.billingCycle,
          customer_name: formData.name,
          customer_email: formData.email,
          customer_phone: formData.phone
        }
      })

      // Open Razorpay checkout
      const paymentResponse = await razorpayManager.makePayment({
        orderId: orderResponse.order_id,
        amount: orderResponse.amount * 100, // Convert to paise
        currency: orderResponse.currency,
        name: 'AI Document Tutor Pro Plan',
        description: `Pro Plan - ${planDetails.billingCycle} billing`,
        userDetails: {
          name: formData.name,
          email: formData.email,
          contact: formData.phone
        },
        razorpayKeyId: orderResponse.key_id
      })

      // Verify payment
      const verifyResponse = await paymentAPI.verifyPayment({
        razorpay_order_id: paymentResponse.razorpay_order_id,
        razorpay_payment_id: paymentResponse.razorpay_payment_id,
        razorpay_signature: paymentResponse.razorpay_signature
      })

      if (verifyResponse.success) {
        // Redirect to success page
        router.push(`/payment/success?payment_id=${verifyResponse.payment_id}`)
      } else {
        throw new Error('Payment verification failed')
      }

    } catch (error) {
      console.error('Payment error:', error)
      const message = getErrorMessage(error, 'Payment failed. Please try again.')
      if (message === 'Payment cancelled by user') {
        setError('Payment was cancelled. You can try again when ready.')
      } else {
        setError(message)
      }
    } finally {
      setLoading(false)
    }
  }

  if (!planDetails) {
    return (
      <div className="min-h-screen bg-background p-6">
        <div className="max-w-6xl mx-auto">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
            <Skeleton className="h-96" />
            <Skeleton className="h-96" />
          </div>
        </div>
      </div>
    )
  }

  const amount = Math.round((planDetails.billingCycle === 'yearly' ? 1 : 2) * 1.18)

  return (
    <div className="min-h-screen bg-background p-6">
      <div className="max-w-6xl mx-auto">
        <div className="flex items-center gap-4 mb-8">
          <Button variant="ghost" size="sm" onClick={() => router.back()}>
            <ArrowLeft className="h-4 w-4 mr-2" />
            Back
          </Button>
          <div>
            <h1 className="text-2xl font-bold">Complete Your Purchase</h1>
            <p className="text-muted-foreground">Upgrade to Pro and unlock all features</p>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          {/* Plan Summary */}
          <div>
            <PlanSummary plan={planDetails} />
          </div>

          {/* Payment Form */}
          <div>
            <PaymentForm
              amount={amount}
              currency="INR"
              onPayment={handlePayment}
              loading={loading}
              error={error}
            />
          </div>
        </div>
      </div>
    </div>
  )
}

export default function PaymentPage() {
  return (
    <Suspense fallback={
      <div className="min-h-screen bg-background p-6">
        <div className="max-w-6xl mx-auto">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
            <Skeleton className="h-96" />
            <Skeleton className="h-96" />
          </div>
        </div>
      </div>
    }>
      <PaymentPageContent />
    </Suspense>
  )
}