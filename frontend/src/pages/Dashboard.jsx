import { Link } from 'react-router-dom'
import Icon from '../components/Icon.jsx'
import PendingEcgCard from '../components/PendingEcgCard.jsx'
import { useAuth } from '../context/AuthContext.jsx'

export default function Dashboard() {
  const { user } = useAuth()
  return (
    <div className="container page stack">
      <PendingEcgCard />
      <h1>Bonjour{user?.display_name ? ` ${user.display_name}` : ''}</h1>
      <div className="easy-actions">
        <Link className="btn" to="/espace/assistant"><Icon name="chat" size={28} /> Parler à CorIA</Link>
        <Link className="btn btn-secondary" to="/espace/ecg/import"><Icon name="upload" size={28} /> Importer un ECG</Link>
      </div>
    </div>
  )
}
