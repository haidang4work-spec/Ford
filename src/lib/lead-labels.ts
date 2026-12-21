export const LEAD_NEEDS = ['quote', 'test_drive', 'installment', 'consult'] as const;
export type LeadNeed = (typeof LEAD_NEEDS)[number];

export const LEAD_NEED_LABELS: Record<LeadNeed, string> = {
  quote: 'Nhận báo giá',
  test_drive: 'Lái thử',
  installment: 'Tư vấn trả góp',
  consult: 'Tư vấn',
};
