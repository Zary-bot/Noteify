import type { Metadata } from 'next';
import { AuthForm } from '@/components/AuthForm';

export const metadata: Metadata = {
  title: 'Sign In',
  description: 'Sign in to Noteify to sync your deadlines and rich notes across devices.',
};

export default function LoginPage() {
  return <AuthForm mode="login" />;
}
