import { HashRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { TournamentDataProvider } from './context/TournamentDataContext';
import { Layout } from './components/Layout';
import { HomePage } from './pages/HomePage';
import { SchedulePage } from './pages/SchedulePage';
import { StandingsPage } from './pages/StandingsPage';
import { DisciplinePage } from './pages/DisciplinePage';
import { BulletinsPage } from './pages/BulletinsPage';
import { RegistrationPage } from './pages/RegistrationPage';
import { AdminPage } from './pages/admin/AdminPage';

export function App() {
  return (
    <HashRouter>
      <AuthProvider>
        <TournamentDataProvider>
          <Layout>
            <Routes>
              <Route path="/" element={<HomePage />} />
              <Route path="/calendario" element={<SchedulePage />} />
              <Route path="/classifiche" element={<StandingsPage />} />
              <Route path="/disciplina" element={<DisciplinePage />} />
              <Route path="/comunicati" element={<BulletinsPage />} />
              <Route path="/iscrizione" element={<RegistrationPage />} />
              <Route path="/admin" element={<AdminPage />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </Layout>
        </TournamentDataProvider>
      </AuthProvider>
    </HashRouter>
  );
}

export default App;
