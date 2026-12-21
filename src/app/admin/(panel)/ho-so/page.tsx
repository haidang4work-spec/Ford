import { requireStaff } from '@/lib/auth';
import { PasswordForm, ProfileForm } from './ProfileForms';

export const metadata = { title: 'Hồ sơ' };

export default async function ProfilePage() {
  const staff = await requireStaff();
  return (
    <div className="flex max-w-xl flex-col gap-6">
      <h1 className="text-2xl font-bold text-gray-900">Hồ sơ</h1>
      <ProfileForm
        initial={{
          email: staff.email,
          fullName: staff.fullName,
          phone: staff.phone ?? '',
          zalo: staff.zalo ?? '',
          title: staff.title ?? '',
        }}
      />
      <PasswordForm />
    </div>
  );
}
