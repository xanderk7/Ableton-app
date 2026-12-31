export type MusicalKey =
  | '1A' | '2A' | '3A' | '4A' | '5A' | '6A' | '7A' | '8A' | '9A' | '10A' | '11A' | '12A'
  | '1B' | '2B' | '3B' | '4B' | '5B' | '6B' | '7B' | '8B' | '9B' | '10B' | '11B' | '12B'

export interface Profile {
  id: string
  producer_tag: string
  avatar_url: string | null
  created_at: string
}

export interface Beat {
  id: string
  user_id: string
  title: string
  bpm: number | null
  key: string | null
  genre: string | null
  file_path: string
  file_type: 'audio' | 'project'
  duration: number | null
  file_size: number
  is_public: boolean
  created_at: string
}
