import { NextRequest, NextResponse } from "next/server"
import { createClient } from "@/lib/supabase/server"
import { syncAppointmentToGoogleCalendar } from "@/lib/integrations/google-calendar"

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
    const { appointmentId, tenantId } = body

    if (!appointmentId || !tenantId) {
      return NextResponse.json(
        { error: "Dados incompletos" },
        { status: 400 }
      )
    }

    const result = await syncAppointmentToGoogleCalendar(tenantId, appointmentId)

    if (result.success && result.eventId) {
      // Atualizar appointment com o ID do evento
      const adminSupabase = (await import("@/lib/supabase/admin")).createAdminClient()
      await adminSupabase
        .from("appointments")
        .update({ google_calendar_event_id: result.eventId })
        .eq("id", appointmentId)
    }

    return NextResponse.json(result)
  } catch (error) {
    console.error("Erro ao sincronizar com Google Calendar:", error)
    // Não retornar erro se a integração não estiver configurada
    if (error instanceof Error && error.message.includes("não encontrada")) {
      return NextResponse.json({ success: false, error: "Integração não configurada" }, { status: 404 })
    }
    return NextResponse.json(
      { error: "Erro ao sincronizar" },
      { status: 500 }
    )
  }
}

