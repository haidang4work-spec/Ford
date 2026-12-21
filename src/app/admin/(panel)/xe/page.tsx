import { requireAdmin } from '@/lib/auth';
import { listModelsAdmin } from '@/lib/data/admin';
import { LinkButton } from '@/components/ui/Button';
import { ModelList } from './_components/ModelList';

export const metadata = { title: 'Quản lý xe' };

export default async function ModelsPage() {
  await requireAdmin();
  const models = await listModelsAdmin();
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold text-gray-900">Quản lý xe</h1>
        <LinkButton href="/admin/xe/moi">Thêm xe</LinkButton>
      </div>
      <ModelList initial={models} />
    </div>
  );
}
