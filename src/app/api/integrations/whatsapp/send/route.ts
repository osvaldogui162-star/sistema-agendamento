import { NextRequest, NextResponse } from "next/server"
import { createClient } from "@/lib/supabase/server"
import { sendWhatsAppMessage, sendAppointmentWhatsAppNotification } from "@/lib/integrations/whatsapp"

export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient()
    const {
      data: { user },
    } = await supabase.auth.getUser()

    if (!user) {
      return NextResponse.json({ error: "Não autenticado" }, { status: 401 })
    }

    const body = await request.json()
    const { type, appointmentId, message, to } = body

    // Buscar tenant do usuário
    const { data: tenantUser } = await supabase
      .from("tenant_users")
      .select("tenant_id")
      .eq("user_id", user.id)
      .is("deleted_at", null)
      .maybeSingle()

    if (!tenantUser) {
      return NextResponse.json({ error: "Tenant não encontrado" }, { status: 404 })
    }

    let result

    if (type === "appointment" && appointmentId) {
      // Enviar notificação de agendamento
      const notificationType = body.notificationType || "confirmation"
      result = await sendAppointmentWhatsAppNotification(
        tenantUser.tenant_id,
        appointmentId,
        notificationType
      )
    } else if (message && to) {
      // Enviar mensagem personalizada
      result = await sendWhatsAppMessage(tenantUser.tenant_id, {
        to,
        message,
      })
    } else {
      return NextResponse.json(
        { error: "Dados incompletos" },
        { status: 400 }
      )
    }

    if (result.success) {
      return NextResponse.json({ success: true, data: result })
    } else {
      return NextResponse.json(
        { error: result.error || "Erro ao enviar mensagem" },
        { status: 500 }
      )
    }
  } catch (error) {
    console.error("Erro ao enviar mensagem WhatsApp:", error)
    return NextResponse.json(
      { error: "Erro interno do servidor" },
      { status: 500 }
    )
  }
}

