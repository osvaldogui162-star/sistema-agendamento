import { NextRequest, NextResponse } from "next/server"
import { getStripe } from "@/lib/stripe/server"
import { createClient } from "@/lib/supabase/server"

export async function POST(req: NextRequest) {
  try {
    const body = await req.json()
    const { appointmentId, tenantId, amount, currency = "eur", customerEmail, customerName } = body

    if (!appointmentId || !tenantId || !amount) {
      return NextResponse.json({ error: "Dados incompletos" }, { status: 400 })
    }

    const supabase = await createClient()
    const stripe = getStripe()

    // Buscar appointment para validar
    const { data: appointment } = await supabase
      .from("appointments")
      .select("service:services(preco)")
      .eq("id", appointmentId)
      .single()

    if (!appointment) {
      return NextResponse.json({ error: "Agendamento não encontrado" }, { status: 404 })
    }

    const servicePrice = appointment.service?.preco || 0

    // Validar que o depósito não excede o valor do serviço
    if (amount > servicePrice) {
      return NextResponse.json({ error: "Depósito não pode exceder o valor do serviço" }, { status: 400 })
    }

    // Criar ou buscar customer
    let customerId: string

    if (customerEmail) {
      const customers = await stripe.customers.list({
        email: customerEmail,
        limit: 1,
      })

      if (customers.data.length > 0) {
        customerId = customers.data[0].id
      } else {
        const customer = await stripe.customers.create({
          email: customerEmail,
          name: customerName,
          metadata: {
            tenant_id: tenantId,
            appointment_id: appointmentId,
          },
        })
        customerId = customer.id
      }
    } else {
      const customer = await stripe.customers.create({
        metadata: {
          tenant_id: tenantId,
          appointment_id: appointmentId,
        },
      })
      customerId = customer.id
    }

    // Criar Payment Intent para depósito
    const paymentIntent = await stripe.paymentIntents.create({
      amount: Math.round(amount * 100),
      currency: currency.toLowerCase(),
      customer: customerId,
      metadata: {
        tenant_id: tenantId,
        appointment_id: appointmentId,
        type: "deposit",
      },
      automatic_payment_methods: {
        enabled: true,
      },
    })

    // Criar registro de pagamento como depósito
    const { error: paymentError } = await supabase.from("payments").insert({
      tenant_id: tenantId,
      appointment_id: appointmentId,
      gateway_payment_intent_id: paymentIntent.id,
      valor: amount,
      moeda: currency.toUpperCase(),
      status: "pending",
      metodo_pagamento: "card",
      notas: "Depósito",
      gateway_metadata: { ...paymentIntent, type: "deposit" },
    })

    if (paymentError) {
      console.error("Erro ao criar depósito:", paymentError)
    }

    return NextResponse.json({
      clientSecret: paymentIntent.client_secret,
      paymentIntentId: paymentIntent.id,
    })
  } catch (error: any) {
    console.error("Erro ao criar depósito:", error)
    return NextResponse.json({ error: error.message || "Erro ao criar depósito" }, { status: 500 })
  }
}

