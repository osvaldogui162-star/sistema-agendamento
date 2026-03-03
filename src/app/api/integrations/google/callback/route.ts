import { NextRequest, NextResponse } from "next/server"
import { google } from "googleapis"
import { createAdminClient } from "@/lib/supabase/admin"

export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams
    const code = searchParams.get("code")
    const state = searchParams.get("state") // tenant_id

    if (!code || !state) {
      return NextResponse.redirect(
        new URL("/dashboard/settings/integrations?error=auth_failed", request.url)
      )
    }

    const oauth2Client = new google.auth.OAuth2(
      process.env.GOOGLE_CLIENT_ID,
      process.env.GOOGLE_CLIENT_SECRET,
      `${process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000"}/api/integrations/google/callback`
    )

    const { tokens } = await oauth2Client.getToken(code)

    const supabase = createAdminClient()

    // Verificar se já existe integração
    const { data: existing } = await supabase
      .from("integrations")
      .select("id")
      .eq("tenant_id", state)
      .eq("tipo", "google_calendar")
      .is("deleted_at", null)
      .maybeSingle()

    if (existing) {
      // Atualizar existente
      await supabase
        .from("integrations")
        .update({
          credentials: {
            access_token: tokens.access_token,
            refresh_token: tokens.refresh_token,
            expiry_date: tokens.expiry_date,
          },
          ativo: true,
          ultima_sincronizacao: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        })
        .eq("id", existing.id)
    } else {
      // Criar nova
      await supabase.from("integrations").insert({
        tenant_id: state,
        tipo: "google_calendar",
        nome: "Google Calendar",
        credentials: {
          access_token: tokens.access_token,
          refresh_token: tokens.refresh_token,
          expiry_date: tokens.expiry_date,
        },
        ativo: true,
        ultima_sincronizacao: new Date().toISOString(),
      })
    }

    return NextResponse.redirect(
      new URL("/dashboard/settings/integrations?success=google_connected", request.url)
    )
  } catch (error) {
    console.error("Erro ao processar callback Google:", error)
    return NextResponse.redirect(
      new URL("/dashboard/settings/integrations?error=callback_failed", request.url)
    )
  }
}

