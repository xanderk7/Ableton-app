import { NavLink } from 'react-router-dom'
import { useAuth } from '../contexts/AuthContext'
import './NavBar.css'

export function NavBar() {
  const { session } = useAuth()

  if (!session) return null

  return (
    <nav className="navbar">
      <NavLink to="/library" className={({ isActive }) => (isActive ? 'nav-item active' : 'nav-item')}>
        <span>Library</span>
      </NavLink>
      <NavLink to="/upload" className={({ isActive }) => (isActive ? 'nav-item active' : 'nav-item')}>
        <span>Upload</span>
      </NavLink>
      <NavLink to="/video" className={({ isActive }) => (isActive ? 'nav-item active' : 'nav-item')}>
        <span>Video</span>
      </NavLink>
      <NavLink to="/profile" className={({ isActive }) => (isActive ? 'nav-item active' : 'nav-item')}>
        <span>Profiel</span>
      </NavLink>
    </nav>
  )
}
