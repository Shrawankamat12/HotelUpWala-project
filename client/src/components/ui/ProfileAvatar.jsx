import { useState } from 'react';
import { UserRound } from 'lucide-react';

export default function ProfileAvatar({ imageUrl, name, alt = '', className = '', iconSize = 16, style }) {
  const [failedUrl, setFailedUrl] = useState('');
  const hasImage = Boolean(imageUrl && failedUrl !== imageUrl);
  const initial = typeof name === 'string' ? name.trim().slice(0, 1).toUpperCase() : '';

  return (
    <span
      className={`avc ${className}`.trim()}
      style={style}
      {...(hasImage || !alt ? { 'aria-hidden': 'true' } : { role: 'img', 'aria-label': alt })}
    >
      {hasImage
        ? <img src={imageUrl} alt={alt} onError={() => setFailedUrl(imageUrl)} />
        : initial || <UserRound size={iconSize} />}
    </span>
  );
}
