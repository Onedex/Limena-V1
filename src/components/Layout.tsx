import React from 'react';
import { PublicLayout } from '../layouts/Layouts';

export function Layout({ children }: { children: React.ReactNode }) {
  return <PublicLayout>{children}</PublicLayout>;
}
