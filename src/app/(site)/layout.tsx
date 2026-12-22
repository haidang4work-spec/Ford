import { getLeadFormOptions, getPublicSettingsSafe } from '@/lib/data/public';
import { SiteHeader } from './_components/SiteHeader';
import { SiteFooter } from './_components/SiteFooter';
import { FloatingContact } from './_components/FloatingContact';

export const revalidate = 300;

export default async function SiteLayout({ children }: { children: React.ReactNode }) {
  const [settings, options] = await Promise.all([getPublicSettingsSafe(), getLeadFormOptions()]);
  return (
    <>
      <SiteHeader settings={settings} />
      <div className="flex-1">{children}</div>
      <SiteFooter settings={settings} />
      <FloatingContact settings={settings} options={options} />
    </>
  );
}
