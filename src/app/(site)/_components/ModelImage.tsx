import Image from 'next/image';

function supabaseHost(): string | null {
  try {
    return process.env.NEXT_PUBLIC_SUPABASE_URL ? new URL(process.env.NEXT_PUBLIC_SUPABASE_URL).host : null;
  } catch {
    return null;
  }
}

/** Ảnh từ Supabase Storage đi qua tối ưu của next/image; host lạ thì để nguyên (unoptimized) để không lỗi cấu hình. */
export function ModelImage({
  src,
  alt,
  sizes,
  priority = false,
  className = 'object-cover',
}: {
  src: string;
  alt: string;
  sizes: string;
  priority?: boolean;
  className?: string;
}) {
  let optimized = false;
  try {
    optimized = new URL(src).host === supabaseHost();
  } catch {
    optimized = false;
  }
  return <Image src={src} alt={alt} fill sizes={sizes} priority={priority} unoptimized={!optimized} className={className} />;
}

export function ImagePlaceholder({ name }: { name: string }) {
  return (
    <div className="flex h-full w-full items-center justify-center bg-gray-200 p-4 text-center text-lg font-bold text-gray-500">
      {name}
    </div>
  );
}
