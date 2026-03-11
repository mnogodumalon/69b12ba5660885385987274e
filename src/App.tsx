import { HashRouter, Routes, Route } from 'react-router-dom';
import { Layout } from '@/components/Layout';
import DashboardOverview from '@/pages/DashboardOverview';
import AdminPage from '@/pages/AdminPage';
import KategorienPage from '@/pages/KategorienPage';
import AufgabenPage from '@/pages/AufgabenPage';
import SchnelleAufgabenerfassungPage from '@/pages/SchnelleAufgabenerfassungPage';

export default function App() {
  return (
    <HashRouter>
      <Routes>
        <Route element={<Layout />}>
          <Route index element={<DashboardOverview />} />
          <Route path="kategorien" element={<KategorienPage />} />
          <Route path="aufgaben" element={<AufgabenPage />} />
          <Route path="schnelle-aufgabenerfassung" element={<SchnelleAufgabenerfassungPage />} />
          <Route path="admin" element={<AdminPage />} />
        </Route>
      </Routes>
    </HashRouter>
  );
}