import { NextRequest, NextResponse } from "next/server"
import { getStripe } from "@/lib/stripe/server"
import { createClient } from "@/lib/supabase/server"

export async function POST(req: NextRequest) {
  try {
    const body = await req.json()
    const {
      appointmentId,
      tenantId,
      amount,
      currency = "eur",
      customerEmail,
      customerName,
      metadata = {},
    } = body

    // Para pagamentos públicos podemos ainda não ter appointmentId (fluxo de pagamento antecipado)
    // amount pode ser 0 em casos específicos, por isso validamos apenas null/undefined
    if (!tenantId || amount === null || amount === undefined || Number.isNaN(Number(amount))) {
      return NextResponse.json({ error: "Dados incompletos (tenantId/amount)" }, { status: 400 })
    }

    const supabase = await createClient()
    const stripe = getStripe()

    // Buscar tenant
    const { data: tenant } = await supabase.from("tenants").select("slug").eq("id", tenantId).single()

    if (!tenant) {
      return NextResponse.json({ error: "Tenant não encontrado" }, { status: 404 })
    }

    // Criar ou buscar customer no Stripe
    let customerId: string

    if (customerEmail) {
      // Buscar customer existente
      const customers = await stripe.customers.list({
        email: customerEmail,
        limit: 1,
      })

      if (customers.data.length > 0) {
        customerId = customers.data[0].id
      } else {
        // Criar novo customer
        const customer = await stripe.customers.create({
          email: customerEmail,
          name: customerName,
          metadata: {
            tenant_id: tenantId,
            ...metadata,
          },
        })
        customerId = customer.id
      }
    } else {
      // Customer anônimo
      const customer = await stripe.customers.create({
        metadata: {
          tenant_id: tenantId,
          appointment_id: appointmentId || undefined,
          ...metadata,
        },
      })
      customerId = customer.id
    }

    // Criar Payment Intent
    const paymentIntent = await stripe.paymentIntents.create({
      amount: Math.round(amount * 100), // Converter para centavos
      currency: currency.toLowerCase(),
      customer: customerId,
      metadata: {
        tenant_id: tenantId,
        appointment_id: appointmentId || undefined,
        ...metadata,
      },
      automatic_payment_methods: {
        enabled: true,
      },
    })

    // Criar registro de pagamento no banco
    const { error: paymentError } = await supabase.from("payments").insert({
      tenant_id: tenantId,
      appointment_id: appointmentId || null,
      gateway_payment_intent_id: paymentIntent.id,
      valor: amount,
      moeda: currency.toUpperCase(),
      status: "pending",
      metodo_pagamento: "card",
      gateway_metadata: paymentIntent,
    })

    if (paymentError) {
      console.error("Erro ao criar pagamento:", paymentError)
    }

    return NextResponse.json({
      clientSecret: paymentIntent.client_secret,
      paymentIntentId: paymentIntent.id,
    })
  } catch (error) {
    const message = error instanceof Error ? error.message : "Erro ao criar checkout"
    console.error("Erro ao criar checkout:", error)
    return NextResponse.json({ error: message }, { status: 500 })
  }
}

