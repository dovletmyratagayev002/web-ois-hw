import type { SeatsUpdate } from '~/types/api'

const HIDE_TIMEOUT_MS = 60_000

export default defineNuxtPlugin(() => {
  const live = useLiveSeats()
  const statuses = useLiveStatuses()
  const connected = useLiveConnected()

  onNuxtReady(() => {
    let source: EventSource | null = null
    let hideTimer: ReturnType<typeof setTimeout> | undefined

    function connect() {
      if (source && source.readyState !== EventSource.CLOSED) {
        return
      }

      const es = new EventSource('/api/live/seats')
      source = es

      es.addEventListener('open', () => {
        connected.value = es.readyState === EventSource.OPEN
      })

      es.addEventListener('error', () => {
        connected.value = es.readyState === EventSource.OPEN
      })

      es.addEventListener('snapshot', (message) => {
        const items: SeatsUpdate[] = JSON.parse(message.data)
        live.value = Object.fromEntries(items.map(item => [item.event_id, item.free_seats]))
        const nextStatuses: Record<number, string> = {}
        for (const item of items) {
          if (item.status) {
            nextStatuses[item.event_id] = item.status
          }
        }
        statuses.value = nextStatuses
      })

      es.addEventListener('seats', (message) => {
        const { event_id, free_seats, status }: SeatsUpdate = JSON.parse(message.data)
        live.value[event_id] = free_seats
        if (status) {
          statuses.value[event_id] = status
        }
      })
    }

    function disconnect() {
      if (source) {
        source.close()
        source = null
      }
      connected.value = false
    }

    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') {
        clearTimeout(hideTimer)
        hideTimer = setTimeout(() => {
          disconnect()
        }, HIDE_TIMEOUT_MS)
      }
      else if (document.visibilityState === 'visible') {
        clearTimeout(hideTimer)
        connect()
      }
    })

    if (document.visibilityState === 'visible') {
      connect()
    }
  })
})
