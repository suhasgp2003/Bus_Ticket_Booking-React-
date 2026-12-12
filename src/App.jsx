import { useCallback, useEffect, useState } from 'react';
import RegisterForm from './components/RegisterForm';
import { Routes, Route, Navigate, useNavigate } from 'react-router-dom';
import LoginForm from './components/LoginForm';
import BusList from './components/BusList';
import BusSeats from './components/BusSeats';
import UserBookings from './components/UserBookings';
import Dashboard from './components/Dashboard';
import Wrapper from './components/Wrapper';
import Toast from './components/Toast';
import { setUnauthorizedHandler } from './api';

const App = () => {
  const navigate = useNavigate();
  const [token, setToken]=useState(localStorage.getItem('token'))
  const [userId, setUserId]=useState(localStorage.getItem('userId'))
  const [username, setUsername] = useState(localStorage.getItem('username'));
  const [toast, setToast] = useState(null);
  const [theme, setTheme] = useState(() => localStorage.getItem('theme') || 'light');

  useEffect(() => {
    localStorage.setItem('theme', theme);
    document.documentElement.style.colorScheme = theme;
  }, [theme]);
  // Stable functions: Toast restarts its auto-dismiss timer whenever onDismiss changes.
  const showToast = useCallback((message, type = 'success') => {
    setToast({ id: Date.now(), message, type });
  }, []);
  const dismissToast = useCallback(() => setToast(null), []);
  const handlelogin =(token, userId, username)=>{
    localStorage.setItem('token',token)
    localStorage.setItem('userId',userId)
    localStorage.setItem('username', username)
    setToken(token)
    setUserId(userId)
    setUsername(username)
    navigate('/dashboard', { replace: true });
  }
  const handlelogout = useCallback(() => {
    localStorage.removeItem('token');
    localStorage.removeItem('userId');
    localStorage.removeItem('username');
    setToken(null)
    setUserId(null)
    setUsername(null)
    navigate('/login');
  }, [navigate])

  // If the server rejects the saved token (expired or deleted), sign out instead
  // of leaving the user on pages that can only show errors.
  useEffect(() => {
    setUnauthorizedHandler(() => {
      handlelogout();
      showToast('Your session has ended. Please log in again.', 'warning');
    });
    return () => setUnauthorizedHandler(null);
  }, [handlelogout, showToast]);
  return (
    <div className={theme === 'dark' ? 'theme-dark' : ''}>
      <Wrapper
        token={token}
        handlelogout={handlelogout}
        theme={theme}
        onThemeToggle={() => setTheme((currentTheme) => currentTheme === 'dark' ? 'light' : 'dark')}
      >
      <Routes>
        <Route path='/' element={<Navigate to={token ? "/dashboard" : "/login"}replace />} />       
        <Route path="/login" element={token? <Navigate to="/dashboard" replace /> : <LoginForm onLogin={handlelogin}/>}/>
        <Route path="/register" element={token ? <Navigate to="/dashboard" replace /> : <RegisterForm onRegister={handlelogin} notify={showToast} />} />
        <Route path="/dashboard" element={token ? <Dashboard token={token} userId={userId} username={username} /> : <Navigate to="/login" replace />} />
        <Route path="/buses" element={token ? <BusList /> : <Navigate to="/login" replace />} />
        <Route path="/bus/:busId" element={token ? <BusSeats token={token} notify={showToast} /> : <Navigate to="/login" replace />} />
        <Route path="/my-bookings" element={token ? <UserBookings token={token} userId={userId} notify={showToast} /> : <Navigate to="/login" replace />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      </Wrapper>
      <Toast toast={toast} onDismiss={dismissToast} />
    </div>
  )
}

export default App;
      
