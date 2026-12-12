import { Link, Route, Routes } from 'react-router-dom';
import { HomeRedirect, PublicOnlyRoute, RoleRoute } from './components/RouteGuards';
import { useLanguage } from './context/LanguageContext';
import Layout from './components/Layout';
import AuthPage from './pages/auth/AuthPage';
import BoardPage from './pages/student/BoardPage';
import ClaimPage from './pages/student/ClaimPage';
import MyClaimsPage from './pages/student/MyClaimsPage';
import CollectorHome from './pages/collector/CollectorHome';
import QuickLogPage from './pages/collector/QuickLogPage';
import DeskDashboard from './pages/desk/DeskDashboard';
import ItemsRegisterPage from './pages/desk/ItemsRegisterPage';
import ItemDetailPage from './pages/desk/ItemDetailPage';
import ClaimReviewPage from './pages/desk/ClaimReviewPage';
import HandoverPage from './pages/desk/HandoverPage';
import StaffPage from './pages/desk/StaffPage';

function NotFound() {
  const { t } = useLanguage();
  return (
    <div className="empty">
      <h1>{t('common.notFound')}</h1>
      <Link to="/" className="btn btn-primary">{t('common.goHome')}</Link>
    </div>
  );
}

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<HomeRedirect />} />

      <Route element={<PublicOnlyRoute />}>
        <Route path="/login" element={<AuthPage mode="login" />} />
        <Route path="/register" element={<AuthPage mode="register" />} />
      </Route>

      {/* Each group only opens for its roles; the API checks roles again. */}
      <Route element={<RoleRoute roles={['student']} />}>
        <Route element={<Layout />}>
          <Route path="/board" element={<BoardPage />} />
          <Route path="/board/:id/claim" element={<ClaimPage />} />
          <Route path="/my-claims" element={<MyClaimsPage />} />
        </Route>
      </Route>

      <Route element={<RoleRoute roles={['collector']} />}>
        <Route element={<Layout />}>
          <Route path="/collector" element={<CollectorHome />} />
        </Route>
      </Route>

      <Route element={<RoleRoute roles={['collector', 'desk']} />}>
        <Route element={<Layout />}>
          <Route path="/log" element={<QuickLogPage />} />
        </Route>
      </Route>

      <Route element={<RoleRoute roles={['desk']} />}>
        <Route element={<Layout />}>
          <Route path="/desk" element={<DeskDashboard />} />
          <Route path="/desk/register" element={<ItemsRegisterPage />} />
          <Route path="/desk/items/:id" element={<ItemDetailPage />} />
          <Route path="/desk/claims/:id" element={<ClaimReviewPage />} />
          <Route path="/desk/handover" element={<HandoverPage />} />
          <Route path="/desk/staff" element={<StaffPage />} />
        </Route>
      </Route>

      <Route path="*" element={<NotFound />} />
    </Routes>
  );
}
