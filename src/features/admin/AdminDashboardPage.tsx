import React from 'react';
import { useLocation } from 'react-router-dom';
import { CategoryManagementPanel } from './components/CategoryManagementPanel';
import { OrderDeliveryPanel } from './components/OrderDeliveryPanel';
import { SellerApplicationsPanel } from './components/SellerApplicationsPanel';
import { UserManagementPanel } from './components/UserManagementPanel';
import { FraudCasesPanel } from './components/FraudCasesPanel';

/**
 * Admin Console Workspace — 5 modules matching AdminLayout sidebar:
 * 1. /admin & /admin/categories -> Category Management
 * 2. /admin/cod -> Order Delivery & COD Completion (Online + COD + Cancel-Default)
 * 3. /admin/seller-applications -> Seller KYC Applications Review
 * 4. /admin/users -> User Management (list, search, filters, role, ban/unban)
 * 5. /admin/fraud -> AI Fraud Detection Cases (Human-in-the-loop review)
 */
export const AdminDashboardPage: React.FC = () => {
  const { pathname } = useLocation();

  if (pathname.startsWith('/admin/cod')) {
    return <OrderDeliveryPanel />;
  }

  if (pathname.startsWith('/admin/seller-applications')) {
    return <SellerApplicationsPanel />;
  }

  if (pathname.startsWith('/admin/users')) {
    return <UserManagementPanel />;
  }

  if (pathname.startsWith('/admin/fraud')) {
    return <FraudCasesPanel />;
  }

  return <CategoryManagementPanel />;
};
