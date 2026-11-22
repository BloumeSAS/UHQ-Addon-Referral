import { Route, Routes } from 'react-router-dom';
import { AddonProvider } from './context';
import MyReferral from './pages/MyReferral';
import AdminReferral from './pages/AdminReferral';
import Landing from './pages/Landing';

/**
 *   /          → espace du parrain (code, lien, filleuls, gains)
 *   /admin     → administration (admin)
 *   /r/:code   → page d'atterrissage d'un lien de parrainage (PUBLIQUE)
 */
export default function App() {
  return (
    <AddonProvider>
      <Routes>
        <Route path="/r/:code" element={<Landing />} />
        <Route path="/admin" element={<AdminReferral />} />
        <Route path="*" element={<MyReferral />} />
      </Routes>
    </AddonProvider>
  );
}
