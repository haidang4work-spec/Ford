import { requireStaff } from '@/lib/auth';
import { countNewLeads } from '@/lib/data/admin';
import { AdminNav } from './AdminNav';

export const dynamic = 'force-dynamic';

export default async function PanelLayout({ children }: { children: React.ReactNode }) {
  const staff = await requireStaff();
  const newLeads = await countNewLeads();

  return (
    <div className="flex min-h-dvh flex-col bg-gray-50 md:flex-row">
      <AdminNav
        isAdmin={staff.role === 'admin'}
        newLeads={newLeads}
        userName={staff.fullName}
      />
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 pb-28 pt-4 md:px-8 md:pb-8 md:pt-8">
        {children}
      </main>
    </div>
  );
}
