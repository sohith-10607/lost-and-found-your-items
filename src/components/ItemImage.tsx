import React, { useState } from 'react';
import {
  BookOpen,
  CreditCard,
  Headphones,
  Package,
  Wallet,
} from 'lucide-react';
import type { ItemCategory } from '../types/items.ts';

interface ItemImageProps {
  src?: string;
  alt: string;
  category: ItemCategory;
  className?: string;
}

function getCategoryIcon(category: ItemCategory) {
  switch (category) {
    case 'ID Cards':
      return CreditCard;
    case 'Electronics':
      return Headphones;
    case 'Wallets':
      return Wallet;
    case 'Books':
      return BookOpen;
    default:
      return Package;
  }
}

export const ItemImage: React.FC<ItemImageProps> = ({
  src,
  alt,
  category,
  className = 'h-44 w-full',
}) => {
  const [hasError, setHasError] = useState(false);
  const Icon = getCategoryIcon(category);

  if (!src || hasError) {
    return (
      <div
        className={`${className} flex flex-col items-center justify-center bg-gradient-to-br from-slate-100 to-slate-200/80 text-slate-500 border-b border-slate-200`}
        role="img"
        aria-label={alt}
      >
        <Icon className="h-8 w-8 text-slate-400 mb-1.5" aria-hidden="true" />
        <span className="text-xs font-medium text-slate-500">{category}</span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setHasError(true)}
      className={`${className} object-cover bg-slate-100`}
    />
  );
};
