// Client HTTP : cookies de session httpOnly (same-origin via le proxy Vite) + jeton CSRF en en-tête.

export class ApiError extends Error {
  /** champs : erreurs par champ du formulaire ({ email: 'message', … }), quand le serveur les détaille. */
  constructor(status, message, champs = {}) {
    super(message)
    this.status = status
    this.champs = champs
  }
}

export function csrfToken() {
  const m = document.cookie.match(/(?:^|;\s*)coria_csrf=([^;]+)/)
  return m ? decodeURIComponent(m[1]) : ''
}

const MESSAGES = {
  0: 'Connexion au serveur impossible. Vérifiez votre connexion internet puis réessayez.',
  401: 'Votre session a expiré. Reconnectez-vous.',
  413: 'Le fichier est trop volumineux.',
  429: 'Trop de tentatives. Patientez une minute puis réessayez.',
  500: 'Une erreur est survenue de notre côté. Réessayez dans un instant.',
}

function messageErreur(status, body) {
  const d = body?.detail
  if (typeof d === 'string') return d
  if (Array.isArray(d) && status === 422) return 'Certaines informations ne sont pas valides. Vérifiez les champs signalés.'
  return MESSAGES[status] ?? MESSAGES[500]
}

/** Traduit une erreur de validation du serveur (Pydantic) en message clair pour le patient. */
export function messageChamp(err) {
  const champ = err?.loc?.[err.loc.length - 1]
  const raison = String(err?.ctx?.reason ?? err?.msg ?? '')
  if (champ === 'email') {
    if (/special-use or reserved|not accept email|does not exist|DNS/i.test(raison)) return 'Ce domaine n’accepte pas d’e-mails. Utilisez votre adresse habituelle.'
    if (/@-sign/i.test(raison)) return 'Il manque le signe @ dans l’adresse e-mail.'
    return 'Cette adresse e-mail n’est pas valide. Vérifiez-la, par exemple nom@domaine.tn.'
  }
  if (err?.type === 'missing') return 'Ce champ est obligatoire.'
  if (err?.type === 'string_too_short') return champ === 'password'
    ? `Choisissez un mot de passe d’au moins ${err.ctx?.min_length ?? 8} caractères.`
    : `Ce champ doit contenir au moins ${err.ctx?.min_length} caractères.`
  if (err?.type === 'string_too_long') return `Ce champ est trop long (${err.ctx?.max_length} caractères au maximum).`
  return 'Cette valeur n’est pas valide.'
}

/** Erreurs par champ : la clé est le dernier élément de « loc » (le nom du champ envoyé). */
function champsErreur(status, body) {
  const d = body?.detail
  if (status !== 422 || !Array.isArray(d)) return {}
  const champs = {}
  for (const e of d) {
    const nom = e?.loc?.[e.loc.length - 1]
    if (typeof nom === 'string' && !champs[nom]) champs[nom] = messageChamp(e)
  }
  return champs
}

export async function api(path, { method = 'GET', json, form, raw = false, signal } = {}) {
  const headers = {}
  let body
  if (json !== undefined) {
    headers['Content-Type'] = 'application/json'
    body = JSON.stringify(json)
  } else if (form) {
    body = form
  }
  if (method !== 'GET') headers['X-CSRF-Token'] = csrfToken()
  let res
  try {
    res = await fetch(`/api${path}`, { method, headers, body, credentials: 'same-origin', signal })
  } catch (e) {
    if (e.name === 'AbortError') throw e
    throw new ApiError(0, MESSAGES[0])
  }
  if (!res.ok) {
    let data = null
    try { data = await res.json() } catch { /* corps vide */ }
    if (res.status === 401) window.dispatchEvent(new CustomEvent('coria:unauthorized'))
    throw new ApiError(res.status, messageErreur(res.status, data), champsErreur(res.status, data))
  }
  if (raw) return res
  const type = res.headers.get('content-type') ?? ''
  return type.includes('application/json') ? res.json() : res.text()
}

export async function telecharger(path, nomFichier) {
  const res = await api(path, { raw: true })
  const blob = await res.blob()
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = nomFichier
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 2000)
}

/** Le navigateur sait-il partager un fichier (menu de partage natif) ? */
export function partageFichierDisponible() {
  try {
    return typeof navigator !== 'undefined' && !!navigator.canShare
      && navigator.canShare({ files: [new File([''], 'test.pdf', { type: 'application/pdf' })] })
  } catch {
    return false
  }
}

/** Partage un PDF par le menu natif de l'appareil (messagerie, e-mail…). Annuler n'est pas une erreur. */
export async function partagerPdf(path, nomFichier, titre) {
  const res = await api(path, { raw: true })
  const fichier = new File([await res.blob()], nomFichier, { type: 'application/pdf' })
  try {
    await navigator.share({ files: [fichier], title: titre })
  } catch (e) {
    if (e?.name !== 'AbortError') throw new ApiError(0, 'Le partage n’a pas pu se faire. Téléchargez le PDF puis envoyez-le.')
  }
}

/** Envoi d'un formulaire avec la progression réelle du téléversement (0 → 1). Mêmes règles que api(). */
export function envoyerAvecProgression(path, form, onProgression) {
  return new Promise((resoudre, rejeter) => {
    const xhr = new XMLHttpRequest()
    xhr.open('POST', `/api${path}`)
    xhr.withCredentials = true
    xhr.setRequestHeader('X-CSRF-Token', csrfToken())
    xhr.upload.onprogress = (e) => { if (e.lengthComputable) onProgression?.(e.loaded / e.total) }
    xhr.upload.onload = () => onProgression?.(1)
    xhr.onerror = () => rejeter(new ApiError(0, MESSAGES[0]))
    xhr.onload = () => {
      let data = null
      try { data = JSON.parse(xhr.responseText) } catch { /* corps vide */ }
      if (xhr.status >= 200 && xhr.status < 300) return resoudre(data)
      if (xhr.status === 401) window.dispatchEvent(new CustomEvent('coria:unauthorized'))
      rejeter(new ApiError(xhr.status, messageErreur(xhr.status, data), champsErreur(xhr.status, data)))
    }
    xhr.send(form)
  })
}
