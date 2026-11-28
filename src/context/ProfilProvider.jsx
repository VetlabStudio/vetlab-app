import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { ProfilContext } from './ProfilContext'
import { langue } from '../lib/i18n'

const TIMEOUT_MS = 8000

/* La langue de l'app sert aussi au serveur : courriels, notifications
   et pages Stripe (profiles.langue), courriels de connexion
   (user_metadata.langue). On ne l'écrit que si elle a changé, et une
   seule fois par ouverture de l'app (le profil peut se charger deux
   fois de suite au démarrage). */
let majLangueCompte = false
const languesEnvoyees = new Set()
function synchroniserLangue(user, profil) {
  const cle = `${user.id}:${langue}`
  if (languesEnvoyees.has(cle)) return
  languesEnvoyees.add(cle)
  // Colonne absente (script SQL pas encore lancé) : rien à faire.
  if (profil && 'langue' in profil && profil.langue !== langue) {
    supabase.from('profiles').update({ langue }).eq('id', user.id)
      .then(({ error }) => { if (error) console.warn('Langue du profil non enregistrée :', error.message) })
  }
  if (user.user_metadata?.langue !== langue) {
    majLangueCompte = true
    supabase.auth.updateUser({ data: { langue } })
      .then(({ error }) => {
        if (error) { majLangueCompte = false; console.warn('Langue du compte non enregistrée :', error.message) }
      })
  }
}

function avecTimeout(promise, ms) {
  return Promise.race([
    promise,
    new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), ms)),
  ])
}

export function ProfilProvider({ children }) {
  const [profil, setProfil] = useState(null)
  const [chargement, setChargement] = useState(true)
  const [erreurReseau, setErreurReseau] = useState(false)

  useEffect(() => {
    let initialLoad = true
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      if (initialLoad) { initialLoad = false; return }
      // Notre propre mise à jour de la langue : le profil n'a pas changé.
      if (_event === 'USER_UPDATED' && majLangueCompte) { majLangueCompte = false; return }
      if (session) chargerProfil()
      else {
        setProfil(null)
        setChargement(false)
      }
    })
    chargerProfil()

    return () => subscription.unsubscribe()
  }, [])

  async function chargerProfil() {
    setChargement(true)
    setErreurReseau(false)

    let authResult
    try {
      authResult = await avecTimeout(supabase.auth.getUser(), TIMEOUT_MS)
    } catch {
      setErreurReseau(true)
      setChargement(false)
      return
    }

    const { data: { user } } = authResult

    if (!user) {
      setProfil(null)
      setChargement(false)
      return
    }

    let { data: profilData, error: profilError } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', user.id)
      .single()

    if (profilError && profilError.code !== 'PGRST116') {
      // Erreur réseau ou RLS - ne pas toucher au profil existant
      setErreurReseau(true)
      setChargement(false)
      return
    }

    if (!profilData) {
      // Profil vraiment absent - création initiale seulement
      const { data: nouveauProfil } = await supabase
        .from('profiles')
        .insert({ id: user.id, email: user.email })
        .select('*')
        .single()
      profilData = nouveauProfil
    } else if (!profilData.email && user.email) {
      // Le serveur synchronise profiles.email avec le compte : on complète seulement l'affichage.
      profilData = { ...profilData, email: user.email }
    }

    setProfil(profilData)
    setChargement(false)
    synchroniserLangue(user, profilData)
  }

  const estPro = profil?.plan === 'pro' || profil?.plan === 'equipe'
  const estEquipe = profil?.plan === 'equipe'
  const roleEquipe = profil?.role || null
  const teamId = profil?.equipe_id || null
  /* Membre simple d'une clinique : il consulte les médicaments et les
     protocoles de la clinique sans pouvoir en ajouter ni en modifier. */
  const lectureSeule = estEquipe && roleEquipe !== 'admin' && roleEquipe !== 'proprietaire'

  return (
    <ProfilContext.Provider value={{ profil, estPro, estEquipe, roleEquipe, teamId, lectureSeule, chargement, erreurReseau, chargerProfil }}>
      {children}
    </ProfilContext.Provider>
  )
}
