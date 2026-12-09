import { BrowserRouter, Route, Routes } from 'react-router-dom';
import Header from './components/Header.jsx';
import { AuthProvider, useAuth } from './hooks/useAuth.jsx';
import Menu from './pages/Menu.jsx';
import Mapa from './pages/Mapa.jsx';
import Informacoes from './pages/Informacoes.jsx';
import Configuracoes from './pages/Configuracoes.jsx';
import Login from './pages/Login.jsx';

// Só entra no app quem está autenticado: sem conta carregada, aparece apenas o login.
function Protegido() {
  const { conta, carregando } = useAuth();
  if (carregando) return <div className="login"><p className="sub" role="status">Carregando...</p></div>;
  if (!conta) return <Login />;
  return (
    <BrowserRouter>
      <Header />
      <main className="conteudo">
        <Routes>
          <Route path="/" element={<Menu />} />
          <Route path="/mapa" element={<Mapa />} />
          <Route path="/informacoes" element={<Informacoes />} />
          <Route path="/configuracoes" element={<Configuracoes />} />
          <Route path="*" element={<Menu />} />
        </Routes>
      </main>
    </BrowserRouter>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <Protegido />
    </AuthProvider>
  );
}
