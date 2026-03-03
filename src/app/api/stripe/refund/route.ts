import { NextRequest, NextResponse } from "next/server"
import { getStripe } from "@/lib/stripe/server"
import { createClient } from "@/lib/supabase/server"

export async function POST(req: NextRequest) {
  try {
    const body = await req.json()
    const { paymentId, amount, reason } = body

    if (!paymentId) {
      return NextResponse.json({ error: "ID do pagamento é obrigatório" }, { status: 400 })
    }

    const supabase = await createClient()
    const stripe = getStripe()

    // Buscar pagamento
    const { data: payment, error: paymentError } = await supabase
      .from("payments")
      .select("gateway_payment_intent_id, valor, tenant_id, appointment_id")
      .eq("id", paymentId)
      .single()

    if (paymentError || !payment) {
      return NextResponse.json({ error: "Pagamento não encontrado" }, { status: 404 })
    }

    if (!payment.gateway_payment_intent_id) {
      return NextResponse.json({ error: "Pagamento não possui ID do gateway" }, { status: 400 })
    }

    // Buscar Payment Intent
    const paymentIntent = await stripe.paymentIntents.retrieve(payment.gateway_payment_intent_id)

    if (!paymentIntent.latest_charge) {
      return NextResponse.json({ error: "Charge não encontrado" }, { status: 400 })
    }

    // Criar reembolso
    const refundAmount = amount ? Math.round(amount * 100) : undefined // Se não especificado, reembolso total

    const refund = await stripe.refunds.create({
      charge: paymentIntent.latest_charge as string,
      amount: refundAmount,
      reason: reason ? (reason as Stripe.RefundCreateParams.Reason) : undefined,
      metadata: {
        payment_id: paymentId,
        tenant_id: payment.tenant_id,
        appointment_id: payment.appointment_id || "",
      },
    })

    // Atualizar status do pagamento
    const newStatus = refundAmount && refundAmount < payment.valor * 100 ? "partially_refunded" : "refunded"

    await supabase
      .from("payments")
      .update({
        status: newStatus,
        gateway_metadata: refund,
        updated_at: new Date().toISOString(),
      })
      .eq("id", paymentId)

    return NextResponse.json({
      refundId: refund.id,
      amount: refund.amount / 100,
      status: refund.status,
    })
  } catch (error: any) {
    console.error("Erro ao criar reembolso:", error)
    return NextResponse.json({ error: error.message || "Erro ao criar reembolso" }, { status: 500 })
  }
}

