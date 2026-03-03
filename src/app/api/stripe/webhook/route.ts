import { NextRequest, NextResponse } from "next/server"
/* eslint-disable @typescript-eslint/no-explicit-any */
import { getStripe, getWebhookSecret } from "@/lib/stripe/server"
import { createClient } from "@/lib/supabase/server"
import type { SupabaseClient } from "@supabase/supabase-js"

export async function POST(req: NextRequest) {
  const body = await req.text()
  const signature = req.headers.get("stripe-signature")

  if (!signature) {
    return NextResponse.json({ error: "Sem assinatura" }, { status: 400 })
  }

  const webhookSecret = getWebhookSecret()
  if (!webhookSecret) {
    console.error("STRIPE_WEBHOOK_SECRET não configurada")
    return NextResponse.json({ error: "Configuração inválida" }, { status: 500 })
  }

  const stripe = getStripe()
  let event: any

  try {
    event = stripe.webhooks.constructEvent(body, signature, webhookSecret)
  } catch (err) {
    console.error("Erro ao verificar webhook:", err)
    return NextResponse.json({ error: "Webhook inválido" }, { status: 400 })
  }

  const supabase = await createClient()

  try {
    switch (event.type) {
      // Eventos de subscrição
      case "customer.subscription.created":
      case "customer.subscription.updated": {
        const subscription = event.data.object as any
        await handleSubscriptionUpdate(supabase, subscription)
        break
      }

      case "customer.subscription.deleted": {
        const subscription = event.data.object as any
        await handleSubscriptionDeleted(supabase, subscription)
        break
      }

      // Eventos de pagamento
      case "payment_intent.succeeded": {
        const paymentIntent = event.data.object as any
        await handlePaymentSuccess(supabase, paymentIntent)
        break
      }

      case "payment_intent.payment_failed": {
        const paymentIntent = event.data.object as any
        await handlePaymentFailed(supabase, paymentIntent)
        break
      }

      // Eventos de fatura
      case "invoice.paid": {
        const invoice = event.data.object as any
        await handleInvoicePaid(supabase, invoice)
        break
      }

      case "invoice.payment_failed": {
        const invoice = event.data.object as any
        await handleInvoiceFailed(supabase, invoice)
        break
      }

      // Eventos de reembolso
      case "charge.refunded": {
        const charge = event.data.object as any
        await handleRefund(supabase, charge)
        break
      }

      default:
        console.log(`Evento não tratado: ${event.type}`)
    }

    return NextResponse.json({ received: true })
  } catch (error) {
    console.error("Erro ao processar webhook:", error)
    return NextResponse.json({ error: "Erro ao processar webhook" }, { status: 500 })
  }
}

async function handleSubscriptionUpdate(supabase: SupabaseClient, subscription: any) {
  const tenantId = subscription.metadata.tenant_id
  if (!tenantId) return

  const priceId = subscription.items.data[0]?.price.id
  const plan = getPlanFromPriceId(priceId)

  // Atualizar subscrição
  const { error } = await supabase
    .from("subscriptions")
    .update({
      status: subscription.status === "active" ? "active" : subscription.status === "past_due" ? "past_due" : "canceled",
      current_period_start: new Date(subscription.current_period_start * 1000).toISOString(),
      current_period_end: new Date(subscription.current_period_end * 1000).toISOString(),
      gateway_metadata: subscription,
      updated_at: new Date().toISOString(),
    })
    .eq("gateway_subscription_id", subscription.id)

  if (error) {
    console.error("Erro ao atualizar subscrição:", error)
  }

  // Atualizar tenant
  await supabase
    .from("tenants")
    .update({
      plano: plan,
      estado_subscricao: subscription.status === "active" ? "active" : "past_due",
      updated_at: new Date().toISOString(),
    })
    .eq("id", tenantId)
}

async function handleSubscriptionDeleted(supabase: SupabaseClient, subscription: any) {
  const tenantId = subscription.metadata.tenant_id
  if (!tenantId) return

  // Marcar subscrição como cancelada
  await supabase
    .from("subscriptions")
    .update({
      status: "canceled",
      canceled_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    })
    .eq("gateway_subscription_id", subscription.id)

  // Atualizar tenant
  await supabase
    .from("tenants")
    .update({
      estado_subscricao: "expired",
      updated_at: new Date().toISOString(),
    })
    .eq("id", tenantId)

  // Criar notificação de aviso
  await createWarningNotification(supabase, tenantId, "A sua subscrição foi cancelada. As funcionalidades serão limitadas em breve.")
}

async function handlePaymentSuccess(supabase: SupabaseClient, paymentIntent: any) {
  const appointmentId = paymentIntent.metadata.appointment_id
  const tenantId = paymentIntent.metadata.tenant_id

  if (!appointmentId || !tenantId) return

  // Atualizar pagamento
  const { error } = await supabase
    .from("payments")
    .update({
      status: "completed",
      data_pagamento: new Date().toISOString(),
      gateway_payment_id: paymentIntent.id,
      gateway_metadata: paymentIntent,
      updated_at: new Date().toISOString(),
    })
    .eq("gateway_payment_intent_id", paymentIntent.id)

  if (error) {
    console.error("Erro ao atualizar pagamento:", error)
  }
}

async function handlePaymentFailed(supabase: SupabaseClient, paymentIntent: any) {
  const appointmentId = paymentIntent.metadata.appointment_id
  const tenantId = paymentIntent.metadata.tenant_id

  if (!appointmentId || !tenantId) return

  // Atualizar pagamento
  await supabase
    .from("payments")
    .update({
      status: "failed",
      gateway_metadata: paymentIntent,
      updated_at: new Date().toISOString(),
    })
    .eq("gateway_payment_intent_id", paymentIntent.id)
}

async function handleInvoicePaid(supabase: SupabaseClient, invoice: any) {
  const subscriptionId = invoice.subscription as string
  if (!subscriptionId) return

  // Buscar subscrição
  const { data: subscription } = await supabase
    .from("subscriptions")
    .select("id, tenant_id")
    .eq("gateway_subscription_id", subscriptionId)
    .single()

  if (!subscription) return

  // Criar/atualizar fatura
  await supabase.from("invoices").upsert({
    tenant_id: subscription.tenant_id,
    subscription_id: subscription.id,
    gateway_invoice_id: invoice.id,
    numero: invoice.number || invoice.id,
    valor: invoice.amount_paid / 100,
    moeda: invoice.currency,
    status: "paid",
    data_vencimento: invoice.due_date ? new Date(invoice.due_date * 1000).toISOString() : null,
    data_pagamento: invoice.status === "paid" ? new Date().toISOString() : null,
    gateway_metadata: invoice,
    created_at: new Date(invoice.created * 1000).toISOString(),
    updated_at: new Date().toISOString(),
  })
}

async function handleInvoiceFailed(supabase: SupabaseClient, invoice: any) {
  const subscriptionId = invoice.subscription as string
  if (!subscriptionId) return

  // Buscar subscrição
  const { data: subscription } = await supabase
    .from("subscriptions")
    .select("tenant_id")
    .eq("gateway_subscription_id", subscriptionId)
    .single()

  if (!subscription) return

  // Atualizar fatura
  await supabase
    .from("invoices")
    .update({
      status: "past_due",
      updated_at: new Date().toISOString(),
    })
    .eq("gateway_invoice_id", invoice.id)

  // Criar notificação de aviso
  await createWarningNotification(
    supabase,
    subscription.tenant_id,
    `Falha no pagamento da fatura. A sua subscrição será suspensa em 3 dias se o pagamento não for efetuado.`
  )
}

async function handleRefund(supabase: SupabaseClient, charge: any) {
  const paymentIntentId = charge.payment_intent as string
  if (!paymentIntentId) return

  // Buscar pagamento
  const { data: payment } = await supabase
    .from("payments")
    .select("id, tenant_id, appointment_id")
    .eq("gateway_payment_intent_id", paymentIntentId)
    .single()

  if (!payment) return

  // Atualizar status do pagamento
  await supabase
    .from("payments")
    .update({
      status: charge.refunded ? "refunded" : "partially_refunded",
      gateway_metadata: charge,
      updated_at: new Date().toISOString(),
    })
    .eq("id", payment.id)
}

function getPlanFromPriceId(priceId: string | undefined): "basic" | "standard" | "premium" {
  if (!priceId) return "basic"

  if (priceId === process.env.STRIPE_PRICE_ID_BASIC) return "basic"
  if (priceId === process.env.STRIPE_PRICE_ID_STANDARD) return "standard"
  if (priceId === process.env.STRIPE_PRICE_ID_PREMIUM) return "premium"

  return "basic"
}

async function createWarningNotification(supabase: SupabaseClient, tenantId: string, message: string) {
  // Buscar todos os owners/managers do tenant
  const { data: users } = await supabase
    .from("tenant_users")
    .select("user_id")
    .eq("tenant_id", tenantId)
    .in("papel", ["owner", "manager"])
    .is("deleted_at", null)

  if (!users) return

  // Criar notificações
  const notifications = users.map((tu) => ({
    tenant_id: tenantId,
    user_id: tu.user_id,
    tipo: "warning",
    titulo: "Aviso de Subscrição",
    mensagem: message,
    dados: { priority: "high" },
  }))

  await supabase.from("notifications").insert(notifications)
}

