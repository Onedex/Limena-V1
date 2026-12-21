/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */
import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Toaster } from 'sonner';
import { AuthProvider } from './context/AuthContext';
import { CartProvider } from './components/CartContext';
import { ErrorBoundary } from './components/ErrorBoundary';
import { PublicLayout } from './layouts/Layouts';
import { HomePage } from './pages/HomePage';
import { PustakaPage } from './pages/PustakaPage';
import { KaryaPage } from './pages/KaryaPage';
import { BookstorePage } from './pages/BookstorePage';
import { BookDetailPage } from './pages/BookDetailPage';
import { AuthorProfilePage } from './pages/AuthorProfilePage';
import { ServicesPage } from './pages/ServicesPage';
import { ArticlesPage } from './pages/ArticlesPage';
import { ArticleDetailPage } from './pages/ArticleDetailPage';
import { AboutPage } from './pages/AboutPage';
import { AuthorProgramPage } from './pages/AuthorProgramPage';
import { ContactPage } from './pages/ContactPage';
import { LoginPage } from './pages/LoginPage';
import { RegisterPage } from './pages/RegisterPage';
import { CartPage } from './pages/CartPage';
import { CheckoutPage } from './pages/CheckoutPage';
import { AuthorPortalPage } from './pages/AuthorPortalPage';
import { CustomerPortalPage } from './pages/CustomerPortalPage';
import { AdminDashboardPage } from './pages/AdminDashboardPage';
import { DesignSystemPage } from './pages/DesignSystemPage';
import {
  AccountActivationPage,
  ForgotPasswordPage,
  ResetPasswordPage,
  SuperadminSetupPage,
  VerifyEmailPage,
} from './pages/AuthLifecyclePages';
import { SuperadminPage } from './pages/SuperadminPage';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      retry: 1,
    },
  },
});

export default function App() {
  return (
    <ErrorBoundary>
      <QueryClientProvider client={queryClient}>
        <AuthProvider>
          <CartProvider>
            <BrowserRouter>
              <Routes>
                <Route
                  path="/"
                  element={
                    <PublicLayout>
                      <HomePage />
                    </PublicLayout>
                  }
                />
                <Route
                  path="/buku"
                  element={
                    <PublicLayout>
                      <BookstorePage />
                    </PublicLayout>
                  }
                />
                <Route
                  path="/buku/:slug"
                  element={
                    <PublicLayout>
                      <BookDetailPage />
                    </PublicLayout>
                  }
                />
                <Route
                  path="/katalog"
                  element={
                    <PublicLayout>
                      <BookstorePage />
                    </PublicLayout>
                  }
                />
                <Route
                  path="/katalog/:slug"
                  element={
                    <PublicLayout>
                      <BookDetailPage />
                    </PublicLayout>
                  }
                />
                <Route
                  path="/penulis/:slug"
                  element={
                    <PublicLayout>
                      <AuthorProfilePage />
                    </PublicLayout>
                  }
                />
                <Route
                  path="/layanan"
                  element={
                    <PublicLayout>
                      <ServicesPage />
                    </PublicLayout>
                  }
                />
                <Route
                  path="/layanan/:slug"
                  element={
                    <PublicLayout>
                      <ServicesPage />
                    </PublicLayout>
                  }
                />
                <Route
                  path="/artikel"
                  element={
                    <PublicLayout>
                      <ArticlesPage />
                    </PublicLayout>
                  }
                />
                <Route
                  path="/artikel/:slug"
                  element={
                    <PublicLayout>
                      <ArticleDetailPage />
                    </PublicLayout>
                  }
                />
                <Route
                  path="/tentang-kami"
                  element={
                    <PublicLayout>
                      <AboutPage />
                    </PublicLayout>
                  }
                />
                <Route
                  path="/program-penulis"
                  element={
                    <PublicLayout>
                      <AuthorProgramPage />
                    </PublicLayout>
                  }
                />
                <Route
                  path="/kontak"
                  element={
                    <PublicLayout>
                      <ContactPage />
                    </PublicLayout>
                  }
                />
                <Route
                  path="/login"
                  element={
                    <PublicLayout>
                      <LoginPage />
                    </PublicLayout>
                  }
                />
                <Route
                  path="/register"
                  element={
                    <PublicLayout>
                      <RegisterPage />
                    </PublicLayout>
                  }
                />
                <Route
                  path="/setup-superadmin"
                  element={
                    <PublicLayout>
                      <SuperadminSetupPage />
                    </PublicLayout>
                  }
                />
                <Route
                  path="/verifikasi-email"
                  element={
                    <PublicLayout>
                      <VerifyEmailPage />
                    </PublicLayout>
                  }
                />
                <Route
                  path="/lupa-password"
                  element={
                    <PublicLayout>
                      <ForgotPasswordPage />
                    </PublicLayout>
                  }
                />
                <Route
                  path="/reset-password"
                  element={
                    <PublicLayout>
                      <ResetPasswordPage />
                    </PublicLayout>
                  }
                />
                <Route
                  path="/aktivasi"
                  element={
                    <PublicLayout>
                      <AccountActivationPage />
                    </PublicLayout>
                  }
                />
                <Route
                  path="/aktivasi/:token"
                  element={
                    <PublicLayout>
                      <AccountActivationPage />
                    </PublicLayout>
                  }
                />
                <Route
                  path="/keranjang"
                  element={
                    <PublicLayout>
                      <CartPage />
                    </PublicLayout>
                  }
                />
                <Route
                  path="/checkout"
                  element={
                    <PublicLayout>
                      <CheckoutPage />
                    </PublicLayout>
                  }
                />
                <Route
                  path="/pustaka"
                  element={
                    <PublicLayout>
                      <PustakaPage />
                    </PublicLayout>
                  }
                />
                <Route
                  path="/karya"
                  element={
                    <PublicLayout>
                      <KaryaPage />
                    </PublicLayout>
                  }
                />
                <Route
                  path="/design-system"
                  element={
                    <PublicLayout>
                      <DesignSystemPage />
                    </PublicLayout>
                  }
                />
                <Route path="/portal/penulis" element={<AuthorPortalPage />} />
                <Route path="/penulis" element={<AuthorPortalPage />} />
                <Route path="/portal/pelanggan" element={<CustomerPortalPage />} />
                <Route path="/pelanggan" element={<CustomerPortalPage />} />
                <Route path="/admin" element={<AdminDashboardPage />} />
                <Route path="/superadmin" element={<SuperadminPage />} />
                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
              <Toaster
                position="bottom-left"
                toastOptions={{
                  unstyled: false,
                  style: {
                    borderRadius: '0px',
                    border: '1px solid #141414',
                    background: '#F7F5F0',
                    color: '#141414',
                    boxShadow: 'none',
                    fontFamily:
                      '-apple-system, BlinkMacSystemFont, "Segoe UI", Helvetica, Arial, sans-serif',
                    fontSize: '13px',
                  },
                  classNames: {
                    toast: 'rounded-none border border-[#141414] bg-[#F7F5F0] text-[#141414]',
                    title: 'font-medium text-[#141414]',
                    description: 'text-[#5C5855]',
                    success: '!border-[#1E4D3B] !bg-[#FFFFFF] !text-[#141414]',
                    error: '!border-[#6B1D2A] !bg-[#FFFFFF] !text-[#6B1D2A]',
                    info: '!border-[#141414] !bg-[#F7F5F0] !text-[#141414]',
                    warning: '!border-[#6B1D2A] !bg-[#E8E3DA] !text-[#141414]',
                  },
                }}
              />
            </BrowserRouter>
          </CartProvider>
        </AuthProvider>
      </QueryClientProvider>
    </ErrorBoundary>
  );
}
