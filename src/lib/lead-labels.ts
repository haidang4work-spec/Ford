export const LEAD_NEEDS = ['quote', 'test_drive', 'installment', 'consult'] as const;
export type LeadNeed = (typeof LEAD_NEEDS)[number];

export const LEAD_NEED_LABELS: Record<LeadNeed, string> = {
  quote: 'Nhận báo giá',
  test_drive: 'Lái thử',
  installment: 'Tư vấn trả góp',
  consult: 'Tư vấn',
};

export const LEAD_STATUSES = ['new', 'contacted', 'quoted', 'won', 'lost'] as const;
export type LeadStatus = (typeof LEAD_STATUSES)[number];

export const LEAD_STATUS_LABELS: Record<LeadStatus, string> = {
  new: 'Mới',
  contacted: 'Đã liên hệ',
  quoted: 'Đã báo giá',
  won: 'Đã chốt',
  lost: 'Không mua',
};
