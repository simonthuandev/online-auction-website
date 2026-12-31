import { createBrowserRouter } from 'react-router-dom';
import { RootLayout } from '@/components/layout/RootLayout';
import { MainLayout } from '@/components/layout/MainLayout';
import { AuthLayout } from '@/components/layout/AuthLayout';
import { AdminLayout } from '@/components/layout/AdminLayout';
import { NotFoundPage, RouteErrorFallback } from '@/components/common';
import { ProtectedRoute, RoleRoute, AnonymousRoute } from '@/routes/Guards';

// Feature Pages
import { HomePage } from '@/features/home/HomePage';
import { ProductListPage } from '@/features/products/ProductListPage';
import { ProductDetailPage } from '@/features/products/ProductDetailPage';
import { AuctionListPage } from '@/features/auctions/AuctionListPage';
import { AuctionDetailPage } from '@/features/auctions/AuctionDetailPage';
import { RecommendationsPage } from '@/features/ai/RecommendationsPage';
import { LoginPage } from '@/features/auth/LoginPage';
import { RegisterPage } from '@/features/auth/RegisterPage';
import { GoogleCallbackPage } from '@/features/auth/GoogleCallbackPage';
import { ProfilePage } from '@/features/auth/ProfilePage';
import { BecomeSellerPage } from '@/features/auth/BecomeSellerPage';
import { OrderListPage } from '@/features/orders/OrderListPage';
import { OrderDetailPage } from '@/features/orders/OrderDetailPage';
import { PaymentReturnPage } from '@/features/payments/PaymentReturnPage';
import { PaymentMethodsPage } from '@/features/payments/PaymentMethodsPage';
import { NotificationPage } from '@/features/notifications/NotificationPage';
import { AdminDashboardPage } from '@/features/admin/AdminDashboardPage';
import { SellerProductsPage } from '@/features/products/seller/SellerProductsPage';
import { ProductFormPage } from '@/features/products/seller/ProductFormPage';
import { SellerAuctionsPage } from '@/features/auctions/seller/SellerAuctionsPage';
import { CreateAuctionPage } from '@/features/auctions/seller/CreateAuctionPage';
import { registerLogoutNavigate } from '@/features/auth/services/performLogout';

export const router = createBrowserRouter([
  {
    element: <RootLayout />,
    errorElement: <RouteErrorFallback />,
    children: [
      // Auth Layout (no Sticky Top Navbar)
      {
        element: <AuthLayout />,
        children: [
          {
            path: 'login',
            element: (
              <AnonymousRoute>
                <LoginPage />
              </AnonymousRoute>
            ),
          },
          {
            path: 'register',
            element: (
              <AnonymousRoute>
                <RegisterPage />
              </AnonymousRoute>
            ),
          },
          {
            path: 'auth/google/callback',
            element: <GoogleCallbackPage />,
          },
        ],
      },
      // Admin Console Layout (no standard Navbar)
      {
        path: 'admin',
        element: (
          <RoleRoute allowedRoles={['ADMIN']}>
            <AdminLayout />
          </RoleRoute>
        ),
        children: [
          {
            index: true,
            element: <AdminDashboardPage />,
          },
          {
            path: '*',
            element: <AdminDashboardPage />,
          },
        ],
      },
      // Canonical Web Shell
      {
        path: '/',
        element: <MainLayout />,
        children: [
          {
            index: true,
            element: <HomePage />,
          },
          {
            path: 'products',
            element: <ProductListPage />,
          },
          {
            path: 'products/:id',
            element: <ProductDetailPage />,
          },
          {
            path: 'auctions',
            element: <AuctionListPage />,
          },
          {
            path: 'auctions/:id',
            element: <AuctionDetailPage />,
          },
          {
            path: 'recommendations',
            element: (
              <RoleRoute allowedRoles={['USER']}>
                <RecommendationsPage />
              </RoleRoute>
            ),
          },
          // Protected routes (Any authenticated user)
          {
            path: 'profile',
            element: (
              <ProtectedRoute>
                <ProfilePage />
              </ProtectedRoute>
            ),
          },
          {
            path: 'become-seller',
            element: (
              <RoleRoute allowedRoles={['USER', 'SELLER']}>
                <BecomeSellerPage />
              </RoleRoute>
            ),
          },
          {
            path: 'orders',
            element: (
              <RoleRoute allowedRoles={['USER', 'SELLER']}>
                <OrderListPage />
              </RoleRoute>
            ),
          },
          {
            path: 'orders/:id',
            element: (
              <RoleRoute allowedRoles={['USER', 'SELLER']}>
                <OrderDetailPage />
              </RoleRoute>
            ),
          },
          {
            path: 'payments/vnpay/return',
            element: (
              <ProtectedRoute>
                <PaymentReturnPage />
              </ProtectedRoute>
            ),
          },
          {
            path: 'payment-methods',
            element: (
              <RoleRoute allowedRoles={['USER', 'SELLER']}>
                <PaymentMethodsPage />
              </RoleRoute>
            ),
          },
          {
            path: 'notifications',
            element: (
              <ProtectedRoute>
                <NotificationPage />
              </ProtectedRoute>
            ),
          },
          // Seller routes
          {
            path: 'seller/products',
            element: (
              <RoleRoute allowedRoles={['SELLER']}>
                <SellerProductsPage />
              </RoleRoute>
            ),
          },
          {
            path: 'seller/products/new',
            element: (
              <RoleRoute allowedRoles={['SELLER']}>
                <ProductFormPage />
              </RoleRoute>
            ),
          },
          {
            path: 'seller/products/:id/edit',
            element: (
              <RoleRoute allowedRoles={['SELLER']}>
                <ProductFormPage />
              </RoleRoute>
            ),
          },
          {
            path: 'seller/auctions',
            element: (
              <RoleRoute allowedRoles={['SELLER']}>
                <SellerAuctionsPage />
              </RoleRoute>
            ),
          },
          {
            path: 'seller/auctions/new',
            element: (
              <RoleRoute allowedRoles={['SELLER']}>
                <CreateAuctionPage />
              </RoleRoute>
            ),
          },
          // 404 Not Found
          {
            path: '*',
            element: <NotFoundPage />,
          },
        ],
      },
    ],
  },
]);

registerLogoutNavigate((to, opts) => {
  void router.navigate(to, opts);
});

