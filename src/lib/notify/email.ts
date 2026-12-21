import { LEAD_NEED_LABELS, type LeadNeed } from '@/lib/lead-labels';

export interface NewLeadInfo {
  fullName: string;
  phone: string;
  modelName: string | null;
  regionName: string | null;
  need: string;
  note: string | null;
}

/** Gửi email báo khách mới qua Resend. Không bao giờ ném lỗi. */
export async function notifyNewLead(
  lead: NewLeadInfo,
  recipients: string[],
  env: { apiKey?: string; from?: string },
  fetchImpl: typeof fetch = fetch,
): Promise<'sent' | 'skipped' | 'failed'> {
  if (!env.apiKey || recipients.length === 0) return 'skipped';
  const need = LEAD_NEED_LABELS[lead.need as LeadNeed] ?? lead.need;
  const text = [
    `Khách mới: ${lead.fullName}`,
    `Số điện thoại: ${lead.phone}`,
    `Nhu cầu: ${need}`,
    `Dòng xe: ${lead.modelName ?? 'Chưa chọn'}`,
    `Khu vực: ${lead.regionName ?? 'Chưa chọn'}`,
    `Ghi chú: ${lead.note ?? '(không có)'}`,
  ].join('\n');
  try {
    const res = await fetchImpl('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${env.apiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        from: env.from || 'onboarding@resend.dev',
        to: recipients,
        subject: `Khách mới: ${lead.fullName} – ${lead.phone}`,
        text,
      }),
      signal: AbortSignal.timeout(5000),
    });
    return res.ok ? 'sent' : 'failed';
  } catch {
    return 'failed';
  }
}
