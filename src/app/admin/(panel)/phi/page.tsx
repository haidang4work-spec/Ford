import { requireAdmin } from '@/lib/auth';
import { getFeeTables } from '@/lib/data/admin';
import { FeeTables } from './FeeTables';

export const metadata = { title: 'Phí lăn bánh' };

export default async function FeesPage() {
  await requireAdmin();
  const { categories, regions } = await getFeeTables();
  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-2xl font-bold text-gray-900">Phí lăn bánh</h1>
      <FeeTables categories={categories} regions={regions} />
    </div>
  );
}
