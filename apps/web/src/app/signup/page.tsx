import type { Metadata } from 'next';
import { AuthForm } from '@/components/AuthForm';

export const metadata: Metadata = {
  title: 'Create Account',
  description: 'Create a Noteify account for cross-device cloud sync and push reminders.',
};

export default function SignupPage() {
  return <AuthForm mode="signup" />;
}
