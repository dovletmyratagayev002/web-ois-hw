<script setup lang="ts">
import type { EventItem } from '~/types/api'

const route = useRoute()
const config = useRuntimeConfig()

const { data: event, error, refresh } = await useFetch<EventItem>(() => `/api/events/${route.params.id}`)

if (error.value) {
  const notFound = error.value.status === 404 || error.value.status === 422
  throw createError({
    status: notFound ? 404 : 502,
    statusText: notFound ? 'Not Found' : 'Bad Gateway',
    message: notFound ? 'Такого мероприятия нет' : 'Не удалось загрузить мероприятие',
    fatal: true,
  })
}

const liveStatus = useEventStatus(() => event.value!)

const viewers = ref<number | null>(null)

if (import.meta.client) {
  let viewersSource: EventSource | null = null
  let hideTimer: ReturnType<typeof setTimeout> | undefined

  const connectViewers = () => {
    if (viewersSource && viewersSource.readyState !== EventSource.CLOSED) {
      return
    }
    const es = new EventSource(`/api/live/events/${route.params.id}/viewers`)
    viewersSource = es
    es.addEventListener('viewers', (message) => {
      const data = JSON.parse(message.data) as { event_id: number, viewers: number }
      viewers.value = data.viewers
    })
  }

  const disconnectViewers = () => {
    if (viewersSource) {
      viewersSource.close()
      viewersSource = null
    }
  }

  const onVisibilityChange = () => {
    if (document.visibilityState === 'hidden') {
      clearTimeout(hideTimer)
      hideTimer = setTimeout(disconnectViewers, 60_000)
    }
    else if (document.visibilityState === 'visible') {
      clearTimeout(hideTimer)
      connectViewers()
    }
  }

  onMounted(() => {
    document.addEventListener('visibilitychange', onVisibilityChange)
    if (document.visibilityState === 'visible') {
      connectViewers()
    }
  })

  onBeforeUnmount(() => {
    clearTimeout(hideTimer)
    document.removeEventListener('visibilitychange', onVisibilityChange)
    disconnectViewers()
  })
}

const STATUS: Record<string, string> = {
  pending: 'На модерации',
  rejected: 'Отклонено',
  cancelled: 'Отменено',
}

const when = computed(() =>
  event.value ? `${formatDate(event.value.starts_at)}, ${formatTimeRange(event.value.starts_at, event.value.ends_at)}` : '',
)

const description = computed(() =>
  event.value ? `${when.value}, ${event.value.room.name}. ${event.value.description}` : '',
)

useSeoMeta({
  title: () => event.value?.title,
  description,
  ogTitle: () => event.value?.title,
  ogDescription: description,
  ogImage: `${config.public.siteUrl}/og-default.png`,
  ogImageWidth: 1200,
  ogImageHeight: 630,
  ogUrl: () => `${config.public.siteUrl}/events/${route.params.id}`,
  ogType: 'website',
  ogSiteName: 'WEB-ОИС',
  ogLocale: 'ru_RU',
  twitterCard: 'summary_large_image',
})
</script>

<template>
  <article v-if="event" class="event">
    <NuxtLink to="/" class="back">← Вся афиша</NuxtLink>
    <p v-if="liveStatus !== 'published'" class="badge">{{ STATUS[liveStatus] ?? liveStatus }}</p>
    <p class="card__club">{{ event.club?.name }}</p>
    <h1>{{ event.title }}</h1>

    <dl class="facts">
      <dt>Когда</dt>
      <dd>{{ when }}</dd>
      <dt>Где</dt>
      <dd>{{ event.room?.name }}, {{ event.room?.building }}</dd>
      <dt>Места</dt>
      <dd><SeatsLabel :event="event" show-capacity /></dd>
      <template v-if="viewers !== null">
        <dt>Сейчас смотрят</dt>
        <dd>{{ viewers }}</dd>
      </template>
    </dl>

    <p class="event__description">{{ event.description }}</p>

    <RegisterButton v-if="liveStatus === 'published'" :event="event" @changed="refresh()" />
  </article>
</template>
