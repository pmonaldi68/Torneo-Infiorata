import { lazy, Suspense } from 'react';
import { HashRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { TournamentDataProvider } from './context/TournamentDataContext';
import { Layout } from './components/Layout';
import { LoadingState } from './components/UI';
import { HomePage } from './pages/HomePage';
import { SchedulePage } from './pages/SchedulePage';
import { StandingsPage } from './pages/StandingsPage';
import { DisciplinePage } from './pages/DisciplinePage';
import { BulletinsPage } from './pages/BulletinsPage';
import { PitchesPage } from './pages/PitchesPage';
import { RegulationsPage } from './pages/RegulationsPage';
import { RegistrationPage } from './pages/RegistrationPage';

// The admin panel (forms, tables, generator) is only loaded when needed, keeping the public bundle small.
const AdminPage = lazy(() =>
  import('./pages/admin/AdminPage').then((module) => ({ default: module.AdminPage })),
);

export function App() {
  return (
    <HashRouter>
      <AuthProvider>
        <TournamentDataProvider>
          <Layout>
            <Routes>
              <Route path="/" element={<HomePage />} />
              <Route path="/calendario" element={<SchedulePage />} />
              <Route path="/campi" element={<PitchesPage />} />
              <Route path="/regolamenti" element={<RegulationsPage />} />
              <Route path="/classifiche" element={<StandingsPage />} />
              <Route path="/disciplina" element={<DisciplinePage />} />
              <Route path="/comunicati" element={<BulletinsPage />} />
              <Route path="/iscrizione" element={<RegistrationPage />} />
              <Route
                path="/admin"
                element={
                  <Suspense fallback={<LoadingState label="Caricamento area organizzatori..." />}>
                    <AdminPage />
                  </Suspense>
                }
              />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </Layout>
        </TournamentDataProvider>
      </AuthProvider>
    </HashRouter>
  );
}

export default App;
