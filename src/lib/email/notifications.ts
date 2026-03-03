import { sendEmail } from "./client"
import {
  AppointmentConfirmationTemplate,
  AppointmentReminderTemplate,
  AppointmentCancellationTemplate,
} from "./templates"
import { createAdminClient } from "@/lib/supabase/admin"

interface SendAppointmentConfirmationParams {
  tenantId: string
  appointmentId: string
  clientEmail: string
  clientName: string
  appointmentDate: string
  appointmentTime: string
  serviceName: string
  barberName?: string
  location?: string
  cancelUrl?: string
}

interface SendAppointmentReminderParams {
  tenantId: string
  appointmentId: string
  clientEmail: string
  clientName: string
  appointmentDate: string
  appointmentTime: string
  serviceName: string
  barberName?: string
  location?: string
}

interface SendAppointmentCancellationParams {
  tenantId: string
  clientEmail: string
  clientName: string
  appointmentDate: string
  appointmentTime: string
  serviceName: string
}

export async function sendAppointmentConfirmation(
  params: SendAppointmentConfirmationParams
) {
  const supabase = createAdminClient()
  
  // Buscar nome do tenant
  const { data: tenant } = await supabase
    .from("tenants")
    .select("nome")
    .eq("id", params.tenantId)
    .single()

  const html = AppointmentConfirmationTemplate({
    tenantName: tenant?.nome,
    clientName: params.clientName,
    appointmentDate: params.appointmentDate,
    appointmentTime: params.appointmentTime,
    serviceName: params.serviceName,
    barberName: params.barberName,
    location: params.location,
    cancelUrl: params.cancelUrl,
  })

  const result = await sendEmail({
    to: params.clientEmail,
    subject: `Marcação Confirmada - ${params.serviceName}`,
    html,
  })

  // Atualizar flag de lembrete enviado
  if (result.success) {
    await supabase
      .from("appointments")
      .update({
        lembrete_enviado: true,
        lembrete_enviado_at: new Date().toISOString(),
      })
      .eq("id", params.appointmentId)
  }

  return result
}

export async function sendAppointmentReminder(
  params: SendAppointmentReminderParams
) {
  const supabase = createAdminClient()
  
  // Buscar nome do tenant
  const { data: tenant } = await supabase
    .from("tenants")
    .select("nome")
    .eq("id", params.tenantId)
    .single()

  const html = AppointmentReminderTemplate({
    tenantName: tenant?.nome,
    clientName: params.clientName,
    appointmentDate: params.appointmentDate,
    appointmentTime: params.appointmentTime,
    serviceName: params.serviceName,
    barberName: params.barberName,
    location: params.location,
  })

  const result = await sendEmail({
    to: params.clientEmail,
    subject: `Lembrete: Marcação ${params.appointmentDate} às ${params.appointmentTime}`,
    html,
  })

  // Atualizar flag de lembrete enviado
  if (result.success) {
    await supabase
      .from("appointments")
      .update({
        lembrete_enviado: true,
        lembrete_enviado_at: new Date().toISOString(),
      })
      .eq("id", params.appointmentId)
  }

  return result
}

export async function sendAppointmentCancellation(
  params: SendAppointmentCancellationParams
) {
  const supabase = createAdminClient()
  
  // Buscar nome do tenant
  const { data: tenant } = await supabase
    .from("tenants")
    .select("nome")
    .eq("id", params.tenantId)
    .single()

  const html = AppointmentCancellationTemplate({
    tenantName: tenant?.nome,
    clientName: params.clientName,
    appointmentDate: params.appointmentDate,
    appointmentTime: params.appointmentTime,
    serviceName: params.serviceName,
  })

  return await sendEmail({
    to: params.clientEmail,
    subject: `Marcação Cancelada - ${params.serviceName}`,
    html,
  })
}

