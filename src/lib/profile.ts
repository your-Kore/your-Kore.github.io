import { supabase } from './supabase'
import type { ProfileRow } from '@/types/database'

export async function fetchProfile(userId: string): Promise<ProfileRow> {
  if (!supabase) throw new Error('Supabase не настроен')
  const { data, error } = await (supabase as any).from('profiles').select('*').eq('id', userId).single()
  if (error) throw error
  return data
}

export async function saveProfile(
  userId: string,
  values: Pick<ProfileRow, 'username' | 'display_name' | 'bio' | 'visibility'>,
): Promise<ProfileRow> {
  if (!supabase) throw new Error('Supabase не настроен')
  const username = values.username.trim().toLowerCase()
  if (!/^[a-z0-9_]{3,24}$/.test(username)) {
    throw new Error('Username должен содержать 3–24 символа: латинские буквы, цифры и _')
  }
  if (values.display_name.trim().length < 2 || values.display_name.trim().length > 40) {
    throw new Error('Имя должно содержать от 2 до 40 символов')
  }
  if (values.bio.length > 160) throw new Error('Описание не должно превышать 160 символов')
  const { data, error } = await (supabase as any)
    .from('profiles')
    .update({ ...values, username, display_name: values.display_name.trim(), bio: values.bio.trim() })
    .eq('id', userId)
    .select('*')
    .single()
  if (error) {
    if (error.code === '23505') throw new Error('Это имя пользователя уже занято')
    throw error
  }
  return data
}

export async function uploadAvatar(userId: string, file: File): Promise<string> {
  if (!supabase) throw new Error('Supabase не настроен')
  const allowed = ['image/jpeg', 'image/png', 'image/webp']
  if (!allowed.includes(file.type)) throw new Error('Выбери JPG, PNG или WebP')
  if (file.size > 3 * 1024 * 1024) throw new Error('Максимальный размер аватара — 3 МБ')
  const extension = file.type === 'image/jpeg' ? 'jpg' : file.type.split('/')[1]
  const path = `${userId}/${crypto.randomUUID()}.${extension}`
  const { error: uploadError } = await supabase.storage.from('avatars').upload(path, file, {
    cacheControl: '3600',
    upsert: false,
    contentType: file.type,
  })
  if (uploadError) throw uploadError
  const { data, error } = await (supabase as any).from('profiles').update({ avatar_path: path }).eq('id', userId).select('*').single()
  if (error) throw error
  return data.avatar_path ?? path
}

export function initials(displayName: string): string {
  return displayName.trim().split(/\s+/).slice(0, 2).map((part) => part[0]?.toUpperCase() ?? '').join('') || 'K'
}
