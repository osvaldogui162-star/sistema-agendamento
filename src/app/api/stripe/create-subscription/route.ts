import { NextRequest, NextResponse } from "next/server"
import { getStripe, STRIPE_PLANS } from "@/lib/stripe/server"
import { createClient } from "@/lib/supabase/server"

export async function POST(req: NextRequest) {
  try {
    const body = await req.json()
    const { tenantId, plan, customerEmail, customerName, successUrl, cancelUrl } = body

    if (!tenantId || !plan || !successUrl || !cancelUrl) {
      return NextResponse.json({ error: "Dados incompletos" }, { status: 400 })
    }

    const planConfig = STRIPE_PLANS[plan as keyof typeof STRIPE_PLANS]
    if (!planConfig || !planConfig.priceId) {
      return NextResponse.json({ error: "Plano inválido" }, { status: 400 })
    }

    const supabase = await createClient()
    const stripe = getStripe()

    // Buscar tenant
    const { data: tenant } = await supabase.from("tenants").select("*").eq("id", tenantId).single()

    if (!tenant) {
      return NextResponse.json({ error: "Tenant não encontrado" }, { status: 404 })
    }

    // Criar ou buscar customer no Stripe
    let customerId: string

    if (tenant.gateway_customer_id) {
      customerId = tenant.gateway_customer_id
    } else {
      const customer = await stripe.customers.create({
        email: customerEmail || tenant.email,
        name: customerName || tenant.nome,
        metadata: {
          tenant_id: tenantId,
        },
      })
      customerId = customer.id

      // Atualizar tenant com customer ID
      await supabase.from("tenants").update({ gateway_customer_id: customerId }).eq("id", tenantId)
    }

    // Criar Checkout Session
    const session = await stripe.checkout.sessions.create({
      customer: customerId,
      payment_method_types: ["card"],
      line_items: [
        {
          price: planConfig.priceId,
          quantity: 1,
        },
      ],
      mode: "subscription",
      success_url: successUrl,
      cancel_url: cancelUrl,
      metadata: {
        tenant_id: tenantId,
        plan: plan,
      },
      subscription_data: {
        metadata: {
          tenant_id: tenantId,
          plan: plan,
        },
      },
    })

    return NextResponse.json({
      sessionId: session.id,
      url: session.url,
    })
  } catch (error: any) {
    console.error("Erro ao criar subscrição:", error)
    return NextResponse.json({ error: error.message || "Erro ao criar subscrição" }, { status: 500 })
  }
}

