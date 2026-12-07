import { Ionicons } from '@expo/vector-icons';
import { AccountType, GroupCategory } from '../domain/types';

export type IoniconName = keyof typeof Ionicons.glyphMap;

const CATEGORY_ICONS: Record<string, IoniconName> = {
  cat_food: 'restaurant',
  cat_groceries: 'cart',
  cat_transport: 'car',
  cat_rent: 'home',
  cat_bills: 'flash',
  cat_shopping: 'bag-handle',
  cat_health: 'medkit',
  cat_entertainment: 'film',
  cat_travel: 'airplane',
  cat_education: 'book',
  cat_family: 'gift',
  cat_salary: 'briefcase',
  cat_freelance: 'laptop',
  cat_interest_in: 'trending-up',
  cat_loan: 'business',
  cat_other: 'pricetag',
};

export function getCategoryIcon(categoryId?: string, customIconName?: string): IoniconName {
  if (customIconName && customIconName in Ionicons.glyphMap) {
    return customIconName as IoniconName;
  }
  if (!categoryId) return 'pricetag';
  return CATEGORY_ICONS[categoryId] ?? 'pricetag';
}

export const CUSTOM_CATEGORY_ICONS: IoniconName[] = [
  'pricetag',
  'restaurant',
  'cafe',
  'fast-food',
  'pizza',
  'beer',
  'cart',
  'bag-handle',
  'shirt',
  'car',
  'bicycle',
  'bus',
  'train',
  'airplane',
  'home',
  'bed',
  'flash',
  'water',
  'wifi',
  'phone-portrait',
  'laptop',
  'tv',
  'game-controller',
  'musical-notes',
  'film',
  'book',
  'school',
  'briefcase',
  'medkit',
  'fitness',
  'heart',
  'paw',
  'gift',
  'sparkles',
  'wallet',
  'trending-up',
];

const ACCOUNT_ICONS: Record<AccountType, IoniconName> = {
  bank: 'business',
  cash: 'cash',
  upi_wallet: 'phone-portrait',
  credit_card: 'card',
  savings: 'wallet',
};

export function getAccountIcon(type?: AccountType): IoniconName {
  if (!type) return 'wallet';
  return ACCOUNT_ICONS[type] ?? 'wallet';
}

const GROUP_ICONS: Record<GroupCategory, IoniconName> = {
  trip: 'airplane',
  home: 'home',
  couple: 'heart',
  event: 'sparkles',
  other: 'people',
};

export function getGroupIcon(category?: GroupCategory): IoniconName {
  if (!category) return 'people';
  return GROUP_ICONS[category] ?? 'people';
}

