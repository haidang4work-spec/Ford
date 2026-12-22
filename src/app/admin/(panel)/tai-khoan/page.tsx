import { requireAdmin } from '@/lib/auth';
import { listAccounts } from '@/lib/data/accounts';
import { AccountManager } from './AccountManager';

export const metadata = { title: 'Tài khoản' };

export default async function AccountsPage() {
  const me = await requireAdmin();
  const accounts = await listAccounts();
  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-2xl font-bold text-gray-900">Tài khoản</h1>
      <AccountManager accounts={accounts} currentId={me.id} />
    </div>
  );
}
