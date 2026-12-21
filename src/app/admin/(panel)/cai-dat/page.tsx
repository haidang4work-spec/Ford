import { requireAdmin } from '@/lib/auth';
import { getSettings } from '@/lib/data/admin';
import { SettingsForm } from './SettingsForm';

export const metadata = { title: 'Cài đặt' };

export default async function SettingsPage() {
  await requireAdmin();
  const settings = await getSettings();
  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-2xl font-bold text-gray-900">Cài đặt</h1>
      <SettingsForm initial={settings} />
    </div>
  );
}
