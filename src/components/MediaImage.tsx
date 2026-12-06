import { useEffect, useState } from 'react';
import { Shield, BookOpen } from 'lucide-react';

export function MediaImage({
  filePath,
  alt,
  className = '',
  kind = 'character',
}: {
  filePath: string | null | undefined;
  alt: string;
  className?: string;
  kind?: 'character' | 'campaign';
}) {
  const [dataUrl, setDataUrl] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    if (!filePath) {
      setDataUrl(null);
      return;
    }
    window.rpgApi.media.readDataUrl(filePath).then((res) => {
      if (active) setDataUrl(res);
    });
    return () => {
      active = false;
    };
  }, [filePath]);

  if (dataUrl) {
    return <img src={dataUrl} alt={alt} className={`object-cover ${className}`} />;
  }

  return (
    <div
      className={`flex flex-col items-center justify-center bg-gradient-to-b from-[#25211b] to-[#171511] text-[#8d7c60] ${className}`}
    >
      {kind === 'campaign' ? <BookOpen className="h-8 w-8 opacity-65" /> : <Shield className="h-8 w-8 opacity-65" />}
    </div>
  );
}
