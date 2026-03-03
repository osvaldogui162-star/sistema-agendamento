import { createAdminClient } from "@/lib/supabase/admin"
import { sendAppointmentReminder } from "@/lib/email/notifications"

interface AppointmentWithDetails {
  id: string
  tenant_id: string
  cliente_nome: string
  cliente_email: string | null
  data_hora_inicio: string
  services: { nome: string } | null
  barbers: { nome: string } | null
  locations: { nome: string } | null
}

export async function sendScheduledReminders() {
  const supabase = createAdminClient()
  const now = new Date()
  
  // Buscar agendamentos que precisam de lembrete
  // Lembretes 24h antes
  const reminder24hDate = new Date(now.getTime() + 24 * 60 * 60 * 1000)
  const reminder24hStart = new Date(reminder24hDate)
  reminder24hStart.setHours(0, 0, 0, 0)
  const reminder24hEnd = new Date(reminder24hDate)
  reminder24hEnd.setHours(23, 59, 59, 999)

  // Buscar agendamentos que estão entre 24h e 25h no futuro
  const { data: appointments24h, error: error24h } = await supabase
    .from("appointments")
    .select(`
      id,
      tenant_id,
      cliente_nome,
      cliente_email,
      data_hora_inicio,
      lembrete_enviado,
      services:service_id (nome),
      barbers:barber_id (nome),
      locations:location_id (nome)
    `)
    .eq("estado", "scheduled")
    .gte("data_hora_inicio", reminder24hStart.toISOString())
    .lte("data_hora_inicio", reminder24hEnd.toISOString())
    .is("lembrete_enviado", false)
    .is("deleted_at", null)

  if (error24h) {
    console.error("Erro ao buscar agendamentos para lembrete 24h:", error24h)
  }

  // Enviar lembretes 24h
  if (appointments24h && appointments24h.length > 0) {
    for (const appointment of appointments24h as AppointmentWithDetails[]) {
      if (!appointment.cliente_email) continue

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

      try {
        await sendAppointmentReminder({
          tenantId: appointment.tenant_id,
          appointmentId: appointment.id,
          clientEmail: appointment.cliente_email,
          clientName: appointment.cliente_nome,
          appointmentDate: formattedDate,
          appointmentTime: formattedTime,
          serviceName: (appointment.services as any)?.nome || "Serviço",
          barberName: (appointment.barbers as any)?.nome,
          location: (appointment.locations as any)?.nome,
        })
      } catch (error) {
        console.error(`Erro ao enviar lembrete para agendamento ${appointment.id}:`, error)
      }
    }
  }

  // Lembretes 2h antes (opcional, pode ser configurado)
  const reminder2hDate = new Date(now.getTime() + 2 * 60 * 60 * 1000)
  const reminder2hStart = new Date(reminder2hDate)
  reminder2hStart.setMinutes(0, 0, 0)
  const reminder2hEnd = new Date(reminder2hDate)
  reminder2hEnd.setMinutes(59, 59, 999)

  const { data: appointments2h, error: error2h } = await supabase
    .from("appointments")
    .select(`
      id,
      tenant_id,
      cliente_nome,
      cliente_email,
      data_hora_inicio,
      lembrete_enviado,
      services:service_id (nome),
      barbers:barber_id (nome),
      locations:location_id (nome)
    `)
    .eq("estado", "scheduled")
    .gte("data_hora_inicio", reminder2hStart.toISOString())
    .lte("data_hora_inicio", reminder2hEnd.toISOString())
    .is("lembrete_enviado", true) // Já enviou o de 24h
    .is("deleted_at", null)

  if (error2h) {
    console.error("Erro ao buscar agendamentos para lembrete 2h:", error2h)
  }

  // Nota: Para lembretes 2h, precisaríamos de um campo adicional para rastrear
  // Por enquanto, vamos apenas enviar o de 24h

  return {
    sent24h: appointments24h?.length || 0,
    sent2h: 0,
  }
}

