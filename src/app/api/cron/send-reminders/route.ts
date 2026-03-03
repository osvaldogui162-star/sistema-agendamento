import { NextRequest, NextResponse } from "next/server"
import { sendScheduledReminders } from "@/lib/notifications/scheduler"

// Proteger esta rota com um secret
const CRON_SECRET = process.env.CRON_SECRET || "your-secret-key"

export async function GET(request: NextRequest) {
  try {
    // Verificar secret
    const authHeader = request.headers.get("authorization")
    if (authHeader !== `Bearer ${CRON_SECRET}`) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const result = await sendScheduledReminders()

    return NextResponse.json({
      success: true,
      message: "Lembretes enviados",
      ...result,
    })
  } catch (error) {
    console.error("Erro ao enviar lembretes:", error)
    return NextResponse.json(
      { error: "Erro ao processar lembretes" },
      { status: 500 }
    )
  }
}

