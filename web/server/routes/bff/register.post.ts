export default defineEventHandler(async (event) => {
  const body = await readBody<{ full_name?: string, email?: string, password?: string }>(event)

  const registered = await callApi(event, '/api/auth/register', {
    method: 'POST',
    body,
  })

  if (registered.status !== 201) {
    setResponseStatus(event, registered.status)
    return registered.data ?? null
  }

  const loggedIn = await callApi(event, '/api/auth/login', {
    method: 'POST',
    body: { email: body?.email, password: body?.password },
  })

  if (loggedIn.status >= 400) {
    setResponseStatus(event, loggedIn.status || 503)
    return {
      detail: 'Аккаунт создан, но выполнить автоматический вход не удалось. Попробуйте войти вручную.',
    }
  }

  setResponseStatus(event, 201)
  return loggedIn.data ?? registered.data ?? null
})
