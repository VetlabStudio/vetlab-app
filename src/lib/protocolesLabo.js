import { supabase } from './supabase'
import { enLangue } from './i18n'

/* Protocoles d'une section du Labo pour la personne connectée :
   - ceux d'Adjuvet ;
   - ses protocoles personnels (sans équipe) ;
   - en mode équipe, ceux de la clinique, visibles par tous les membres.
   Une version personnalisée (de la clinique ou personnelle) prend la
   place du protocole Adjuvet dont elle vient.
   badge : 'equipe' ou 'personnel', seulement en mode équipe, où il
   faut distinguer les deux. */
export async function chargerProtocolesLabo(categorieId, { estEquipe, teamId }) {
  const { data: { user } } = await supabase.auth.getUser()
  const clinique = !!(estEquipe && teamId)
  const [{ data: base }, { data: perso }, { data: equipe }] = await Promise.all([
    supabase.from('labo_protocoles').select('*').eq('categorie_id', categorieId).order('ordre'),
    user
      ? supabase.from('labo_protocoles_user').select('*').eq('user_id', user.id).is('equipe_id', null).eq('categorie_id', categorieId).order('ordre')
      : Promise.resolve({ data: [] }),
    clinique
      ? supabase.from('labo_protocoles_user').select('*').eq('equipe_id', teamId).eq('categorie_id', categorieId).order('ordre')
      : Promise.resolve({ data: [] }),
  ])

  const versions = [
    ...(equipe || []).map(p => ({ ...p, type: 'user', badge: clinique ? 'equipe' : null })),
    ...(perso || []).map(p => ({ ...p, type: 'user', badge: clinique ? 'personnel' : null })),
  ]
  const idsBase = new Set((base || []).map(p => p.id))
  const liste = []
  for (const p of base || []) {
    const remplacantes = versions.filter(v => v.protocole_base_id === p.id)
    liste.push(...(remplacantes.length ? remplacantes : [{ ...enLangue(p, ['titre']), type: 'base' }]))
  }
  liste.push(...versions.filter(v => !idsBase.has(v.protocole_base_id)))
  return liste
}
