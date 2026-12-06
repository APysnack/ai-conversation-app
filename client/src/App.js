import './App.css';

import { useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';

import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';

import { ThemeProvider } from './context/ThemeContext';
import { SettingsProvider } from './context/SettingsContext';
import { fetchCurrentUser } from './store/thunks';

import LoginForm from './pages/auth/LoginForm';
import SignupForm from './pages/auth/SignupForm/SignupForm';
import UserDashboard from './pages/auth/UserDashboard/UserDashboard';
import ProtectedRoute from './pages/auth/ProtectedRoute';
import SettingsPage from './pages/SettingsPage';
import Header from './components/Header';
import AuthRoute from './pages/auth/AuthRoute';

import Preparation from './pages/experiment/Preparation';
import PostGameSurvey from './pages/experiment/PostGameSurvey';
import PreGameSurvey from './pages/experiment/PreGameSurvey';
import UserData from './pages/experiment/UserData';
import SharedConversation from './pages/experiment/SharedConversation';

import AdminPage from './pages/AdminPage';
import GameSessionPresentation from './pages/admin/GameSessionPresentation';
import Analytics from './pages/admin/Analytics';
import SharedConversationAdmin from './pages/admin/SharedConversationAdmin';

function AdminRoute() {
  const user = useSelector((state) => state.user.user);

  if (!user?.isAdmin) {
    return <Navigate to="/members" replace />;
  }

  return <AdminPage />;
}

function AdminGameSessionRoute() {
  const user = useSelector((state) => state.user.user);

  if (!user?.isAdmin) {
    return <Navigate to="/members" replace />;
  }

  return <GameSessionPresentation />;
}

function AdminAnalyticsRoute() {
  const user = useSelector((state) => state.user.user);

  if (!user?.isAdmin) {
    return <Navigate to="/members" replace />;
  }

  return <Analytics />;
}

function AdminSharedConversationRoute() {
  const user = useSelector((state) => state.user.user);

  if (!user?.isAdmin) {
    return <Navigate to="/members" replace />;
  }

  return <SharedConversationAdmin />;
}

function App() {
  const dispatch = useDispatch();

  const loading = useSelector((state) => state.user.loading);

  useEffect(() => {
    dispatch(fetchCurrentUser());
  }, [dispatch]);

  if (loading) {
    return <div>Loading...</div>;
  }

  return (
    <SettingsProvider>
      <ThemeProvider>
        <Router>
          <Header />

          <Routes>
            <Route path="/login" element={<AuthRoute element={<LoginForm />} />} />

            <Route path="/register" element={<AuthRoute element={<SignupForm />} />} />

            <Route path="/members" element={<ProtectedRoute element={<UserDashboard />} />} />

            <Route path="/settings" element={<ProtectedRoute element={<SettingsPage />} />} />

            <Route path="/pregame" element={<ProtectedRoute element={<PreGameSurvey />} />} />

            <Route path="/preparation" element={<ProtectedRoute element={<Preparation />} />} />

            <Route path="/game" element={<Navigate to="/members" replace />} />

            <Route
              path="/conversation/:gameId"
              element={<ProtectedRoute element={<SharedConversation />} />}
            />

            <Route
              path="/postgame/:gameId"
              element={<ProtectedRoute element={<PostGameSurvey />} />}
            />

            <Route path="/data" element={<ProtectedRoute element={<UserData />} />} />

            <Route path="/admin" element={<ProtectedRoute element={<AdminRoute />} />} />

            <Route
              path="/admin/analytics"
              element={<ProtectedRoute element={<AdminAnalyticsRoute />} />}
            />

            <Route
              path="/admin/conversations"
              element={<ProtectedRoute element={<AdminSharedConversationRoute />} />}
            />

            <Route
              path="/admin/game-sessions/:id"
              element={<ProtectedRoute element={<AdminGameSessionRoute />} />}
            />

            <Route path="*" element={<Navigate to="/login" replace />} />
          </Routes>
        </Router>
      </ThemeProvider>
    </SettingsProvider>
  );
}

export default App;
