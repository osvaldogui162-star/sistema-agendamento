interface EmailTemplateProps {
  tenantName?: string
  clientName: string
  appointmentDate: string
  appointmentTime: string
  serviceName: string
  barberName?: string
  location?: string
  cancelUrl?: string
  confirmUrl?: string
}

export function AppointmentConfirmationTemplate({
  tenantName,
  clientName,
  appointmentDate,
  appointmentTime,
  serviceName,
  barberName,
  location,
  cancelUrl,
}: EmailTemplateProps) {
  return `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Confirmação de Marcação</title>
</head>
<body style="margin: 0; padding: 0; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; background-color: #18181b;">
  <table role="presentation" style="width: 100%; border-collapse: collapse; background-color: #18181b;">
    <tr>
      <td align="center" style="padding: 40px 20px;">
        <table role="presentation" style="max-width: 600px; width: 100%; border-collapse: collapse; background-color: #27272a; border-radius: 16px; overflow: hidden;">
          <!-- Header -->
          <tr>
            <td style="background: linear-gradient(135deg, #fbbf24 0%, #f59e0b 100%); padding: 40px 30px; text-align: center;">
              <h1 style="margin: 0; color: #18181b; font-size: 28px; font-weight: 700;">Marcação Confirmada!</h1>
            </td>
          </tr>
          
          <!-- Content -->
          <tr>
            <td style="padding: 40px 30px;">
              <p style="margin: 0 0 20px 0; color: #e4e4e7; font-size: 16px; line-height: 1.6;">
                Olá <strong style="color: #fbbf24;">${clientName}</strong>,
              </p>
              
              <p style="margin: 0 0 30px 0; color: #a1a1aa; font-size: 15px; line-height: 1.6;">
                A tua marcação foi confirmada com sucesso!${tenantName ? ` na ${tenantName}` : ""}
              </p>
              
              <!-- Details Card -->
              <div style="background-color: #3f3f46; border-radius: 12px; padding: 24px; margin: 30px 0;">
                <h2 style="margin: 0 0 20px 0; color: #fbbf24; font-size: 18px; font-weight: 600;">Detalhes da Marcação</h2>
                
                <table role="presentation" style="width: 100%; border-collapse: collapse;">
                  <tr>
                    <td style="padding: 8px 0; color: #d4d4d8; font-size: 14px;">Serviço:</td>
                    <td style="padding: 8px 0; color: #e4e4e7; font-size: 14px; font-weight: 600; text-align: right;">${serviceName}</td>
                  </tr>
                  ${barberName ? `
                  <tr>
                    <td style="padding: 8px 0; color: #d4d4d8; font-size: 14px;">Barbeiro:</td>
                    <td style="padding: 8px 0; color: #e4e4e7; font-size: 14px; font-weight: 600; text-align: right;">${barberName}</td>
                  </tr>
                  ` : ""}
                  <tr>
                    <td style="padding: 8px 0; color: #d4d4d8; font-size: 14px;">Data:</td>
                    <td style="padding: 8px 0; color: #e4e4e7; font-size: 14px; font-weight: 600; text-align: right;">${appointmentDate}</td>
                  </tr>
                  <tr>
                    <td style="padding: 8px 0; color: #d4d4d8; font-size: 14px;">Hora:</td>
                    <td style="padding: 8px 0; color: #e4e4e7; font-size: 14px; font-weight: 600; text-align: right;">${appointmentTime}</td>
                  </tr>
                  ${location ? `
                  <tr>
                    <td style="padding: 8px 0; color: #d4d4d8; font-size: 14px;">Local:</td>
                    <td style="padding: 8px 0; color: #e4e4e7; font-size: 14px; font-weight: 600; text-align: right;">${location}</td>
                  </tr>
                  ` : ""}
                </table>
              </div>
              
              ${cancelUrl ? `
              <p style="margin: 30px 0 0 0; text-align: center;">
                <a href="${cancelUrl}" style="display: inline-block; color: #fbbf24; text-decoration: none; font-size: 14px;">Cancelar marcação</a>
              </p>
              ` : ""}
            </td>
          </tr>
          
          <!-- Footer -->
          <tr>
            <td style="padding: 30px; background-color: #18181b; text-align: center; border-top: 1px solid #3f3f46;">
              <p style="margin: 0; color: #71717a; font-size: 12px;">
                Este é um email automático. Por favor, não respondas a este email.
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>
  `
}

export function AppointmentReminderTemplate({
  tenantName,
  clientName,
  appointmentDate,
  appointmentTime,
  serviceName,
  barberName,
  location,
}: EmailTemplateProps) {
  return `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Lembrete de Marcação</title>
</head>
<body style="margin: 0; padding: 0; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; background-color: #18181b;">
  <table role="presentation" style="width: 100%; border-collapse: collapse; background-color: #18181b;">
    <tr>
      <td align="center" style="padding: 40px 20px;">
        <table role="presentation" style="max-width: 600px; width: 100%; border-collapse: collapse; background-color: #27272a; border-radius: 16px; overflow: hidden;">
          <!-- Header -->
          <tr>
            <td style="background: linear-gradient(135deg, #fbbf24 0%, #f59e0b 100%); padding: 40px 30px; text-align: center;">
              <h1 style="margin: 0; color: #18181b; font-size: 28px; font-weight: 700;">Lembrete de Marcação</h1>
            </td>
          </tr>
          
          <!-- Content -->
          <tr>
            <td style="padding: 40px 30px;">
              <p style="margin: 0 0 20px 0; color: #e4e4e7; font-size: 16px; line-height: 1.6;">
                Olá <strong style="color: #fbbf24;">${clientName}</strong>,
              </p>
              
              <p style="margin: 0 0 30px 0; color: #a1a1aa; font-size: 15px; line-height: 1.6;">
                Este é um lembrete da tua marcação${tenantName ? ` na ${tenantName}` : ""}.
              </p>
              
              <!-- Details Card -->
              <div style="background-color: #3f3f46; border-radius: 12px; padding: 24px; margin: 30px 0;">
                <h2 style="margin: 0 0 20px 0; color: #fbbf24; font-size: 18px; font-weight: 600;">Detalhes da Marcação</h2>
                
                <table role="presentation" style="width: 100%; border-collapse: collapse;">
                  <tr>
                    <td style="padding: 8px 0; color: #d4d4d8; font-size: 14px;">Serviço:</td>
                    <td style="padding: 8px 0; color: #e4e4e7; font-size: 14px; font-weight: 600; text-align: right;">${serviceName}</td>
                  </tr>
                  ${barberName ? `
                  <tr>
                    <td style="padding: 8px 0; color: #d4d4d8; font-size: 14px;">Barbeiro:</td>
                    <td style="padding: 8px 0; color: #e4e4e7; font-size: 14px; font-weight: 600; text-align: right;">${barberName}</td>
                  </tr>
                  ` : ""}
                  <tr>
                    <td style="padding: 8px 0; color: #d4d4d8; font-size: 14px;">Data:</td>
                    <td style="padding: 8px 0; color: #e4e4e7; font-size: 14px; font-weight: 600; text-align: right;">${appointmentDate}</td>
                  </tr>
                  <tr>
                    <td style="padding: 8px 0; color: #d4d4d8; font-size: 14px;">Hora:</td>
                    <td style="padding: 8px 0; color: #e4e4e7; font-size: 14px; font-weight: 600; text-align: right;">${appointmentTime}</td>
                  </tr>
                  ${location ? `
                  <tr>
                    <td style="padding: 8px 0; color: #d4d4d8; font-size: 14px;">Local:</td>
                    <td style="padding: 8px 0; color: #e4e4e7; font-size: 14px; font-weight: 600; text-align: right;">${location}</td>
                  </tr>
                  ` : ""}
                </table>
              </div>
              
              <p style="margin: 30px 0 0 0; color: #a1a1aa; font-size: 14px; line-height: 1.6;">
                Esperamos por ti! Se precisares de alterar ou cancelar a marcação, entra em contacto connosco.
              </p>
            </td>
          </tr>
          
          <!-- Footer -->
          <tr>
            <td style="padding: 30px; background-color: #18181b; text-align: center; border-top: 1px solid #3f3f46;">
              <p style="margin: 0; color: #71717a; font-size: 12px;">
                Este é um email automático. Por favor, não respondas a este email.
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>
  `
}

export function AppointmentCancellationTemplate({
  tenantName,
  clientName,
  appointmentDate,
  appointmentTime,
  serviceName,
}: EmailTemplateProps) {
  return `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Marcação Cancelada</title>
</head>
<body style="margin: 0; padding: 0; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; background-color: #18181b;">
  <table role="presentation" style="width: 100%; border-collapse: collapse; background-color: #18181b;">
    <tr>
      <td align="center" style="padding: 40px 20px;">
        <table role="presentation" style="max-width: 600px; width: 100%; border-collapse: collapse; background-color: #27272a; border-radius: 16px; overflow: hidden;">
          <!-- Header -->
          <tr>
            <td style="background: linear-gradient(135deg, #ef4444 0%, #dc2626 100%); padding: 40px 30px; text-align: center;">
              <h1 style="margin: 0; color: #ffffff; font-size: 28px; font-weight: 700;">Marcação Cancelada</h1>
            </td>
          </tr>
          
          <!-- Content -->
          <tr>
            <td style="padding: 40px 30px;">
              <p style="margin: 0 0 20px 0; color: #e4e4e7; font-size: 16px; line-height: 1.6;">
                Olá <strong style="color: #fbbf24;">${clientName}</strong>,
              </p>
              
              <p style="margin: 0 0 30px 0; color: #a1a1aa; font-size: 15px; line-height: 1.6;">
                A tua marcação foi cancelada.${tenantName ? ` na ${tenantName}` : ""}
              </p>
              
              <!-- Details Card -->
              <div style="background-color: #3f3f46; border-radius: 12px; padding: 24px; margin: 30px 0;">
                <h2 style="margin: 0 0 20px 0; color: #fbbf24; font-size: 18px; font-weight: 600;">Detalhes da Marcação Cancelada</h2>
                
                <table role="presentation" style="width: 100%; border-collapse: collapse;">
                  <tr>
                    <td style="padding: 8px 0; color: #d4d4d8; font-size: 14px;">Serviço:</td>
                    <td style="padding: 8px 0; color: #e4e4e7; font-size: 14px; font-weight: 600; text-align: right;">${serviceName}</td>
                  </tr>
                  <tr>
                    <td style="padding: 8px 0; color: #d4d4d8; font-size: 14px;">Data:</td>
                    <td style="padding: 8px 0; color: #e4e4e7; font-size: 14px; font-weight: 600; text-align: right;">${appointmentDate}</td>
                  </tr>
                  <tr>
                    <td style="padding: 8px 0; color: #d4d4d8; font-size: 14px;">Hora:</td>
                    <td style="padding: 8px 0; color: #e4e4e7; font-size: 14px; font-weight: 600; text-align: right;">${appointmentTime}</td>
                  </tr>
                </table>
              </div>
              
              <p style="margin: 30px 0 0 0; color: #a1a1aa; font-size: 14px; line-height: 1.6;">
                Se precisares de reagendar, não hesites em contactar-nos.
              </p>
            </td>
          </tr>
          
          <!-- Footer -->
          <tr>
            <td style="padding: 30px; background-color: #18181b; text-align: center; border-top: 1px solid #3f3f46;">
              <p style="margin: 0; color: #71717a; font-size: 12px;">
                Este é um email automático. Por favor, não respondas a este email.
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>
  `
}

