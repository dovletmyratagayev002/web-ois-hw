<script setup lang="ts">
import type { User } from '~/types/api'

const route = useRoute()
const user = useUser()

const fullName = ref('')
const email = ref('')
const password = ref('')
const fieldErrors = reactive<{ full_name?: string, email?: string, password?: string }>({})
const generalError = ref('')
const pending = ref(false)

const next = computed(() => {
  const value = String(route.query.next ?? '/')
  return value.startsWith('/') && !value.startsWith('//') && !value.startsWith('/\\') ? value : '/'
})

function clearErrors() {
  fieldErrors.full_name = ''
  fieldErrors.email = ''
  fieldErrors.password = ''
  generalError.value = ''
}

function handleApiError(e: unknown) {
  const status = (e as { status?: number, statusCode?: number, data?: { detail?: unknown } } | null)?.status
    ?? (e as { statusCode?: number } | null)?.statusCode
  const detail = (e as { data?: { detail?: unknown } } | null)?.data?.detail

  if (status === 409) {
    fieldErrors.email = typeof detail === 'string' ? detail : 'Этот email уже зарегистрирован'
    return
  }

  if (status === 422 && Array.isArray(detail)) {
    let matched = false
    for (const item of detail) {
      const loc = Array.isArray((item as { loc?: unknown }).loc) ? (item as { loc: unknown[] }).loc : []
      const last = String(loc[loc.length - 1] ?? '')
      if (last === 'password') {
        fieldErrors.password = 'Пароль — не короче 15 символов'
        matched = true
      }
      else if (last === 'email') {
        fieldErrors.email = 'Проверьте адрес почты'
        matched = true
      }
      else if (last === 'full_name') {
        fieldErrors.full_name = 'Укажите имя (не короче 2 символов)'
        matched = true
      }
    }
    if (matched) return
  }

  generalError.value = apiErrorMessage(e)
}

async function submit() {
  clearErrors()
  pending.value = true
  try {
    user.value = await $fetch<User>('/bff/register', {
      method: 'POST',
      body: {
        full_name: fullName.value,
        email: email.value,
        password: password.value,
      },
    })
    await navigateTo(next.value)
  }
  catch (e) {
    handleApiError(e)
  }
  finally {
    pending.value = false
  }
}

useSeoMeta({ title: 'Регистрация', robots: 'noindex' })
</script>

<template>
  <form class="form" @submit.prevent="submit">
    <h1>Регистрация</h1>

    <label class="field">
      <span>Имя и фамилия</span>
      <input v-model.trim="fullName" type="text" autocomplete="name" required minlength="2" maxlength="200">
      <span v-if="fieldErrors.full_name" class="form__error" role="alert">{{ fieldErrors.full_name }}</span>
    </label>

    <label class="field">
      <span>Email</span>
      <input v-model.trim="email" type="email" autocomplete="email" required>
      <span v-if="fieldErrors.email" class="form__error" role="alert">{{ fieldErrors.email }}</span>
    </label>

    <label class="field">
      <span>Пароль</span>
      <input v-model="password" type="password" autocomplete="new-password" required minlength="15" maxlength="128">
      <span v-if="fieldErrors.password" class="form__error" role="alert">{{ fieldErrors.password }}</span>
    </label>

    <p v-if="generalError" class="form__error" role="alert">{{ generalError }}</p>
    <button class="button" :disabled="pending">{{ pending ? 'Регистрируем…' : 'Зарегистрироваться' }}</button>

    <p class="form__hint">
      Уже есть аккаунт?
      <NuxtLink :to="{ path: '/login', query: route.query.next ? { next: route.query.next } : {} }">Войти</NuxtLink>
    </p>
  </form>
</template>
