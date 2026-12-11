import React from 'react';
import { motion } from 'motion/react';
import { ItemCategory } from '../types/shop';

interface ProductBadgeProps {
  name: string;
  category?: ItemCategory | string;
  size?: 'sm' | 'md' | 'lg';
}

interface VisualSpec {
  bg: string;
  border: string;
  accent: string;
  mark: string;
  icon: React.ReactNode;
}

function resolveProductVisual(name: string, category?: string): VisualSpec {
  const n = (name || '').toLowerCase();

  if (n.includes('maggi') || n.includes('noodle') || n.includes('yippee')) {
    return {
      bg: '#2A220A',
      border: '#FACC15',
      accent: '#EF4444',
      mark: 'MG',
      icon: (
        <svg viewBox="0 0 32 32" className="h-full w-full" aria-hidden="true">
          <rect x="4" y="6" width="24" height="20" rx="4" fill="#FACC15" />
          <path d="M8 15c2-2 4 2 6 0s4 2 6 0 4 2 4 0" stroke="#DC2626" strokeWidth="2.2" fill="none" strokeLinecap="round" />
          <rect x="7" y="19" width="18" height="4" rx="2" fill="#DC2626" />
        </svg>
      ),
    };
  }

  if (n.includes('dahi') || n.includes('curd') || n.includes('yogurt')) {
    return {
      bg: '#0E2430',
      border: '#38BDF8',
      accent: '#38BDF8',
      mark: 'DH',
      icon: (
        <svg viewBox="0 0 32 32" className="h-full w-full" aria-hidden="true">
          <path d="M7 11h18l-2 14a2 2 0 0 1-2 1.8H11A2 2 0 0 1 9 25L7 11Z" fill="#F8FAFC" />
          <rect x="5.5" y="8" width="21" height="4" rx="2" fill="#0284C7" />
          <circle cx="16" cy="18.5" r="3.2" fill="#38BDF8" />
        </svg>
      ),
    };
  }

  if (n.includes('milk') || n.includes('doodh') || n.includes('taaza')) {
    return {
      bg: '#0D2333',
      border: '#60A5FA',
      accent: '#60A5FA',
      mark: 'MK',
      icon: (
        <svg viewBox="0 0 32 32" className="h-full w-full" aria-hidden="true">
          <path d="M10 9l2-3h8l2 3v16a2 2 0 0 1-2 2h-8a2 2 0 0 1-2-2V9Z" fill="#EFF6FF" />
          <rect x="10" y="13" width="12" height="7" fill="#2563EB" />
          <circle cx="16" cy="16.5" r="2" fill="#FFFFFF" />
        </svg>
      ),
    };
  }

  if (n.includes('butter') || n.includes('makkhan')) {
    return {
      bg: '#2B220B',
      border: '#F5B731',
      accent: '#F5B731',
      mark: 'BT',
      icon: (
        <svg viewBox="0 0 32 32" className="h-full w-full" aria-hidden="true">
          <rect x="5" y="10" width="22" height="13" rx="3" fill="#FDE047" />
          <rect x="8" y="13" width="16" height="4" rx="1.5" fill="#DC2626" />
          <rect x="10" y="19" width="12" height="2" rx="1" fill="#CA8A04" />
        </svg>
      ),
    };
  }

  if (n.includes('paneer')) {
    return {
      bg: '#142622',
      border: '#2AD4A5',
      accent: '#2AD4A5',
      mark: 'PN',
      icon: (
        <svg viewBox="0 0 32 32" className="h-full w-full" aria-hidden="true">
          <rect x="6" y="8" width="10" height="10" rx="2.5" fill="#F8FAFC" />
          <rect x="16" y="14" width="10" height="10" rx="2.5" fill="#E2E8F0" />
          <rect x="10" y="12" width="10" height="10" rx="2.5" fill="#FFFFFF" stroke="#2AD4A5" strokeWidth="1.5" />
        </svg>
      ),
    };
  }

  if (n.includes('bread') || n.includes('pav') || n.includes('rusk') || n.includes('bun')) {
    return {
      bg: '#2A1D12',
      border: '#F59E0B',
      accent: '#F59E0B',
      mark: 'BR',
      icon: (
        <svg viewBox="0 0 32 32" className="h-full w-full" aria-hidden="true">
          <path d="M7 15a6 6 0 0 1 18 0v8a2 2 0 0 1-2 2H9a2 2 0 0 1-2-2v-8Z" fill="#F59E0B" />
          <path d="M9.5 16a4 4 0 0 1 13 0v6.5h-13V16Z" fill="#FEF3C7" />
        </svg>
      ),
    };
  }

  if (n.includes('parle') || n.includes('biscuit') || n.includes('marie') || n.includes('cookie')) {
    return {
      bg: '#2B1F0D',
      border: '#FBBF24',
      accent: '#EF4444',
      mark: 'PG',
      icon: (
        <svg viewBox="0 0 32 32" className="h-full w-full" aria-hidden="true">
          <rect x="5" y="8" width="22" height="16" rx="3" fill="#FDE047" />
          <rect x="5" y="8" width="22" height="5" rx="2" fill="#DC2626" />
          <circle cx="11" cy="18" r="1.4" fill="#B45309" />
          <circle cx="16" cy="18" r="1.4" fill="#B45309" />
          <circle cx="21" cy="18" r="1.4" fill="#B45309" />
        </svg>
      ),
    };
  }

  if (n.includes('lays') || n.includes('chips') || n.includes('kurkure') || n.includes('namkeen')) {
    return {
      bg: '#122238',
      border: '#3B82F6',
      accent: '#FACC15',
      mark: 'CH',
      icon: (
        <svg viewBox="0 0 32 32" className="h-full w-full" aria-hidden="true">
          <rect x="7" y="5" width="18" height="22" rx="3" fill="#2563EB" />
          <circle cx="16" cy="16" r="5.5" fill="#FACC15" />
          <path d="M12 16h8" stroke="#DC2626" strokeWidth="2.5" strokeLinecap="round" />
        </svg>
      ),
    };
  }

  if (n.includes('dolo') || n.includes('ors') || n.includes('dettol') || n.includes('dawai') || n.includes('tablet') || category === 'medical') {
    return {
      bg: '#2B1320',
      border: '#F46B96',
      accent: '#F46B96',
      mark: 'RX',
      icon: (
        <svg viewBox="0 0 32 32" className="h-full w-full" aria-hidden="true">
          <rect x="6" y="7" width="20" height="18" rx="3" fill="#E2E8F0" />
          <circle cx="12" cy="13" r="2.2" fill="#0EA5E9" />
          <circle cx="20" cy="13" r="2.2" fill="#0EA5E9" />
          <circle cx="12" cy="19" r="2.2" fill="#F43F5E" />
          <circle cx="20" cy="19" r="2.2" fill="#F43F5E" />
        </svg>
      ),
    };
  }

  if (n.includes('egg') || n.includes('anda')) {
    return {
      bg: '#262018',
      border: '#E8C947',
      accent: '#E8C947',
      mark: 'EG',
      icon: (
        <svg viewBox="0 0 32 32" className="h-full w-full" aria-hidden="true">
          <ellipse cx="12.5" cy="17" rx="4.5" ry="6" fill="#FEF3C7" />
          <ellipse cx="19.5" cy="16" rx="4.5" ry="6" fill="#FDE68A" />
        </svg>
      ),
    };
  }

  if (n.includes('tea') || n.includes('chai') || n.includes('juice') || n.includes('coke') || n.includes('cola') || category === 'beverages') {
    return {
      bg: '#261419',
      border: '#FB7185',
      accent: '#FB7185',
      mark: 'BV',
      icon: (
        <svg viewBox="0 0 32 32" className="h-full w-full" aria-hidden="true">
          <rect x="11" y="6" width="10" height="20" rx="3" fill="#EF4444" />
          <rect x="13" y="4" width="6" height="3" rx="1" fill="#F8FAFC" />
          <rect x="11" y="13" width="10" height="5" fill="#F8FAFC" />
        </svg>
      ),
    };
  }

  if (n.includes('atta') || n.includes('dal') || n.includes('oil') || n.includes('masala') || n.includes('rice') || n.includes('sugar') || category === 'staples') {
    return {
      bg: '#232413',
      border: '#C8E051',
      accent: '#C8E051',
      mark: 'ST',
      icon: (
        <svg viewBox="0 0 32 32" className="h-full w-full" aria-hidden="true">
          <path d="M9 11h14l2 14a2 2 0 0 1-2 2H9a2 2 0 0 1-2-2l2-14Z" fill="#D97706" />
          <path d="M11 8h10l-1.5 3h-7L11 8Z" fill="#F59E0B" />
          <circle cx="16" cy="19" r="3.2" fill="#FEF3C7" />
        </svg>
      ),
    };
  }

  if (category === 'dairy') {
    return {
      bg: '#0E2430',
      border: '#2AD4A5',
      accent: '#2AD4A5',
      mark: 'DR',
      icon: (
        <svg viewBox="0 0 32 32" className="h-full w-full" aria-hidden="true">
          <rect x="9" y="8" width="14" height="17" rx="3" fill="#E0F2FE" />
          <rect x="9" y="13" width="14" height="5" fill="#0097B2" />
        </svg>
      ),
    };
  }

  // Default packaged grocery box
  return {
    bg: '#161E31',
    border: '#4B6BF5',
    accent: '#4B6BF5',
    mark: 'PK',
    icon: (
      <svg viewBox="0 0 32 32" className="h-full w-full" aria-hidden="true">
        <rect x="6" y="8" width="20" height="16" rx="3.5" fill="#4B6BF5" />
        <path d="M6 14h20M16 8v16" stroke="#E0E7FF" strokeWidth="2" />
      </svg>
    ),
  };
}

export const ProductBadge: React.FC<ProductBadgeProps> = ({
  name,
  category,
  size = 'md',
}) => {
  const spec = resolveProductVisual(name, category);
  const dim =
    size === 'sm'
      ? 'h-8 w-8 rounded-lg p-1'
      : size === 'lg'
        ? 'h-11 w-11 rounded-xl p-1.5'
        : 'h-9 w-9 rounded-xl p-1';

  return (
    <motion.div
      whileHover={{ scale: 1.08, rotate: -3 }}
      transition={{ type: 'spring', stiffness: 420, damping: 20 }}
      className={`shrink-0 flex items-center justify-center border shadow-xs ${dim}`}
      style={{
        backgroundColor: spec.bg,
        borderColor: `${spec.border}55`,
      }}
      title={name}
    >
      {spec.icon}
    </motion.div>
  );
};
