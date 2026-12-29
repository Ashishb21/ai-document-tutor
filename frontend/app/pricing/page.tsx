"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { Check, ArrowRight, ArrowLeft } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card"
import { Separator } from "@/components/ui/separator"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"

const getPricingPlans = (billingCycle: 'monthly' | 'yearly') => [
  {
    name: "Free",
    price: "₹0",
    period: "/ month",
    description: "Start your learning journey here.",
    features: [
      "3 uploads, pastes, and records / day",
      "5 AI chats / day (10 / month)",
      "10 quiz answers / day",
      "2 practice exams / month",
      "5 AI voice chats / day",
      "1 podcast / day",
      "Upload files, each up to 100 pages / 10 MB"
    ],
    buttonText: "Get Started",
    buttonVariant: "outline" as const,
    popular: false
  },
  {
    name: "Pro",
    subtitle: billingCycle === 'yearly' ? "(billed annually)" : "",
    price: billingCycle === 'yearly' ? "₹1" : "₹2",
    period: "/ month",
    description: "Learn at the highest level.",
    features: [
      "Unlimited uploads, pastes, and records",
      "Unlimited AI chats (100 / day with Learn)",
      "Unlimited quiz generation",
      "Unlimited practice exams",
      "Unlimited usage for voice mode",
      "10 podcasts / day",
      "Upload files, up to 2000 pages / 300 MB",
      "Priority customer support"
    ],
    buttonText: "Select Plan",
    buttonVariant: "default" as const,
    popular: true
  },
  {
    name: "Team",
    price: "Custom",
    period: "",
    description: "For organizations to learn and share",
    subtitle: "Everything in Pro +",
    features: [
      "Centralized team billing",
      "Add team members",
      "Custom options available in select cases",
      "Collaborative spaces and features"
    ],
    buttonText: "Contact Us",
    buttonVariant: "outline" as const,
    popular: false
  }
]

export default function PricingPage() {
  const router = useRouter()
  const [billingCycle, setBillingCycle] = useState<'monthly' | 'yearly'>('yearly')

  const handlePlanSelection = (planName: string, cycle: 'monthly' | 'yearly') => {
    if (planName === 'Free') {
      router.push('/dashboard')
    } else if (planName === 'Pro') {
      const price = cycle === 'yearly' ? '1' : '2'
      router.push(`/payment?plan=pro&cycle=${cycle}&price=${price}`)
    } else if (planName === 'Team') {
      // Could redirect to contact page or custom form
      window.open('mailto:contact@yourapp.com?subject=Team Plan Inquiry', '_blank')
    }
  }

  const renderPricingCards = (cycle: 'monthly' | 'yearly') => {
    const plans = getPricingPlans(cycle)
    
    return (
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {plans.map((plan) => (
          <Card 
            key={plan.name} 
            className={`relative ${plan.popular ? 'bg-foreground text-background border-foreground' : 'bg-background'}`}
          >
            <CardHeader>
              <div className="flex items-center gap-2 mb-2">
                <CardTitle className={`text-lg ${plan.popular ? 'text-background' : 'text-foreground'}`}>
                  {plan.name}
                </CardTitle>
                {plan.subtitle && (
                  <span className={`text-sm ${plan.popular ? 'text-background/80' : 'text-muted-foreground'}`}>
                    {plan.subtitle}
                  </span>
                )}
              </div>
              <div className="flex items-baseline gap-1">
                <span className={`text-4xl font-bold ${plan.popular ? 'text-background' : 'text-foreground'}`}>
                  {plan.price}
                </span>
                <span className={`text-sm ${plan.popular ? 'text-background/80' : 'text-muted-foreground'}`}>
                  {plan.period}
                </span>
              </div>
              <CardDescription className={plan.popular ? 'text-background/80' : 'text-muted-foreground'}>
                {plan.description}
              </CardDescription>
            </CardHeader>

            <CardContent className="space-y-4">
              {plan.subtitle && plan.name === "Team" && (
                <>
                  <p className={`text-sm font-medium ${plan.popular ? 'text-background' : 'text-foreground'}`}>
                    {plan.subtitle}
                  </p>
                  <Separator className={plan.popular ? 'bg-background/20' : ''} />
                </>
              )}
              
              <ul className="space-y-3">
                {plan.features.map((feature, featureIndex) => (
                  <li key={featureIndex} className="flex items-start gap-2">
                    <Check className={`h-4 w-4 mt-0.5 flex-shrink-0 ${plan.popular ? 'text-background' : 'text-foreground'}`} />
                    <span className={`text-sm ${plan.popular ? 'text-background' : 'text-foreground'}`}>
                      {feature}
                    </span>
                  </li>
                ))}
              </ul>
            </CardContent>

            <CardFooter>
              <Button 
                onClick={() => handlePlanSelection(plan.name, cycle)}
                className={`w-full ${
                  plan.popular 
                    ? 'bg-background text-foreground hover:bg-background/90' 
                    : plan.buttonVariant === 'outline' 
                      ? 'border-foreground text-foreground hover:bg-foreground hover:text-background'
                      : ''
                }`}
                variant={plan.popular ? "default" : plan.buttonVariant}
              >
                {plan.buttonText}
                {plan.name === "Pro" && <ArrowRight className="ml-2 h-4 w-4" />}
              </Button>
            </CardFooter>
          </Card>
        ))}
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-background p-6">
      <div className="max-w-6xl mx-auto">
        {/* Back to Dashboard Link */}
        <div className="mb-6">
          <Button 
            variant="ghost" 
            onClick={() => router.push('/dashboard')}
            className="flex items-center gap-2 text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to Dashboard
          </Button>
        </div>

        <div className="text-center mb-8">
          <Tabs defaultValue="yearly" onValueChange={(value) => setBillingCycle(value as 'monthly' | 'yearly')}>
            <div className="flex items-center justify-center gap-4 mb-8">
              <TabsList>
                <TabsTrigger value="monthly">Pay Monthly</TabsTrigger>
                <TabsTrigger value="yearly">Pay Yearly</TabsTrigger>
              </TabsList>
              {billingCycle === 'yearly' && (
                <span className="text-sm text-emerald-600 font-medium">Save 40%</span>
              )}
            </div>

            <TabsContent value="monthly">
              {renderPricingCards('monthly')}
            </TabsContent>

            <TabsContent value="yearly">
              {renderPricingCards('yearly')}
            </TabsContent>
          </Tabs>
        </div>
      </div>
    </div>
  )
}