/* Langue des courriels, des notifications et de Stripe : celle que la
   personne a choisie dans l'app (profiles.langue, gardée à jour par
   l'app). Sans réponse (profil introuvable, colonne absente), le
   français, comme avant. */
import { echapper } from './courriel.ts'

export type Langue = 'fr' | 'en'

// deno-lint-ignore no-explicit-any
export async function langueDe(supabase: any, userId: string | null | undefined): Promise<Langue> {
  if (!userId) return 'fr'
  const { data, error } = await supabase.from('profiles').select('langue').eq('id', userId).maybeSingle()
  if (error) return 'fr'
  return data?.langue === 'en' ? 'en' : 'fr'
}

// « Bonjour Julie, » ou « Hi Julie, » ; le prénom est échappé pour le HTML.
export function salutationDe(nom: string | null | undefined, langue: Langue): string {
  const prenom = nom ? echapper(nom.split(' ')[0]) : ''
  if (langue === 'en') return prenom ? `Hi ${prenom},` : 'Hello,'
  return prenom ? `Bonjour ${prenom},` : 'Bonjour,'
}

// « 5 janvier 2027 » ou « January 5, 2027 », à l'heure du Québec.
export function formaterDateLangue(date: Date, langue: Langue): string {
  return date.toLocaleDateString(langue === 'en' ? 'en-CA' : 'fr-CA', {
    day: 'numeric', month: 'long', year: 'numeric', timeZone: 'America/Toronto',
  })
}

// Page de paiement et portail de facturation Stripe.
export const localeStripe = (langue: Langue) => (langue === 'en' ? 'en' : 'fr')
// Langue des reçus et factures que Stripe envoie lui-même au client.
export const localesClientStripe = (langue: Langue) => [langue === 'en' ? 'en' : 'fr-CA']
