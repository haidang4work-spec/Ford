import { requireAdmin } from '@/lib/auth';
import { listGiftsAdmin, listModelsAdmin } from '@/lib/data/admin';
import { GiftManager } from './GiftManager';

export const metadata = { title: 'Quà tặng' };

export default async function GiftsPage() {
  await requireAdmin();
  const [gifts, models] = await Promise.all([listGiftsAdmin(), listModelsAdmin()]);
  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-2xl font-bold text-gray-900">Quà tặng</h1>
      <GiftManager gifts={gifts} models={models.map((m) => ({ id: m.id, name: m.name }))} />
    </div>
  );
}
