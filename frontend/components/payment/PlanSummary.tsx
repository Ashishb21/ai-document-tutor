import { Check } from "lucide-react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Separator } from "@/components/ui/separator"

interface PlanSummaryProps {
  plan: {
    name: string
    price: string
    period: string
    billingCycle: 'monthly' | 'yearly'
    features: string[]
    subtitle?: string
  }
}

export function PlanSummary({ plan }: PlanSummaryProps) {
  const monthlyPrice = plan.billingCycle === 'yearly' ? 10 : 12
  const yearlyTotal = monthlyPrice * 12
  const savings = plan.billingCycle === 'yearly' ? (12 - 10) * 12 : 0

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle className="text-xl">{plan.name}</CardTitle>
            {plan.subtitle && (
              <CardDescription className="text-sm text-muted-foreground mt-1">
                {plan.subtitle}
              </CardDescription>
            )}
          </div>
          {plan.billingCycle === 'yearly' && savings > 0 && (
            <div className="text-right">
              <div className="text-sm text-emerald-600 font-medium">Save ₹{savings}/year</div>
              <div className="text-xs text-muted-foreground">40% off</div>
            </div>
          )}
        </div>
        
        <div className="flex items-baseline gap-1 mt-4">
          <span className="text-3xl font-bold">₹{monthlyPrice}</span>
          <span className="text-sm text-muted-foreground">/ month</span>
        </div>
        
        {plan.billingCycle === 'yearly' && (
          <div className="text-sm text-muted-foreground">
            Billed annually (₹{yearlyTotal}/year)
          </div>
        )}
      </CardHeader>

      <CardContent className="space-y-4">
        <Separator />
        
        <div>
          <h4 className="font-medium mb-3">What&apos;s included:</h4>
          <ul className="space-y-2">
            {plan.features.map((feature, index) => (
              <li key={index} className="flex items-start gap-2">
                <Check className="h-4 w-4 mt-0.5 flex-shrink-0 text-emerald-600" />
                <span className="text-sm">{feature}</span>
              </li>
            ))}
          </ul>
        </div>

        <Separator />
        
        <div className="space-y-2">
          <div className="flex justify-between text-sm">
            <span>Subtotal:</span>
            <span>₹{plan.billingCycle === 'yearly' ? yearlyTotal : monthlyPrice}</span>
          </div>
          {plan.billingCycle === 'yearly' && savings > 0 && (
            <div className="flex justify-between text-sm text-emerald-600">
              <span>Yearly discount:</span>
              <span>-₹{savings}</span>
            </div>
          )}
          <div className="flex justify-between text-sm">
            <span>Taxes (18% GST):</span>
            <span>₹{Math.round((plan.billingCycle === 'yearly' ? (yearlyTotal - savings) : monthlyPrice) * 0.18)}</span>
          </div>
          <Separator />
          <div className="flex justify-between font-medium">
            <span>Total:</span>
            <span>₹{Math.round((plan.billingCycle === 'yearly' ? (yearlyTotal - savings) : monthlyPrice) * 1.18)}</span>
          </div>
          <div className="text-xs text-muted-foreground">
            {plan.billingCycle === 'yearly' ? 'Charged annually' : 'Charged monthly'}
          </div>
        </div>
      </CardContent>
    </Card>
  )
}