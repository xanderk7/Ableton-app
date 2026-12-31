import { supabase, BEATS_BUCKET, USER_QUOTA_BYTES } from './supabase'
import type { Beat } from './database.types'

export async function getStorageUsed(userId: string): Promise<number> {
  const { data, error } = await supabase.rpc('beats_storage_used', { p_user_id: userId })
  if (error) throw error
  return Number(data ?? 0)
}

export function formatBytes(bytes: number): string {
  if (bytes <= 0) return '0 MB'
  const mb = bytes / (1024 * 1024)
  if (mb < 1024) return `${mb.toFixed(mb < 10 ? 1 : 0)} MB`
  return `${(mb / 1024).toFixed(2)} GB`
}

export function quotaInfo(usedBytes: number) {
  return {
    used: usedBytes,
    total: USER_QUOTA_BYTES,
    percent: Math.min(100, (usedBytes / USER_QUOTA_BYTES) * 100),
    label: `${formatBytes(usedBytes)} / ${formatBytes(USER_QUOTA_BYTES)}`,
  }
}

export async function listUserBeats(userId: string): Promise<Beat[]> {
  const { data, error } = await supabase
    .from('beats')
    .select('*')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
  if (error) throw error
  return (data ?? []) as Beat[]
}

export async function getSignedUrl(filePath: string, expiresInSeconds = 3600): Promise<string> {
  const { data, error } = await supabase.storage
    .from(BEATS_BUCKET)
    .createSignedUrl(filePath, expiresInSeconds)
  if (error) throw error
  return data.signedUrl
}

export async function deleteBeat(beat: Beat): Promise<void> {
  const { error: storageError } = await supabase.storage.from(BEATS_BUCKET).remove([beat.file_path])
  if (storageError) throw storageError
  const { error: dbError } = await supabase.from('beats').delete().eq('id', beat.id)
  if (dbError) throw dbError
}

export async function updateBeat(beatId: string, patch: Partial<Beat>): Promise<void> {
  const { error } = await supabase.from('beats').update(patch).eq('id', beatId)
  if (error) throw error
}

export async function getPublicBeat(beatId: string): Promise<Beat | null> {
  const { data, error } = await supabase
    .from('beats')
    .select('*')
    .eq('id', beatId)
    .eq('is_public', true)
    .maybeSingle()
  if (error) throw error
  return data as Beat | null
}

export async function getProducerTag(userId: string): Promise<string | null> {
  const { data } = await supabase.from('profiles').select('producer_tag').eq('id', userId).maybeSingle()
  return (data as { producer_tag: string } | null)?.producer_tag ?? null
}
