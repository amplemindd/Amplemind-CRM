import { Navigate } from 'react-router-dom';
import { homeOf, LOGIN_PATH, MODE } from '../appMode';
import { useAuth } from '../components/AuthContext';
import AdminLogin from './auth/AdminLogin';

export default function Welcome() {
  const { user } = useAuth();
  const home = homeOf(user);
  if (user && home !== '/') return <Navigate to={home} replace />;
  if (MODE) return <Navigate to={LOGIN_PATH} replace />;
  return <AdminLogin />;
}
