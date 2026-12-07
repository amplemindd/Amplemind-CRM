import { Navigate } from 'react-router-dom';
import { homeOf, LOGIN_PATH, MODE } from '../appMode';
import { useAuth } from '../components/AuthContext';
import AdminLogin from './auth/AdminLogin';

// Pehla page (/): seedha Login page (Registration ka link us par hai). Login hai to seedha apne panel me.
// /trainer jaise role ke link par seedha usi role ka login khulta hai.
export default function Welcome() {
  const { user } = useAuth();
  const home = homeOf(user);
  if (user && home !== '/') return <Navigate to={home} replace />;
  if (MODE) return <Navigate to={LOGIN_PATH} replace />;
  return <AdminLogin />;
}
