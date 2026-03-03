import { createAdminClient } from "@/lib/supabase/admin"

export interface WhatsAppMessage {
  to: string
  message: string
  template?: string
  variables?: Record<string, string>
}

export async function sendWhatsAppMessage(
  tenantId: string,
  message: WhatsAppMessage
) {
  const supabase = createAdminClient()

  // Buscar credenciais do WhatsApp
  const { data: integration, error } = await supabase
    .from("integrations")
    .select("credentials, config")
    .eq("tenant_id", tenantId)
    .eq("tipo", "whatsapp_business")
    .eq("ativo", true)
    .is("deleted_at", null)
    .single()

  if (error || !integration) {
    throw new Error("Integração WhatsApp não encontrada ou inativa")
  }

  const credentials = integration.credentials as {
    api_key: string
    phone_number_id?: string
    business_account_id?: string
  }

  const config = integration.config as {
    api_url?: string
  } || {}

  // Usar WhatsApp Business API ou Twilio
  const apiUrl = config.api_url || `https://graph.facebook.com/v18.0/${credentials.phone_number_id}/messages`

  try {
    const response = await fetch(apiUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${credentials.api_key}`,
      },
      body: JSON.stringify({
        messaging_product: "whatsapp",
        to: message.to.replace(/\D/g, ""), // Remover caracteres não numéricos
        type: message.template ? "template" : "text",
        ...(message.template
          ? {
              template: {
                name: message.template,
                language: { code: "pt" },
                components: message.variables
                  ? [
                      {
                        type: "body",
                        parameters: Object.entries(message.variables).map(
                          ([key, value]) => ({
                            type: "text",
                            text: value,
                          })
                        ),
                      },
                    ]
                  : undefined,
              },
            }
          : {
              text: { body: message.message },
            }),
      }),
    })

    if (!response.ok) {
      const errorData = await response.json()
      throw new Error(errorData.error?.message || "Erro ao enviar mensagem")
    }

    const data = await response.json()

    // Atualizar última sincronização
    await supabase
      .from("integrations")
      .update({
        ultima_sincronizacao: new Date().toISOString(),
      })
      .eq("tenant_id", tenantId)
      .eq("tipo", "whatsapp_business")

    return { success: true, messageId: data.messages?.[0]?.id, data }
  } catch (error) {
    console.error("Erro ao enviar mensagem WhatsApp:", error)
    return {
      success: false,
      error: error instanceof Error ? error.message : "Unknown error",
    }
  }
}

export async function sendAppointmentWhatsAppNotification(
  tenantId: string,
  appointmentId: string,
  type: "confirmation" | "reminder" | "cancellation"
) {
  const supabase = createAdminClient()

  // Buscar dados do agendamento
  const { data: appointment, error } = await supabase
    .from("appointments")
    .select(`
      *,
      services:service_id (nome),
      barbers:barber_id (nome),
      locations:location_id (nome)
    `)
    .eq("id", appointmentId)
    .single()

  if (error || !appointment) {
    throw new Error("Agendamento não encontrado")
  }

  if (!appointment.cliente_telefone) {
    throw new Error("Telefone do cliente não disponível")
  }

  const serviceName = (appointment.services as any)?.nome || "Serviço"
  const barberName = (appointment.barbers as any)?.nome
  const appointmentDate = new Date(appointment.data_hora_inicio)
  const formattedDate = appointmentDate.toLocaleDateString("pt-PT", {
    day: "numeric",
    month: "long",
    year: "numeric",
  })
  const formattedTime = appointmentDate.toLocaleTimeString("pt-PT", {
    hour: "2-digit",
    minute: "2-digit",
  })

  let message = ""

  switch (type) {
    case "confirmation":
      message = `✅ Marcação Confirmada!\n\nOlá ${appointment.cliente_nome},\n\nA tua marcação foi confirmada:\n\n📅 Data: ${formattedDate}\n🕐 Hora: ${formattedTime}\n✂️ Serviço: ${serviceName}${barberName ? `\n👤 Barbeiro: ${barberName}` : ""}\n\nEsperamos por ti!`
      break

    case "reminder":
      message = `🔔 Lembrete de Marcação\n\nOlá ${appointment.cliente_nome},\n\nLembramos-te da tua marcação:\n\n📅 Data: ${formattedDate}\n🕐 Hora: ${formattedTime}\n✂️ Serviço: ${serviceName}${barberName ? `\n👤 Barbeiro: ${barberName}` : ""}\n\nEsperamos por ti!`
      break

    case "cancellation":
      message = `❌ Marcação Cancelada\n\nOlá ${appointment.cliente_nome},\n\nA tua marcação foi cancelada:\n\n📅 Data: ${formattedDate}\n🕐 Hora: ${formattedTime}\n✂️ Serviço: ${serviceName}\n\nSe precisares de reagendar, contacta-nos.`
      break
  }

  return await sendWhatsAppMessage(tenantId, {
    to: appointment.cliente_telefone,
    message,
  })
}

