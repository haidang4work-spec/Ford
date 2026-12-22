import type { FeeLabels } from './types';

export const DEFAULT_FEE_LABELS: FeeLabels = {
  registration_tax: { label: 'Thuế trước bạ', document: 'Biên lai lệ phí trước bạ' },
  plate: { label: 'Phí đăng ký biển số', document: 'Cấp biển số' },
  civil_insurance: { label: 'Bảo hiểm dân sự', document: 'Hóa đơn bản chính' },
  inspection: { label: 'Phí đăng kiểm', document: 'Hóa đơn bản chính' },
  physical_insurance: { label: 'Bảo hiểm vật chất xe', document: '' },
  road: { label: 'Phí sử dụng đường bộ 1 năm', document: 'Biên lai lệ phí bản chính' },
  service: { label: 'DV đăng ký', document: 'Đăng ký xe' },
};
