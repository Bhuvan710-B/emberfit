import type { StorageLocation, SupplyCategory, SupplyItem } from '../types/models';

export interface ParsedGroceryItem {
  name: string;
  quantity: number;
  unit: string;
  category: SupplyCategory;
  storageLocation: StorageLocation;
  caloriesPerServing: number;
  proteinPerServing: number;
  carbsPerServing: number;
  fatPerServing: number;
}

export function parseGrocerySentence(raw: string): ParsedGroceryItem {
  const clean = raw.trim();
  const match = clean.match(/^(\d+(?:\.\d+)?)\s*(kg|g|ml|l|liters?|pcs|eggs|servings|scoops|tubs)?\s*(.+)$/i);
  const qty = match ? parseFloat(match[1]) : 1;
  const rawUnit = match?.[2]?.toLowerCase() ?? 'pcs';
  const rawName = (match?.[3] ?? clean).trim();
  const name = rawName.charAt(0).toUpperCase() + rawName.slice(1);
  const lower = name.toLowerCase();

  let category: SupplyCategory = 'Vegetables';
  let storageLocation: StorageLocation = 'Fridge';
  let calories = 80;
  let protein = 4;
  let carbs = 10;
  let fat = 2;

  if (/chicken|beef|fish|salmon|tuna|paneer|tofu|egg/.test(lower)) {
    category = 'Meat & Eggs';
    storageLocation = 'Fridge';
    calories = 200; protein = 30; carbs = 1; fat = 8;
  } else if (/milk|yogurt|curd|cheese|butter/.test(lower)) {
    category = 'Dairy';
    storageLocation = 'Fridge';
    calories = 130; protein = 10; carbs = 8; fat = 6;
  } else if (/apple|banana|berry|berries|avocado|orange|mango/.test(lower)) {
    category = 'Fruit';
    storageLocation = /avocado|banana/.test(lower) ? 'Cupboard' : 'Fridge';
    calories = 110; protein = 2; carbs = 20; fat = /avocado/.test(lower) ? 10 : 0;
  } else if (/rice|oats|flour|bread|pasta|quinoa/.test(lower)) {
    category = 'Grains & Flour';
    storageLocation = 'Cupboard';
    calories = 190; protein = 6; carbs = 38; fat = 2;
  } else if (/oil|olive|spice|salt|pepper|sauce/.test(lower)) {
    category = 'Oils & Spices';
    storageLocation = 'Cupboard';
    calories = 120; protein = 0; carbs = 0; fat = 14;
  } else if (/whey|creatine|protein|pre|bcaa|electrolyte/.test(lower)) {
    category = 'Gym Supplements';
    storageLocation = 'Cupboard';
    calories = 120; protein = 25; carbs = 2; fat = 1;
  }

  return {
    name,
    quantity: Math.max(0.1, qty),
    unit: rawUnit === 'tubs' ? 'servings' : rawUnit,
    category,
    storageLocation,
    caloriesPerServing: calories,
    proteinPerServing: protein,
    carbsPerServing: carbs,
    fatPerServing: fat,
  };
}

export function isLowStock(item: SupplyItem): boolean {
  return item.currentQuantity <= item.restockThreshold;
}

export function daysUntilExpiry(item: SupplyItem, now: Date = new Date()): number | null {
  if (!item.expiryDate) return null;
  const diff = new Date(item.expiryDate).getTime() - now.getTime();
  return Math.ceil(diff / (86400 * 1000));
}

export function isExpired(item: SupplyItem, now: Date = new Date()): boolean {
  const d = daysUntilExpiry(item, now);
  return d !== null && d <= 0;
}

export function isAboutToExpire(item: SupplyItem, now: Date = new Date()): boolean {
  const d = daysUntilExpiry(item, now);
  return d !== null && d > 0 && d <= 3;
}

export function expiryStatusText(item: SupplyItem, now: Date = new Date()): string | null {
  const d = daysUntilExpiry(item, now);
  if (d === null) return null;
  if (d <= 0) return 'Expired';
  if (d === 1) return 'Expires tomorrow';
  if (d <= 3) return `Fresh for ${d} days`;
  return `~${d}d`;
}

export function isInShoppingList(item: SupplyItem, now: Date = new Date()): boolean {
  return item.currentQuantity <= 0 || isLowStock(item) || isExpired(item, now) || isAboutToExpire(item, now);
}

export function formatQty(val: number): string {
  return Number.isInteger(val) ? String(val) : val.toFixed(1).replace(/\.0$/, '');
}
