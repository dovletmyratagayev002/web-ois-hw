<script setup lang="ts">
import type { EventItem, ParticipantItem } from '~/types/api'

const route = useRoute()
const config = useRuntimeConfig()
const user = useUser()
const headers = useRequestHeaders(['cookie'])

const { data: event, error, refresh } = await useFetch<EventItem>(() => `/api/events/${route.params.id}`, {
  headers,
})

if (error.value) {
  const notFound = error.value.status === 404 || error.value.status === 422
  throw createError({
    status: notFound ? 404 : 502,
    statusText: notFound ? 'Not Found' : 'Bad Gateway',
    message: notFound ? 'Такого мероприятия нет' : 'Не удалось загрузить мероприятие',
    fatal: true,
  })
}

const canManageEvent = computed(() => {
  if (!user.value || !event.value) return false
  if (user.value.role === 'admin') return true
  return user.value.role === 'organizer' && user.value.clubs.some(c => c.id === event.value!.club_id)
})

const { data: participants, refresh: refreshParticipants } = await useFetch<ParticipantItem[]>(
  () => `/bff/events/${route.params.id}/participants`,
  {
    server: false,
    immediate: canManageEvent.value,
  },
)

async function onRegistrationChanged() {
  await refresh()
  if (canManageEvent.value) {
    await refreshParticipants()
  }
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
    <p v-if="event.status !== 'published'" class="badge">{{ STATUS[event.status] ?? event.status }}</p>
    <p class="card__club">{{ event.club?.name }}</p>
    <h1>{{ event.title }}</h1>

    <dl class="facts">
      <dt>Когда</dt>
      <dd>{{ when }}</dd>
      <dt>Где</dt>
      <dd>{{ event.room?.name }}, {{ event.room?.building }}</dd>
      <dt>Места</dt>
      <dd class="seats" :class="{ 'seats--none': event.free_seats <= 0 }">
        {{ seatsLabel(event.free_seats) }} из {{ event.capacity }}
      </dd>
    </dl>

    <p class="event__description">{{ event.description }}</p>

    <div class="register">
      <RegisterButton v-if="event.status === 'published'" :event="event" @changed="onRegistrationChanged()" />
      <NuxtLink v-if="canManageEvent" class="button button--ghost" :to="`/events/${event.id}/edit`">
        Изменить
      </NuxtLink>
    </div>

    <section v-if="canManageEvent && participants" class="participants">
      <h2>Участники ({{ participants.length }})</h2>
      <p v-if="!participants.length" class="empty">Пока никто не записался.</p>
      <ul v-else class="my-list">
        <li v-for="p in participants" :key="p.user_id" class="my-item">
          <span class="my-item__title">{{ p.full_name }}</span>
          <span>{{ formatDateTime(p.created_at) }}</span>
        </li>
      </ul>
    </section>
  </article>
</template>
