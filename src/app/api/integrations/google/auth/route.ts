import { NextRequest, NextResponse } from "next/server"
import { google } from "googleapis"
import { createClient } from "@/lib/supabase/server"

export async function GET(request: NextRequest) {
  try {
    const supabase = await createClient()
    const {
      data: { user },
    } = await supabase.auth.getUser()

    if (!user) {
      return NextResponse.redirect(new URL("/login", request.url))
    }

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

    const oauth2Client = new google.auth.OAuth2(
      process.env.GOOGLE_CLIENT_ID,
      process.env.GOOGLE_CLIENT_SECRET,
      `${process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000"}/api/integrations/google/callback`
    )

    const scopes = [
      "https://www.googleapis.com/auth/calendar",
      "https://www.googleapis.com/auth/calendar.events",
    ]

    const authUrl = oauth2Client.generateAuthUrl({
      access_type: "offline",
      scope: scopes,
      prompt: "consent",
      state: tenantUser.tenant_id, // Passar tenant_id no state
    })

    return NextResponse.redirect(authUrl)
  } catch (error) {
    console.error("Erro ao iniciar autenticação Google:", error)
    return NextResponse.json(
      { error: "Erro ao iniciar autenticação" },
      { status: 500 }
    )
  }
}

