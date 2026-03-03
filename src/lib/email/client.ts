import { Resend } from "resend"

if (!process.env.RESEND_API_KEY) {
  console.warn("RESEND_API_KEY não configurada. Emails não serão enviados.")
}

export const resend = process.env.RESEND_API_KEY
  ? new Resend(process.env.RESEND_API_KEY)
  : null

export interface EmailOptions {
  to: string | string[]
  subject: string
  html: string
  from?: string
  replyTo?: string
}

export async function sendEmail(options: EmailOptions) {
  if (!resend) {
    console.warn("Resend não configurado. Email não enviado:", options.subject)
    return { success: false, error: "Email service not configured" }
  }

  try {
    const fromEmail = options.from || process.env.RESEND_FROM_EMAIL || "noreply@barbersplatform.com"
    
    const result = await resend.emails.send({
      from: fromEmail,
      to: Array.isArray(options.to) ? options.to : [options.to],
      subject: options.subject,
      html: options.html,
      reply_to: options.replyTo,
    })

    return { success: true, data: result }
  } catch (error) {
    console.error("Erro ao enviar email:", error)
    return { success: false, error: error instanceof Error ? error.message : "Unknown error" }
  }
}

