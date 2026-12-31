import { supabase, BEATS_BUCKET } from './supabase'

// supabase-js's storage.upload() doesn't expose upload progress, so for the
// progress bar we talk to the Storage REST endpoint directly with an
// XMLHttpRequest, using the same auth the supabase client already holds.
export async function uploadFileWithProgress(
  path: string,
  file: File,
  onProgress: (fraction: number) => void,
): Promise<void> {
  const { data: sessionData } = await supabase.auth.getSession()
  const accessToken = sessionData.session?.access_token
  if (!accessToken) throw new Error('Niet ingelogd.')

  const supabaseUrl = import.meta.env.VITE_SUPABASE_URL
  const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY
  const url = `${supabaseUrl}/storage/v1/object/${BEATS_BUCKET}/${path}`

  await new Promise<void>((resolve, reject) => {
    const xhr = new XMLHttpRequest()
    xhr.open('POST', url, true)
    xhr.setRequestHeader('Authorization', `Bearer ${accessToken}`)
    xhr.setRequestHeader('apikey', supabaseAnonKey)
    xhr.setRequestHeader('Content-Type', file.type || 'application/octet-stream')
    xhr.setRequestHeader('x-upsert', 'false')

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable) onProgress(event.loaded / event.total)
    }

    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        onProgress(1)
        resolve()
      } else {
        let message = `Upload mislukt (status ${xhr.status}).`
        try {
          const parsed = JSON.parse(xhr.responseText)
          if (parsed?.message) message = parsed.message
        } catch {
          // ignore parse failure, use default message
        }
        reject(new Error(message))
      }
    }
    xhr.onerror = () => reject(new Error('Upload mislukt door een netwerkfout.'))
    xhr.send(file)
  })
}
