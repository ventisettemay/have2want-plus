// [H2W-1.1] ARCHITETTURA ATTIVA T-ROVESCIATA
// Avatar utente con iniziale + LED genere (azzurro/rosa/grigio)
// Usa LedIndicatorPro primitivo

import React from 'react';
import { LedIndicatorPro } from '@/components/ui/LedIndicatorPro';

export type UserGender = 'male' | 'female' | 'other' | 'unknown';

interface AvatarUtenteChatProps {
  name?: string;
  username?: string;
  gender?: UserGender;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  showUsername?: boolean;
  className?: string;
  onClick?: () => void;
}

const GENDER_COLORS: Record<UserGender, string> = {
  male: '#3b82f6',      // azzurro
  female: '#ec4899',    // rosa
  other: '#a855f7',     // viola
  unknown: '#6b7280',   // grigio
};

const GENDER_LABELS: Record<UserGender, string> = {
  male: 'Uomo',
  female: 'Donna',
  other: 'Altro',
  unknown: 'Non specificato',
};

function getInitial(name?: string, username?: string): string {
  if (name?.trim()) return name.trim()[0].toUpperCase();
  if (username?.trim()) return username.trim()[0].toUpperCase();
  return '?';
}

export function AvatarUtenteChat({
  name,
  username,
  gender = 'unknown',
  size = 'md',
  showUsername = false,
  className = '',
  onClick,
}: AvatarUtenteChatProps) {
  const initial = getInitial(name, username);
  const color = GENDER_COLORS[gender];
  const label = GENDER_LABELS[gender];

  const sizeMap = {
    xs: { avatar: 'w-6 h-6 text-[10px]', led: 'xs' as const, gap: 'gap-1', username: 'text-[10px]' },
    sm: { avatar: 'w-8 h-8 text-xs', led: 'sm' as const, gap: 'gap-1.5', username: 'text-xs' },
    md: { avatar: 'w-10 h-10 text-sm', led: 'md' as const, gap: 'gap-2', username: 'text-sm' },
    lg: { avatar: 'w-12 h-12 text-base', led: 'lg' as const, gap: 'gap-2', username: 'text-base' },
  };

  const s = sizeMap[size];

  return (
    <div
      className={`inline-flex items-center ${s.gap} ${className}`}
      onClick={onClick}
      style={{ cursor: onClick ? 'pointer' : 'default' }}
      title={`${name || username || 'Utente'} · ${label}`}
    >
      <div className="relative">
        <div
          className={`${s.avatar} rounded-full bg-gradient-to-br from-gray-700 to-gray-900 
            flex items-center justify-center font-black text-white select-none
            ring-2 ring-gray-800 shadow-inner`}
        >
          {initial}
        </div>
        <LedIndicatorPro
          size={s.led}
          color={color}
          pulse={true}
          className="absolute -bottom-0.5 -right-0.5 border-2 border-gray-900"
        />
      </div>
      {showUsername && (
        <span className={`${s.username} font-medium text-gray-200 truncate max-w-[120px]`}>
          {name || username || 'Utente'}
        </span>
      )}
    </div>
  );
}

export default AvatarUtenteChat;