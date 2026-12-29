"use client"

import { useState, useEffect, Suspense } from "react"
import { useRouter, useSearchParams } from "next/navigation"
import { XCircle, ArrowLeft, RefreshCw, MessageSquare } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Skeleton } from "@/components/ui/skeleton"

interface FailureReason {
  code: string
  description: string
  suggestion: string
}

const commonFailureReasons: Record<string, FailureReason> = {
  'insufficient_funds': {
    code: 'insufficient_funds',
    description: 'Insufficient funds in your account',
    suggestion: 'Please check your account balance and try again'
  },
  'invalid_card': {
    code: 'invalid_card',
    description: 'Invalid card details',
    suggestion: 'Please verify your card number, expiry date, and CVV'
  },
  'declined': {
    code: 'declined',
    description: 'Payment declined by bank',
    suggestion: 'Please contact your bank or try a different payment method'
  },
  'network_error': {
    code: 'network_error',
    description: 'Network connectivity issue',
    suggestion: 'Please check your internet connection and try again'
  },
  'timeout': {
    code: 'timeout',
    description: 'Payment timeout',
    suggestion: 'The payment took too long to process. Please try again'
  },
  'cancelled': {
    code: 'cancelled',
    description: 'Payment cancelled by user',
    suggestion: 'You can retry the payment whenever you\'re ready'
  }
}

function PaymentFailedContent() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const [failureReason, setFailureReason] = useState<FailureReason | null>(null)
  const [orderId, setOrderId] = useState<string | null>(null)

  useEffect(() => {
    const reason = searchParams.get('reason') || 'unknown'
    const order_id = searchParams.get('order_id')
    
    setOrderId(order_id)
    setFailureReason(
      commonFailureReasons[reason] || {
        code: 'unknown',
        description: 'Payment failed due to an unknown error',
        suggestion: 'Please try again or contact support if the issue persists'
      }
    )
  }, [searchParams])

  const handleRetryPayment = () => {
    // Get the original plan details from URL or localStorage
    const plan = searchParams.get('plan') || 'pro'
    const cycle = searchParams.get('cycle') || 'yearly'
    
    router.push(`/payment?plan=${plan}&cycle=${cycle}`)
  }

  const handleContactSupport = () => {
    // Navigate to support page or open support chat
    router.push('/support')
  }

  if (!failureReason) {
    return (
      <div className="min-h-screen bg-background p-6">
        <div className="max-w-2xl mx-auto">
          <Skeleton className="h-96" />
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-background p-6">
      <div className="max-w-2xl mx-auto">
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-16 h-16 bg-red-100 rounded-full mb-4">
            <XCircle className="h-8 w-8 text-red-600" />
          </div>
          <h1 className="text-3xl font-bold text-red-600 mb-2">Payment Failed</h1>
          <p className="text-muted-foreground">
            Don&apos;t worry, your subscription attempt was not processed and no charges were made.
          </p>
        </div>

        <Alert className="mb-6 border-red-200 bg-red-50">
          <XCircle className="h-4 w-4 text-red-600" />
          <AlertDescription className="text-red-700">
            <div className="font-medium">{failureReason.description}</div>
            <div className="text-sm mt-1">{failureReason.suggestion}</div>
          </AlertDescription>
        </Alert>

        {orderId && (
          <Card className="mb-6">
            <CardHeader>
              <CardTitle>Transaction Details</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Order ID:</span>
                <span className="font-mono text-sm">{orderId}</span>
              </div>
              <div className="flex justify-between mt-2">
                <span className="text-muted-foreground">Status:</span>
                <span className="text-red-600 font-medium">Failed</span>
              </div>
              <div className="flex justify-between mt-2">
                <span className="text-muted-foreground">Error Code:</span>
                <span className="font-mono text-sm">{failureReason.code}</span>
              </div>
            </CardContent>
          </Card>
        )}

        <Card className="mb-6">
          <CardHeader>
            <CardTitle>What can you do next?</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-3">
              <div className="flex items-start gap-3">
                <RefreshCw className="h-5 w-5 text-blue-600 mt-0.5" />
                <div>
                  <div className="font-medium">Try again</div>
                  <div className="text-sm text-muted-foreground">
                    Retry the payment with the same or different payment method
                  </div>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <MessageSquare className="h-5 w-5 text-green-600 mt-0.5" />
                <div>
                  <div className="font-medium">Contact support</div>
                  <div className="text-sm text-muted-foreground">
                    Get help from our support team if you continue experiencing issues
                  </div>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        <div className="space-y-4">
          <Button 
            onClick={handleRetryPayment}
            className="w-full" 
            size="lg"
          >
            <RefreshCw className="mr-2 h-4 w-4" />
            Try Payment Again
          </Button>
          
          <div className="flex gap-3">
            <Button 
              variant="outline" 
              onClick={() => router.push('/pricing')}
              className="flex-1"
            >
              <ArrowLeft className="mr-2 h-4 w-4" />
              Back to Pricing
            </Button>
            <Button 
              variant="outline" 
              onClick={handleContactSupport}
              className="flex-1"
            >
              <MessageSquare className="mr-2 h-4 w-4" />
              Contact Support
            </Button>
          </div>
        </div>

        <div className="text-center mt-8 text-sm text-muted-foreground">
          <p>
            No charges were made to your account. You can safely retry the payment.
          </p>
        </div>
      </div>
    </div>
  )
}

export default function PaymentFailedPage() {
  return (
    <Suspense fallback={
      <div className="min-h-screen bg-background p-6">
        <div className="max-w-2xl mx-auto">
          <Skeleton className="h-96" />
        </div>
      </div>
    }>
      <PaymentFailedContent />
    </Suspense>
  )
}