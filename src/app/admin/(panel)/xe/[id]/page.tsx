import Link from 'next/link';
import { notFound } from 'next/navigation';
import { requireAdmin } from '@/lib/auth';
import { getModelForEdit, getModelFormOptions, type ModelEditData } from '@/lib/data/admin';
import { blankModelForm } from '@/lib/model-form';
import { ModelEditor } from '../_components/ModelForm';

const NEW_ID = 'moi';

function newModel(): ModelEditData {
  return { form: blankModelForm(), review: { model: false, variantIds: [] }, version: NEW_ID };
}

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return { title: id === NEW_ID ? 'Thêm xe' : 'Sửa xe' };
}

export default async function ModelEditPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireAdmin();
  const [{ id }, query] = await Promise.all([params, searchParams]);

  const [data, options] = await Promise.all([id === NEW_ID ? newModel() : getModelForEdit(id), getModelFormOptions()]);
  if (!data) notFound();

  return (
    <div className="flex flex-col gap-4">
      <Link href="/admin/xe" className="inline-flex min-h-11 items-center self-start font-medium text-ford hover:underline">
        ← Danh sách xe
      </Link>
      <ModelEditor data={data} options={options} justSaved={id !== NEW_ID && query['da-luu'] === '1'} />
    </div>
  );
}
