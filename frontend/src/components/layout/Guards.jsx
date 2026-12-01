import { Navigate, useLocation } from 'react-router-dom';
import { selectIsAdmin, useAuthStore } from '../../store/authStore';
import { EmptyState } from '../common/Display';

/** `/` : 로그인 상태에 따라 스튜디오 또는 로그인으로 */
export function RootRedirect() {
  const token = useAuthStore((s) => s.token);
  return <Navigate to={token ? '/studio' : '/login'} replace />;
}

export function RequireAuth({ children }) {
  const token = useAuthStore((s) => s.token);
  const location = useLocation();
  if (!token) return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />;
  return children;
}

export function RequireAdmin({ children }) {
  const token = useAuthStore((s) => s.token);
  const isAdmin = useAuthStore(selectIsAdmin);
  const location = useLocation();
  if (!token) return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />;
  if (!isAdmin) {
    return (
      <div className="page page--fill">
        <div className="page-center">
          <EmptyState icon="lock" title="관리자만 접근할 수 있어요" description="관리자 계정으로 로그인해 주세요." />
        </div>
      </div>
    );
  }
  return children;
}
