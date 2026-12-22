import { Navigate, Route, Routes } from 'react-router-dom';
import { useAuth } from './context/AuthContext';
import ProtectedRoute from './components/ProtectedRoute';
import AppLayout from './components/AppLayout';
import { Spinner } from './components/ui';
import Login from './pages/Login';
import Register from './pages/Register';
import Landing from './pages/Landing';
import Dashboard from './pages/Dashboard';
import Documents from './pages/Documents';
import UploadDocuments from './pages/UploadDocuments';
import TopicMap from './pages/TopicMap';
import PastPapers from './pages/PastPapers';
import Tutor from './pages/Tutor';
import QuizConfig from './pages/QuizConfig';
import QuizTake from './pages/QuizTake';
import QuizResults from './pages/QuizResults';
import GapReport from './pages/GapReport';
import Revision from './pages/Revision';
import Analytics from './pages/Analytics';
import Profile from './pages/Profile';

function HomeRoute() {
  const { user, loading } = useAuth();
  if (loading) return <Spinner label="Restoring your session…" />;
  return user ? <Navigate to="/dashboard" replace /> : <Landing />;
}

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<HomeRoute />} />
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />
      <Route element={<ProtectedRoute />}>
        <Route element={<AppLayout />}>
          <Route path="dashboard" element={<Dashboard />} />
          <Route path="documents" element={<Documents />} />
          <Route path="documents/upload" element={<UploadDocuments />} />
          <Route path="topic-map" element={<TopicMap />} />
          <Route path="past-papers" element={<PastPapers />} />
          <Route path="tutor" element={<Tutor />} />
          <Route path="quiz" element={<QuizConfig />} />
          <Route path="quiz/results/:attemptId" element={<QuizResults />} />
          <Route path="quiz/:id" element={<QuizTake />} />
          <Route path="gap-report" element={<GapReport />} />
          <Route path="gap-report/:id" element={<GapReport />} />
          <Route path="revision" element={<Revision />} />
          <Route path="analytics" element={<Analytics />} />
          <Route path="profile" element={<Profile />} />
        </Route>
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
