import { describe, expect, it } from 'vitest';
import { slugify, stripDiacritics, toUpperVi } from '@/lib/text';

describe('text', () => {
  it('slugify', () => {
    expect(slugify('Mustang Mach-E')).toBe('mustang-mach-e');
    expect(slugify('  Đường phố  Ranger! ')).toBe('duong-pho-ranger');
  });
  it('stripDiacritics', () => {
    expect(stripDiacritics('Nguyễn Văn Đức')).toBe('Nguyen Van Duc');
  });
  it('toUpperVi', () => {
    expect(toUpperVi('anh minh')).toBe('ANH MINH');
  });
});
