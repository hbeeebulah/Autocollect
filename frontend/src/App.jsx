import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import LandingPage from './pages/LandingPage';
import Register from './pages/Register';
import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import CreateCollection from './pages/CreateCollection';
import CollectionHistory from './pages/CollectionHistory';
import MemberRegister from './pages/MemberRegister';
import MemberLogin from './pages/MemberLogin';
import MemberDashboard from './pages/MemberDashboard';
import PaymentPage from './pages/PaymentPage';

const CollectorRoute = ({ children }) => {
  const { user, isCollector } = useAuth();
  if (!user) return <Navigate to="/login" />;
  if (!isCollector) return <Navigate to="/member/dashboard" />;
  return children;
};

const MemberRoute = ({ children }) => {
  const { user, isMember } = useAuth();
  if (!user) return <Navigate to="/member/login" />;
  if (!isMember) return <Navigate to="/dashboard" />;
  return children;
};

function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<LandingPage />} />

      {/* Collector routes */}
      <Route path="/register" element={<Register />} />
      <Route path="/login" element={<Login />} />
      <Route path="/dashboard" element={<CollectorRoute><Dashboard /></CollectorRoute>} />
      <Route path="/create-collection" element={<CollectorRoute><CreateCollection /></CollectorRoute>} />
      <Route path="/history" element={<CollectorRoute><CollectionHistory /></CollectorRoute>} />

      {/* Member routes */}
      <Route path="/member/register" element={<MemberRegister />} />
      <Route path="/member/login" element={<MemberLogin />} />
      <Route path="/member/dashboard" element={<MemberRoute><MemberDashboard /></MemberRoute>} />
      <Route path="/pay/:payerCode" element={<PaymentPage />} />
    </Routes>
  );
}

function App() {
  return (
    <AuthProvider>
      <Router>
        <div className="min-h-screen bg-gray-50 text-gray-900 font-sans">
          <AppRoutes />
        </div>
      </Router>
    </AuthProvider>
  );
}

export default App;
