import BadgePro from './BadgePro'
import { t } from '../lib/i18n'

/* ════════════════════════════════════════════════════════════
   GABARIT DES PAGES DE SECTION
   (sections du Labo, Dentisterie, ECG...)

   PageGabarit     conteneur de la page
   GroupeGabarit   titre de groupe, action facultative à droite
   LigneProcedure  carte blanche ; icône carrée à la couleur du
                   domaine (bleu, vert, jaune, lavande, rose, gris)
   LigneReference  carte mauve ; icône ronde propre à la référence
   Le lien « Signaler une erreur » est ajouté par la mise en page.
   ════════════════════════════════════════════════════════════ */

export function PageGabarit({ children }) {
  return <div className="drogues-page gabarit-page">{children}</div>
}

export function GroupeGabarit({ titre, action, children }) {
  return (
    <section className="gabarit-groupe">
      <div className="gabarit-groupe-entete">
        <h2 className="gabarit-groupe-titre">{titre}</h2>
        {action}
      </div>
      <div className="gabarit-liste">{children}</div>
    </section>
  )
}

// « + Ajouter un protocole » en tête de groupe ; pro : pastille Pro pour un compte gratuit.
export function ActionGabarit({ texte, onClick, pro = false, proToujours = false }) {
  return (
    <button type="button" className="gabarit-action" onClick={onClick}>
      <i className="ti ti-plus" aria-hidden="true"></i>
      {texte}
      {pro && <BadgePro enLigne toujours={proToujours} />}
    </button>
  )
}

export function LigneProcedure({ titre, detail, domaine = 'bleu', icone = 'ti-file-text', badge, onClick }) {
  return (
    <button type="button" className="gabarit-ligne gabarit-ligne--procedure" onClick={onClick}>
      <span className={`gabarit-icone gabarit-icone--${domaine}`} aria-hidden="true">
        <i className={`ti ${icone}`}></i>
      </span>
      <span className="gabarit-texte">
        <span className="gabarit-titre">{titre}</span>
        {detail && <span className="gabarit-detail">{detail}</span>}
      </span>
      {badge}
      <i className="ti ti-chevron-right gabarit-chevron" aria-hidden="true"></i>
    </button>
  )
}

// Pastille d'un protocole en mode équipe : celui de la clinique ou le sien.
export function PastilleProtocole({ badge }) {
  if (badge === 'equipe') return <span className="gabarit-pastille">{t('Équipe')}</span>
  if (badge === 'personnel') return <span className="gabarit-pastille gabarit-pastille--perso">{t('Personnel')}</span>
  return null
}

// icone : une icône Tabler ; svg : une image en masque (même couleur que les icônes).
export function LigneReference({ titre, detail, icone, svg, pro = false, onClick }) {
  return (
    <button type="button" className="gabarit-ligne gabarit-ligne--reference" onClick={onClick}>
      <span className="gabarit-icone-rond" aria-hidden="true">
        {svg
          ? <span className="gabarit-svg" style={{ WebkitMaskImage: `url('${svg}')`, maskImage: `url('${svg}')` }}></span>
          : <i className={`ti ${icone}`}></i>}
      </span>
      <span className="gabarit-texte">
        <span className="gabarit-titre">{titre}</span>
        {detail && <span className="gabarit-detail">{detail}</span>}
      </span>
      {pro && <BadgePro enLigne />}
      <i className="ti ti-chevron-right gabarit-chevron" aria-hidden="true"></i>
    </button>
  )
}
