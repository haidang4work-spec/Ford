import { createServerSupabase } from '@/lib/supabase/server';

/** Số khách mới (leads.status = 'new'). RLS cho nhân viên đọc leads. */
export async function countNewLeads(): Promise<number> {
  const supabase = await createServerSupabase();
  const { count } = await supabase
    .from('leads')
    .select('id', { count: 'exact', head: true })
    .eq('status', 'new');
  return count ?? 0;
}
