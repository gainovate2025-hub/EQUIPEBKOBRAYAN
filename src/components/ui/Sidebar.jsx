import { Fragment } from 'react'
import { NavLink } from 'react-router-dom'
import { LogOut } from 'lucide-react'
import { useAuth } from '../../lib/AuthContext'
import Logo from './Logo'
import { menuDaEquipe } from '../../lib/equipe'

// className: o AppShell esconde a sidebar no celular e reaproveita ela
// como gaveta (10/11/2026).
export default function Sidebar({ title, items, className = '' }) {
  const { signOut, portabilidade } = useAuth()
  const itens = menuDaEquipe(items, portabilidade)

  return (
    <aside className={`sidebar ${className}`}>
      <div className="flex h-14 items-center gap-3 border-b border-sidebar-border px-4">
        <Logo />
        <span className="h-6 w-px bg-sidebar-border" />
        <span className="truncate text-sm font-medium text-sidebar-text">{title}</span>
      </div>

      <nav className="flex min-h-0 flex-1 flex-col gap-0.5 overflow-y-auto px-2 py-3 [color-scheme:dark] [scrollbar-width:thin]">
        {itens.map((item, i) => (
          <Fragment key={item.to}>
          {/* Menu separado por grupo (03/12/2026). */}
          {item.grupo && item.grupo !== itens[i - 1]?.grupo && (
            <span className="px-3 pb-1 pt-2.5 text-xs font-semibold text-sidebar-textMuted">{item.grupo}</span>
          )}
          {item.externo ? (
            <a href={item.to} target="_blank" rel="noreferrer" className="sidebar-link">
              {item.icon && <item.icon size={16} strokeWidth={2} />}
              {item.label}
            </a>
          ) : (
          <NavLink
            to={item.to}
            end={item.end}
            className={({ isActive }) => `sidebar-link${isActive ? ' active' : ''}`}
          >
            {item.icon && <item.icon size={16} strokeWidth={2} />}
            {item.label}
          </NavLink>
          )}
          </Fragment>
        ))}
      </nav>

      <div className="border-t border-sidebar-border px-2 py-3">
        <button type="button" onClick={signOut} className="sidebar-link w-full justify-start">
          <LogOut size={16} strokeWidth={2} />
          Sair
        </button>
      </div>
    </aside>
  )
}
