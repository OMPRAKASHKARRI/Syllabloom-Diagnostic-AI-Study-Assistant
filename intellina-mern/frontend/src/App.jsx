import { lazy, Suspense } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { useAuth } from './context/AuthContext';
import ProtectedRoute from './components/ProtectedRoute';
import AppLayout from './components/AppLayout';
import { Spinner } from './components/ui';
import Landing from './pages/Landing';

const Login = lazy(() => import('./pages/Login'));
const Register = lazy(() => import('./pages/Register'));
const Dashboard = lazy(() => import('./pages/Dashboard'));
const Documents = lazy(() => import('./pages/Documents'));
const UploadDocuments = lazy(() => import('./pages/UploadDocuments'));
const TopicMap = lazy(() => import('./pages/TopicMap'));
const PastPapers = lazy(() => import('./pages/PastPapers'));
const Tutor = lazy(() => import('./pages/Tutor'));
const QuizConfig = lazy(() => import('./pages/QuizConfig'));
const QuizTake = lazy(() => import('./pages/QuizTake'));
const QuizResults = lazy(() => import('./pages/QuizResults'));
const GapReport = lazy(() => import('./pages/GapReport'));
const Revision = lazy(() => import('./pages/Revision'));
const Analytics = lazy(() => import('./pages/Analytics'));
const Profile = lazy(() => import('./pages/Profile'));

function Page({ component: Component }) {
  return <Suspense fallback={<Spinner label="Loading page…" />}><Component /></Suspense>;
}

function HomeRoute() {
  const { user, loading } = useAuth();
  if (loading) return <Spinner label="Restoring your session…" />;
  return user ? <Navigate to="/dashboard" replace /> : <Landing />;
}

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<HomeRoute />} />
      <Route path="/login" element={<Page component={Login} />} />
      <Route path="/register" element={<Page component={Register} />} />
      <Route element={<ProtectedRoute />}>
        <Route element={<AppLayout />}>
          <Route path="dashboard" element={<Page component={Dashboard} />} />
          <Route path="documents" element={<Page component={Documents} />} />
          <Route path="documents/upload" element={<Page component={UploadDocuments} />} />
          <Route path="topic-map" element={<Page component={TopicMap} />} />
          <Route path="past-papers" element={<Page component={PastPapers} />} />
          <Route path="tutor" element={<Page component={Tutor} />} />
          <Route path="quiz" element={<Page component={QuizConfig} />} />
          <Route path="quiz/results/:attemptId" element={<Page component={QuizResults} />} />
          <Route path="quiz/:id" element={<Page component={QuizTake} />} />
          <Route path="gap-report" element={<Page component={GapReport} />} />
          <Route path="gap-report/:id" element={<Page component={GapReport} />} />
          <Route path="revision" element={<Page component={Revision} />} />
          <Route path="analytics" element={<Page component={Analytics} />} />
          <Route path="profile" element={<Page component={Profile} />} />
        </Route>
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
