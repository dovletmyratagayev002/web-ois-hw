<script setup lang="ts">
import type { Club, EventItem, Room } from '~/types/api'

const props = defineProps<{
  mode: 'create' | 'edit'
  initial?: EventItem
}>()

const { data: options } = await useFetch<{ clubs: Club[], rooms: Room[] }>('/bff/event-form')

const startParts = props.initial ? splitTomskIso(props.initial.starts_at) : null
const endParts = props.initial ? splitTomskIso(props.initial.ends_at) : null

const onlyClub = !props.initial && options.value?.clubs.length === 1 ? options.value.clubs[0]!.id : null

const form = reactive({
  title: props.initial?.title ?? '',
  description: props.initial?.description ?? '',
  club_id: (props.initial?.club_id ?? onlyClub) as number | null,
  room_id: (props.initial?.room_id ?? null) as number | null,
  date: startParts?.date ?? '',
  start: startParts?.time ?? '18:00',
  end: endParts?.time ?? '20:00',
  capacity: props.initial?.capacity ?? 30,
})

const room = computed(() => options.value?.rooms.find(r => r.id === form.room_id))

const error = ref('')
const pending = ref(false)

const tomsk = (date: string, time: string) => `${date}T${time}:00+07:00`

async function submit() {
  error.value = ''
  pending.value = true
  try {
    const payload = {
      title: form.title,
      description: form.description,
      club_id: form.club_id,
      room_id: form.room_id,
      starts_at: tomsk(form.date, form.start),
      ends_at: tomsk(form.date, form.end),
      capacity: form.capacity,
    }

    const saved = props.mode === 'create'
      ? await $fetch<EventItem>('/bff/events', { method: 'POST', body: payload })
      : await $fetch<EventItem>(`/bff/events/${props.initial!.id}`, {
          method: 'PATCH',
          body: {
            title: payload.title,
            description: payload.description,
            room_id: payload.room_id,
            starts_at: payload.starts_at,
            ends_at: payload.ends_at,
            capacity: payload.capacity,
          },
        })

    await navigateTo(`/events/${saved.id}`)
  }
  catch (e) {
    error.value = apiErrorMessage(e)
  }
  finally {
    pending.value = false
  }
}
</script>

<template>
  <form class="form form--wide" @submit.prevent="submit">
    <h1>{{ mode === 'create' ? 'Новое мероприятие' : 'Изменить мероприятие' }}</h1>

    <label class="field">
      <span>Название</span>
      <input v-model.trim="form.title" required minlength="3" maxlength="200">
    </label>

    <label class="field">
      <span>Описание</span>
      <textarea v-model.trim="form.description" rows="4" maxlength="5000" />
    </label>

    <div class="form__row">
      <label class="field">
        <span>Клуб</span>
        <select v-model.number="form.club_id" required :disabled="mode === 'edit'">
          <option :value="null" disabled>Выберите клуб</option>
          <option v-if="mode === 'edit' && initial?.club && !options?.clubs.some(c => c.id === initial?.club_id)" :value="initial.club_id">
            {{ initial.club.name }}
          </option>
          <option v-for="club in options?.clubs" :key="club.id" :value="club.id">{{ club.name }}</option>
        </select>
      </label>
      <label class="field">
        <span>Аудитория</span>
        <select v-model.number="form.room_id" required>
          <option :value="null" disabled>Выберите аудиторию</option>
          <option v-for="r in options?.rooms" :key="r.id" :value="r.id">{{ r.name }} — до {{ r.capacity }} мест</option>
        </select>
      </label>
    </div>

    <div class="form__row">
      <label class="field">
        <span>Дата</span>
        <input v-model="form.date" type="date" required>
      </label>
      <label class="field">
        <span>Начало</span>
        <input v-model="form.start" type="time" required>
      </label>
      <label class="field">
        <span>Конец</span>
        <input v-model="form.end" type="time" required>
      </label>
      <label class="field">
        <span>Мест</span>
        <input v-model.number="form.capacity" type="number" required min="1" :max="room?.capacity ?? 1000">
      </label>
    </div>

    <p class="form__hint">
      {{ mode === 'create'
        ? 'Время — по Томску. После создания мероприятие уходит на модерацию.'
        : 'Время — по Томску.' }}
    </p>
    <p v-if="error" class="form__error" role="alert">{{ error }}</p>
    <div class="form__row">
      <button class="button" :disabled="pending">
        {{ pending ? 'Сохраняем…' : (mode === 'create' ? 'Создать' : 'Сохранить') }}
      </button>
      <NuxtLink v-if="mode === 'edit' && initial" class="button button--ghost" :to="`/events/${initial.id}`">
        Отмена
      </NuxtLink>
    </div>
  </form>
</template>
