import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

interface ProtectedRouteProps {
  children: React.ReactNode;
  managerOnly?: boolean;
}

export const ProtectedRoute: React.FC<ProtectedRouteProps> = ({
  children,
  managerOnly = false,
}) => {
  const { user, isManager, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center p-6 bg-[#F2F2F7] dark:bg-black">
        <div className="w-10 h-10 border-[3px] border-[#0D9488] border-t-transparent rounded-full animate-spin" />
        <p className="mt-3 text-sm font-bold text-[#0D9488] dark:text-teal-400 font-heading">
          Opening pehleCURE...
        </p>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/welcome" state={{ from: location }} replace />;
  }

  if (managerOnly && !isManager) {
    return <Navigate to="/" replace />;
  }

  return <>{children}</>;
};

/**
 * Auth-Route Lock: prevents authenticated users from ever returning to
 * Welcome / Login / Register / Join via Back navigation or direct URL.
 */
export const PublicOnlyRoute: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, loading } = useAuth();

  if (loading) {
    return null;
  }

  if (user) {
    return <Navigate to="/" replace />;
  }

  return <>{children}</>;
};
