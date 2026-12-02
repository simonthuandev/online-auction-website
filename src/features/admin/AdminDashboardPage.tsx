import React from 'react';
import { useLocation } from 'react-router-dom';
import { CategoryManagementPanel } from './components/CategoryManagementPanel';
import { CodConfirmPanel } from './components/CodConfirmPanel';
import { UserRolePanel } from './components/UserRolePanel';

/**
 * Admin Console Workspace — strictly 3 MVP modules matching AdminLayout sidebar:
 * 1. /admin & /admin/categories -> Category Management
 * 2. /admin/cod -> COD Cash Collection Confirmation
 * 3. /admin/users -> User Role Assignment
 */
export const AdminDashboardPage: React.FC = () => {
  const { pathname } = useLocation();

  if (pathname.startsWith('/admin/cod')) {
    return <CodConfirmPanel />;
  }

  if (pathname.startsWith('/admin/users')) {
    return <UserRolePanel />;
  }

  return <CategoryManagementPanel />;
};
