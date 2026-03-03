import { NextRequest, NextResponse } from "next/server"
import { createAdminClient } from "@/lib/supabase/admin"
import {
  sendAppointmentConfirmation,
  sendAppointmentReminder,
  sendAppointmentCancellation,
} from "@/lib/email/notifications"

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { type, appointmentId, tenantId } = body

    if (!type || !appointmentId || !tenantId) {
      return NextResponse.json(
        { error: "Dados incompletos" },
        { status: 400 }
      )
    }

    const supabase = createAdminClient()

    // Buscar dados do agendamento
    const { data: appointment, error: appointmentError } = await supabase
      .from("appointments")
      .select(`
        *,
        services:service_id (nome),
        barbers:barber_id (nome),
        locations:location_id (nome, morada)
      `)
      .eq("id", appointmentId)
      .single()

    if (appointmentError || !appointment) {
      return NextResponse.json(
        { error: "Agendamento não encontrado" },
        { status: 404 }
      )
    }

    // Formatar data e hora
    const appointmentDate = new Date(appointment.data_hora_inicio)
    const formattedDate = appointmentDate.toLocaleDateString("pt-PT", {
      weekday: "long",
      year: "numeric",
      month: "long",
      day: "numeric",
    })
    const formattedTime = appointmentDate.toLocaleTimeString("pt-PT", {
      hour: "2-digit",
      minute: "2-digit",
    })

    const serviceName = (appointment.services as any)?.nome || "Serviço"
    const barberName = (appointment.barbers as any)?.nome
    const location = (appointment.locations as any)?.nome

    const baseParams = {
      tenantId,
      appointmentId,
      clientEmail: appointment.cliente_email || "",
      clientName: appointment.cliente_nome,
      appointmentDate: formattedDate,
      appointmentTime: formattedTime,
      serviceName,
      barberName,
      location,
    }

    let result

    switch (type) {
      case "confirmation":
        result = await sendAppointmentConfirmation({
          ...baseParams,
          cancelUrl: `${process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000"}/appointments/${appointmentId}/cancel`,
        })
        break

      case "reminder":
        result = await sendAppointmentReminder(baseParams)
        break

      case "cancellation":
        result = await sendAppointmentCancellation({
          tenantId,
          clientEmail: appointment.cliente_email || "",
          clientName: appointment.cliente_nome,
          appointmentDate: formattedDate,
          appointmentTime: formattedTime,
          serviceName,
        })
        break

      default:
        return NextResponse.json(
          { error: "Tipo de notificação inválido" },
          { status: 400 }
        )
    }

    if (result.success) {
      return NextResponse.json({ success: true, message: "Email enviado com sucesso" })
    } else {
      return NextResponse.json(
        { error: result.error || "Erro ao enviar email" },
        { status: 500 }
      )
    }
  } catch (error) {
    console.error("Erro ao enviar notificação:", error)
    return NextResponse.json(
      { error: "Erro interno do servidor" },
      { status: 500 }
    )
  }
}

