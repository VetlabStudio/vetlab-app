import { useParams } from 'react-router-dom'
import Notes from './Notes'

// Adresse directe d'une note (/notes/:id) : la liste, avec la note ouverte dans l'éditeur.
export default function NoteDetail() {
  const { id } = useParams()
  return <Notes noteInitiale={id} />
}
