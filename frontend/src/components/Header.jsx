import { NavLink } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth.jsx';
import { IconDrop, IconHome, IconInfo, IconMap, IconSettings } from './Icons.jsx';

const LINKS = [
  { to: '/', label: 'Menu', Icon: IconHome, end: true },
  { to: '/mapa', label: 'Mapa', Icon: IconMap },
  { to: '/informacoes', label: 'Informações', Icon: IconInfo },
  { to: '/configuracoes', label: 'Configurações', Icon: IconSettings },
];

export default function Header() {
  const { conta } = useAuth();
  return (
    <header className="header">
      <span className="brand">
        <IconDrop /> <span className="brand-txt">BeAgua</span>
      </span>
      <nav className="nav">
        {LINKS.map(({ to, label, Icon, end }) => (
          <NavLink key={to} to={to} end={end} className="nav-btn">
            <Icon />
            <span className="nav-label">{label}</span>
          </NavLink>
        ))}
      </nav>
      {conta && (
        <NavLink to="/configuracoes" className="header-avatar" title={conta.usuario} aria-label={`Conta de ${conta.usuario}`}>
          {conta.avatarUrl ? <img src={conta.avatarUrl} alt="" /> : <span>{conta.usuario[0].toUpperCase()}</span>}
        </NavLink>
      )}
    </header>
  );
}
