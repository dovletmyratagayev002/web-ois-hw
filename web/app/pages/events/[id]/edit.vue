<script setup lang="ts">
import type { EventItem } from '~/types/api'

definePageMeta({ middleware: 'auth' })

const route = useRoute()
const user = useUser()
const headers = useRequestHeaders(['cookie'])

const { data: event, error } = await useFetch<EventItem>(() => `/api/events/${route.params.id}`, {
  headers,
})

if (error.value || !event.value) {
  const notFound = !error.value || error.value.status === 404 || error.value.status === 422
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

if (!canManageEvent.value) {
  throw createError({
    status: 403,
    statusText: 'Forbidden',
    message: 'Редактировать мероприятие могут только организаторы его клуба и администратор',
    fatal: true,
  })
}

useSeoMeta({ title: () => `Изменить: ${event.value?.title}`, robots: 'noindex' })
</script>

<template>
  <EventForm v-if="event" mode="edit" :initial="event" />
</template>
