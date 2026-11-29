import { t } from '../lib/i18n'
// Rappel affiché dans l'éditeur des notes et en haut du babillard : ces
// champs libres ne doivent pas servir à conserver des renseignements sur les clients.
export default function AvisRenseignementsClients() {
  return (
    <p className="avis-renseignements">
      <i className="ti ti-shield-lock" aria-hidden="true"></i>
      <span>{t('N\'inscris pas de données personnelles de clients. Utilise plutôt un numéro de dossier.')}</span>
    </p>
  )
}
