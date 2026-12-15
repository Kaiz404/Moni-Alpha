import type { Metadata } from 'next';
import { CategoriesSection } from '@/components/settings/categories-section';

export const metadata: Metadata = { title: 'Categories | MoniCat' };

export default function CategoriesPage() {
  return <CategoriesSection />;
}
