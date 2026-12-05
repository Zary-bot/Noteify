import type { Metadata } from 'next';
import { WorkspaceApp } from '@/components/WorkspaceApp';

export const metadata: Metadata = {
  title: 'Web Desk',
  description:
    'Manage your upcoming deadlines, rich Markdown notes, subtasks, and calendar in Noteify.',
};

export default function AppWorkspacePage() {
  return <WorkspaceApp />;
}
