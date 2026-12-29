"use client"

import { useState, useEffect, Suspense } from "react"
import { useRouter, useSearchParams } from "next/navigation"
import { CheckCircle, ArrowRight, Download, Mail } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Separator } from "@/components/ui/separator"
import { Skeleton } from "@/components/ui/skeleton"
import { paymentAPI } from "@/lib/payment-api"

interface PaymentDetails {
  payment_id: string
  amount: number
  status: string
  method?: string
  created_at: string
}

function PaymentSuccessContent() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const [paymentDetails, setPaymentDetails] = useState<PaymentDetails | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const paymentId = searchParams.get('payment_id')
    if (!paymentId) {
      router.push('/pricing')
      return
    }

    // In a real app, you'd fetch payment details
    // For now, we'll use mock data
    setPaymentDetails({
      payment_id: paymentId,
      amount: 1180, // ₹10 + 18% GST
      status: 'captured',
      method: 'card',
      created_at: new Date().toISOString()
    })
    setLoading(false)
  }, [searchParams, router])

  if (loading) {
    return (
      <div className="min-h-screen bg-background p-6">
        <div className="max-w-2xl mx-auto">
          <Skeleton className="h-96" />
        </div>
      </div>
    )
  }

  if (!paymentDetails) {
    return null
  }

  return (
    <div className="min-h-screen bg-background p-6">
      <div className="max-w-2xl mx-auto">
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-16 h-16 bg-emerald-100 rounded-full mb-4">
            <CheckCircle className="h-8 w-8 text-emerald-600" />
          </div>
          <h1 className="text-3xl font-bold text-emerald-600 mb-2">Payment Successful!</h1>
          <p className="text-muted-foreground">
            Welcome to Pro! Your subscription has been activated.
          </p>
        </div>

        <Card className="mb-6">
          <CardHeader>
            <CardTitle>Payment Details</CardTitle>
            <CardDescription>
              Your payment has been processed successfully
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex justify-between">
              <span className="text-muted-foreground">Payment ID:</span>
              <span className="font-mono text-sm">{paymentDetails.payment_id}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Amount Paid:</span>
              <span className="font-medium">₹{paymentDetails.amount}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Payment Method:</span>
              <span className="capitalize">{paymentDetails.method || 'Card'}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Date:</span>
              <span>{new Date(paymentDetails.created_at).toLocaleDateString()}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Status:</span>
              <span className="text-emerald-600 font-medium">Successful</span>
            </div>
          </CardContent>
        </Card>

        <Card className="mb-6">
          <CardHeader>
            <CardTitle>What&apos;s Next?</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-3">
              <div className="flex items-start gap-3">
                <CheckCircle className="h-5 w-5 text-emerald-600 mt-0.5" />
                <div>
                  <div className="font-medium">Pro features activated</div>
                  <div className="text-sm text-muted-foreground">
                    All Pro features are now available in your account
                  </div>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <Mail className="h-5 w-5 text-blue-600 mt-0.5" />
                <div>
                  <div className="font-medium">Confirmation email sent</div>
                  <div className="text-sm text-muted-foreground">
                    Check your inbox for payment receipt and getting started guide
                  </div>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <Download className="h-5 w-5 text-purple-600 mt-0.5" />
                <div>
                  <div className="font-medium">Invoice available</div>
                  <div className="text-sm text-muted-foreground">
                    Download your invoice for accounting records
                  </div>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        <div className="space-y-4">
          <Button 
            onClick={() => router.push('/dashboard')} 
            className="w-full" 
            size="lg"
          >
            Go to Dashboard
            <ArrowRight className="ml-2 h-4 w-4" />
          </Button>
          
          <div className="flex gap-3">
            <Button 
              variant="outline" 
              onClick={() => window.print()}
              className="flex-1"
            >
              <Download className="mr-2 h-4 w-4" />
              Download Receipt
            </Button>
            <Button 
              variant="outline" 
              onClick={() => router.push('/payment/history')}
              className="flex-1"
            >
              View History
            </Button>
          </div>
        </div>

        <div className="text-center mt-8 text-sm text-muted-foreground">
          <p>Need help? Contact our support team or check our FAQ section.</p>
        </div>
      </div>
    </div>
  )
}

export default function PaymentSuccessPage() {
  return (
    <Suspense fallback={
      <div className="min-h-screen bg-background p-6">
        <div className="max-w-2xl mx-auto">
          <Skeleton className="h-96" />
        </div>
      </div>
    }>
      <PaymentSuccessContent />
    </Suspense>
  )
}