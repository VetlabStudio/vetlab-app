import { t } from '../lib/i18n'

/* Champs d'une étape de protocole en modification : encadré attention
   et minuteur (personnalisation, nouveau protocole, admin). */

export function ChampAttention({ valeur, onChange, etiquette, placeholder }) {
  return (
    <div className="champ champ-attention">
      <label>
        <i className="ti ti-alert-triangle" aria-hidden="true"></i>
        {etiquette || t('Encadré attention')}
      </label>
      <textarea
        className="labo-etape-desc-input"
        value={valeur || ''}
        onChange={e => onChange(e.target.value)}
        placeholder={placeholder || t('Facultatif. Ex. : Le ménisque doit bomber, sans bulles d\'air.')}
        rows={2}
      />
    </div>
  )
}

// valeur : minutes ; 0 ou vide = aucun minuteur.
export function ChampMinuteur({ valeur, onChange, autoFocus = false }) {
  return (
    <label className="champ-minuteur">
      <i className="ti ti-clock" aria-hidden="true"></i>
      <span>{t('Minuteur')}</span>
      <input
        type="number"
        inputMode="numeric"
        min="0"
        max="600"
        step="1"
        autoFocus={autoFocus}
        value={valeur || ''}
        placeholder={t('Aucun')}
        onChange={e => {
          const n = parseInt(e.target.value, 10)
          onChange(Number.isFinite(n) && n > 0 ? Math.min(n, 600) : 0)
        }}
      />
      <span>min</span>
    </label>
  )
}
