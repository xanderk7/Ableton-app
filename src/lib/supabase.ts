import { createClient } from '@supabase/supabase-js'

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY

if (!supabaseUrl || !supabaseAnonKey) {
  // eslint-disable-next-line no-console
  console.error(
    'Supabase env-variabelen ontbreken. Kopieer .env.example naar .env en vul VITE_SUPABASE_URL en VITE_SUPABASE_ANON_KEY in.',
  )
}

// Not using createClient<Database>() here: hand-writing a Database type that
// satisfies supabase-js's internal generic constraints (GenericSchema,
// per-function Args/Returns shapes, etc.) added a lot of fragile type
// gymnastics for little benefit in an app this size. We keep our own
// Profile/Beat types (see database.types.ts) and apply them at the call
// sites in lib/beats.ts instead.
export const supabase = createClient(supabaseUrl, supabaseAnonKey)

export const BEATS_BUCKET = 'beats'

export const MAX_AUDIO_SIZE_BYTES = 50 * 1024 * 1024 // 50 MB
export const MAX_PROJECT_SIZE_BYTES = 100 * 1024 * 1024 // 100 MB
export const USER_QUOTA_BYTES = 1 * 1024 * 1024 * 1024 // 1 GB

export const AUDIO_EXTENSIONS = ['wav', 'mp3', 'flac', 'm4a', 'aiff', 'aif'] as const
export const PROJECT_EXTENSIONS = ['als', 'flp'] as const

export function getFileExtension(filename: string): string {
  const parts = filename.toLowerCase().split('.')
  return parts.length > 1 ? parts[parts.length - 1] : ''
}

export function classifyFile(filename: string): 'audio' | 'project' | null {
  const ext = getFileExtension(filename)
  if ((AUDIO_EXTENSIONS as readonly string[]).includes(ext)) return 'audio'
  if ((PROJECT_EXTENSIONS as readonly string[]).includes(ext)) return 'project'
  return null
}
