import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext.jsx';
import { WalletProvider } from './context/WalletContext.jsx';
import { Layout } from './components/Layout.jsx';
import { LandingPage } from './pages/LandingPage.jsx';
import { AuthPage } from './pages/AuthPage.jsx';
import { WorkerDashboard } from './pages/WorkerDashboard.jsx';
import { ContractorDashboard } from './pages/ContractorDashboard.jsx';
import { EmployerScanPage } from './pages/EmployerScanPage.jsx';
import { PublicPassportPage } from './pages/PublicPassportPage.jsx';

function ProtectedRoute({ allowedRole, children }) {
  const { user, loading } = useAuth();
  if (loading) return null;
  if (!user) return <Navigate to={`/auth?role=${allowedRole}`} replace />;
  if (allowedRole && user.role !== allowedRole) return <Navigate to="/" replace />;
  return children;
}

export function App() {
  return (
    <AuthProvider>
      <WalletProvider>
        <BrowserRouter>
          <Layout>
            <Routes>
              <Route path="/" element={<LandingPage />} />
              <Route path="/auth" element={<AuthPage />} />
              <Route path="/scan" element={<EmployerScanPage />} />
              <Route path="/passport/:identifier" element={<PublicPassportPage />} />
              <Route
                path="/worker"
                element={
                  <ProtectedRoute allowedRole="worker">
                    <WorkerDashboard />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/contractor"
                element={
                  <ProtectedRoute allowedRole="contractor">
                    <ContractorDashboard />
                  </ProtectedRoute>
                }
              />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </Layout>
        </BrowserRouter>
      </WalletProvider>
    </AuthProvider>
  );
}

export default App;
