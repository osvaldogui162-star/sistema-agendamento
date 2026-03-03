import { google } from "googleapis"
import { createAdminClient } from "@/lib/supabase/admin"

export interface GoogleCalendarEvent {
  summary: string
  description?: string
  start: {
    dateTime: string
    timeZone: string
  }
  end: {
    dateTime: string
    timeZone: string
  }
  attendees?: Array<{ email: string }>
  location?: string
}

export async function getGoogleCalendarClient(tenantId: string) {
  const supabase = createAdminClient()

  // Buscar credenciais do Google Calendar
  const { data: integration, error } = await supabase
    .from("integrations")
    .select("credentials, config")
    .eq("tenant_id", tenantId)
    .eq("tipo", "google_calendar")
    .eq("ativo", true)
    .is("deleted_at", null)
    .single()

  if (error || !integration) {
    throw new Error("Integração Google Calendar não encontrada ou inativa")
  }

  const credentials = integration.credentials as {
    access_token: string
    refresh_token: string
    expiry_date?: number
  }

  const oauth2Client = new google.auth.OAuth2(
    process.env.GOOGLE_CLIENT_ID,
    process.env.GOOGLE_CLIENT_SECRET,
    `${process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000"}/api/integrations/google/callback`
  )

  oauth2Client.setCredentials({
    access_token: credentials.access_token,
    refresh_token: credentials.refresh_token,
    expiry_date: credentials.expiry_date,
  })

  // Atualizar token se necessário
  if (credentials.expiry_date && credentials.expiry_date < Date.now()) {
    const { credentials: newCredentials } = await oauth2Client.refreshAccessToken()
    
    await supabase
      .from("integrations")
      .update({
        credentials: {
          ...credentials,
          access_token: newCredentials.access_token,
          expiry_date: newCredentials.expiry_date,
        },
      })
      .eq("tenant_id", tenantId)
      .eq("tipo", "google_calendar")

    oauth2Client.setCredentials(newCredentials)
  }

  return google.calendar({ version: "v3", auth: oauth2Client })
}

export async function createGoogleCalendarEvent(
  tenantId: string,
  event: GoogleCalendarEvent,
  calendarId: string = "primary"
) {
  try {
    const calendar = await getGoogleCalendarClient(tenantId)

    const response = await calendar.events.insert({
      calendarId,
      requestBody: event,
    })

    return { success: true, eventId: response.data.id, data: response.data }
  } catch (error) {
    console.error("Erro ao criar evento no Google Calendar:", error)
    return {
      success: false,
      error: error instanceof Error ? error.message : "Unknown error",
    }
  }
}

export async function updateGoogleCalendarEvent(
  tenantId: string,
  eventId: string,
  event: Partial<GoogleCalendarEvent>,
  calendarId: string = "primary"
) {
  try {
    const calendar = await getGoogleCalendarClient(tenantId)

    const response = await calendar.events.update({
      calendarId,
      eventId,
      requestBody: event as any,
    })

    return { success: true, data: response.data }
  } catch (error) {
    console.error("Erro ao atualizar evento no Google Calendar:", error)
    return {
      success: false,
      error: error instanceof Error ? error.message : "Unknown error",
    }
  }
}

export async function deleteGoogleCalendarEvent(
  tenantId: string,
  eventId: string,
  calendarId: string = "primary"
) {
  try {
    const calendar = await getGoogleCalendarClient(tenantId)

    await calendar.events.delete({
      calendarId,
      eventId,
    })

    return { success: true }
  } catch (error) {
    console.error("Erro ao deletar evento no Google Calendar:", error)
    return {
      success: false,
      error: error instanceof Error ? error.message : "Unknown error",
    }
  }
}

export async function syncAppointmentToGoogleCalendar(
  tenantId: string,
  appointmentId: string
) {
  const supabase = createAdminClient()

  // Buscar dados do agendamento
  const { data: appointment, error } = await supabase
    .from("appointments")
    .select(`
      *,
      services:service_id (nome, preco),
      barbers:barber_id (nome),
      locations:location_id (nome, morada)
    `)
    .eq("id", appointmentId)
    .single()

  if (error || !appointment) {
    throw new Error("Agendamento não encontrado")
  }

  const serviceName = (appointment.services as any)?.nome || "Serviço"
  const barberName = (appointment.barbers as any)?.nome
  const location = (appointment.locations as any)

  const startDate = new Date(appointment.data_hora_inicio)
  const endDate = new Date(appointment.data_hora_fim)

  // Buscar timezone do tenant
  const { data: settings } = await supabase
    .from("tenant_settings")
    .select("timezone")
    .eq("tenant_id", tenantId)
    .single()

  const timezone = (settings as any)?.timezone || "Europe/Lisbon"

  const event: GoogleCalendarEvent = {
    summary: `${serviceName}${barberName ? ` - ${barberName}` : ""}`,
    description: `Cliente: ${appointment.cliente_nome}\n${appointment.cliente_notas ? `Notas: ${appointment.cliente_notas}` : ""}`,
    start: {
      dateTime: startDate.toISOString(),
      timeZone: timezone,
    },
    end: {
      dateTime: endDate.toISOString(),
      timeZone: timezone,
    },
    attendees: appointment.cliente_email
      ? [{ email: appointment.cliente_email }]
      : undefined,
    location: location?.morada || location?.nome,
  }

  return await createGoogleCalendarEvent(tenantId, event)
}

