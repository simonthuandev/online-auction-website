import React from 'react';
import { useLocation } from 'react-router-dom';
import { CategoryManagementPanel } from './components/CategoryManagementPanel';
import { CodConfirmPanel } from './components/CodConfirmPanel';
import { UserManagementPanel } from './components/UserManagementPanel';

/**
 * Admin Console Workspace — 3 core modules matching AdminLayout sidebar:
 * 1. /admin & /admin/categories -> Category Management
 * 2. /admin/cod -> COD Cash Collection List & Confirmation
 * 3. /admin/users -> User Management (list, search, filters, role, ban/unban)
 */
export const AdminDashboardPage: React.FC = () => {
  const { pathname } = useLocation();

  if (pathname.startsWith('/admin/cod')) {
    return <CodConfirmPanel />;
  }

  if (pathname.startsWith('/admin/users')) {
    return <UserManagementPanel />;
  }

  return <CategoryManagementPanel />;
};
