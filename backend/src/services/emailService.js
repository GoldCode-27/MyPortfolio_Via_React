function escapeHtml(value) {
  return value.replace(/[&<>"']/g, (character) => {
    const entities = {
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;',
    }
    return entities[character]
  })
}

export function createEmailService(config, fetchImpl = globalThis.fetch) {
  async function sendContactNotification(submission) {
    if (!config.emailConfigured) return { status: 'not_configured', error: null }

    try {
      const name = escapeHtml(submission.name)
      const email = escapeHtml(submission.email)
      const subject = escapeHtml(submission.subject)
      const message = escapeHtml(submission.message)
      const response = await fetchImpl('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${config.resendApiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: config.contactEmailFrom,
          to: [config.contactEmailTo],
          reply_to: submission.email,
          subject: `Portfolio inquiry: ${submission.subject}`,
          text: [
            `Name: ${submission.name}`,
            `Email: ${submission.email}`,
            `Subject: ${submission.subject}`,
            '',
            submission.message,
          ].join('\n'),
          html: `<h2>New portfolio inquiry</h2>
            <p><strong>Name:</strong> ${name}</p>
            <p><strong>Email:</strong> <a href="mailto:${email}">${email}</a></p>
            <p><strong>Subject:</strong> ${subject}</p>
            <p><strong>Message:</strong></p>
            <p>${message.replace(/\r?\n/g, '<br>')}</p>`,
        }),
      })
      if (!response.ok) {
        const responseBody = await response.text()
        let detail = responseBody
        try {
          const parsedBody = JSON.parse(responseBody)
          detail = parsedBody.message || parsedBody.error || responseBody
        } catch {
          detail = responseBody
        }
        throw new Error(
          `Resend request failed (${response.status})${detail ? `: ${detail}` : ''}`,
        )
      }
      return { status: 'sent', error: null }
    } catch (error) {
      return {
        status: 'failed',
        error: error instanceof Error ? error.message.slice(0, 500) : 'Email delivery failed.',
      }
    }
  }

  return { sendContactNotification }
}
