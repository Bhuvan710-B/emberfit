import React, { useMemo, useState } from 'react';
import { Flame, Minus, Plus, Search, Utensils } from 'lucide-react';
import { db, safeUUID } from '../db/database';
import { formatQty } from '../engines/pantryParser';
import type { FoodLog, MealType, SupplyItem } from '../types/models';

interface Props {
  supplies: SupplyItem[];
  effectiveDate: Date;
  onClose: () => void;
  onSaved: (meal: FoodLog, undo: () => Promise<void>) => void;
}

type FoodCategory = 'Proteins' | 'Carbs & Grains' | 'Fats & Dairy' | 'Veggies & Fruit';

interface IngredientPreset {
  name: string;
  serving: string;
  kcal: number;
  pro: number;
  carbs: number;
  fat: number;
  category: FoodCategory;
}

const INGREDIENTS: IngredientPreset[] = [
  { name: 'Whey Protein Isolate', serving: '1 scoop (30g)', kcal: 117, pro: 27, carbs: 1, fat: 0, category: 'Proteins' },
  { name: 'Whey Protein (Standard)', serving: '1 scoop (32g)', kcal: 126, pro: 24, carbs: 3, fat: 2, category: 'Proteins' },
  { name: 'Micellar Casein Protein', serving: '1 scoop (32g)', kcal: 115, pro: 24, carbs: 3, fat: 1, category: 'Proteins' },
  { name: 'Plant / Pea Protein', serving: '1 scoop (33g)', kcal: 131, pro: 24, carbs: 4, fat: 2, category: 'Proteins' },
  { name: 'Chicken Breast', serving: '150g cooked', kcal: 229, pro: 46, carbs: 0, fat: 5, category: 'Proteins' },
  { name: 'Chicken Thigh', serving: '150g skinless', kcal: 252, pro: 36, carbs: 0, fat: 11, category: 'Proteins' },
  { name: 'Turkey Breast', serving: '150g roasted', kcal: 199, pro: 44, carbs: 0, fat: 2, category: 'Proteins' },
  { name: 'Whole Eggs', serving: '2 large eggs', kcal: 143, pro: 13, carbs: 1, fat: 10, category: 'Proteins' },
  { name: 'Basmati Rice', serving: '1 cup cooked', kcal: 205, pro: 4, carbs: 45, fat: 0, category: 'Carbs & Grains' },
  { name: 'Rolled Oats', serving: '60g dry', kcal: 228, pro: 8, carbs: 40, fat: 4, category: 'Carbs & Grains' },
  { name: 'Roti / Chapati', serving: '2 medium', kcal: 210, pro: 6, carbs: 42, fat: 2, category: 'Carbs & Grains' },
  { name: 'Sweet Potato', serving: '200g baked', kcal: 180, pro: 4, carbs: 41, fat: 0, category: 'Carbs & Grains' },
  { name: 'Paneer (Cottage Cheese)', serving: '100g', kcal: 265, pro: 18, carbs: 3, fat: 20, category: 'Fats & Dairy' },
  { name: 'Greek Yogurt', serving: '150g plain', kcal: 95, pro: 15, carbs: 5, fat: 1, category: 'Fats & Dairy' },
  { name: 'Ghee / Butter', serving: '1 tbsp (14g)', kcal: 120, pro: 0, carbs: 0, fat: 14, category: 'Fats & Dairy' },
  { name: 'Almonds', serving: '28g handful', kcal: 164, pro: 6, carbs: 6, fat: 14, category: 'Fats & Dairy' },
  { name: 'Fresh Spinach', serving: '100g', kcal: 23, pro: 3, carbs: 4, fat: 0, category: 'Veggies & Fruit' },
  { name: 'Broccoli Florets', serving: '150g steamed', kcal: 52, pro: 4, carbs: 10, fat: 1, category: 'Veggies & Fruit' },
  { name: 'Banana', serving: '1 medium', kcal: 105, pro: 1, carbs: 27, fat: 0, category: 'Veggies & Fruit' },
  { name: 'Avocado', serving: '1/2 fruit', kcal: 120, pro: 2, carbs: 6, fat: 11, category: 'Veggies & Fruit' },
];

interface AddedIngredient {
  id: string;
  name: string;
  kcal: number;
  pro: number;
  carbs: number;
  fat: number;
  supplyItemId?: string;
  supplyUseAmt?: number;
}

export const LogMealModal: React.FC<Props> = ({ supplies, effectiveDate, onClose, onSaved }) => {
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');
  const [mealType, setMealType] = useState<MealType>('Breakfast');
  const [mealName, setMealName] = useState('');
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState<FoodCategory>('Proteins');
  const [added, setAdded] = useState<AddedIngredient[]>([]);

  const totals = useMemo(() => {
    return added.reduce(
      (acc, i) => ({
        kcal: acc.kcal + i.kcal,
        pro: acc.pro + i.pro,
        carbs: acc.carbs + i.carbs,
        fat: acc.fat + i.fat,
      }),
      { kcal: 0, pro: 0, carbs: 0, fat: 0 }
    );
  }, [added]);

  const availableStash = supplies.filter((s) => s.currentQuantity > 0);
  const filteredIngredients = INGREDIENTS.filter((item) => {
    const matchSearch = !search.trim() || item.name.toLowerCase().includes(search.toLowerCase());
    const matchCat = search.trim() ? true : item.category === category;
    return matchSearch && matchCat;
  });

  const addFromPreset = (p: IngredientPreset) => {
    setAdded((prev) => [
      ...prev,
      { id: safeUUID(), name: p.name, kcal: p.kcal, pro: p.pro, carbs: p.carbs, fat: p.fat },
    ]);
  };

  const addFromStash = (s: SupplyItem) => {
    const useAmt = Math.min(s.currentQuantity, Math.max(0.1, s.dailyUsage));
    setAdded((prev) => [
      ...prev,
      {
        id: safeUUID(),
        name: s.name,
        kcal: s.caloriesPerServing ?? 0,
        pro: s.proteinPerServing ?? 0,
        carbs: s.carbsPerServing ?? 0,
        fat: s.fatPerServing ?? 0,
        supplyItemId: s.id,
        supplyUseAmt: useAmt,
      },
    ]);
  };

  const canSave = added.length > 0 && !saving;

  const handleSave = async () => {
    if (!canSave) return;
    setSaving(true);
    setSaveError('');
    const cleanName =
      mealName.trim() ||
      (added.length > 0 ? added.slice(0, 2).map((a) => a.name).join(' & ') : `${mealType} Meal`);

    const meal: FoodLog = {
      id: safeUUID(),
      name: cleanName,
      mealType,
      calories: Math.round(totals.kcal),
      proteinGrams: Math.round(totals.pro),
      carbsGrams: Math.round(totals.carbs),
      fatGrams: Math.round(totals.fat),
      timestamp: effectiveDate.toISOString(),
    };
    try {
      await db.transaction('rw', db.foodLogs, db.supplyItems, async () => {
        await db.foodLogs.add(meal);
        for (const ing of added) {
          if (!ing.supplyItemId || !ing.supplyUseAmt) continue;
          const current = await db.supplyItems.get(ing.supplyItemId);
          if (!current || current.currentQuantity < ing.supplyUseAmt) {
            throw new Error('Not enough stock. Remove an ingredient or update your pantry.');
          }
          await db.supplyItems.update(current.id, {
            currentQuantity: Math.max(0, Number((current.currentQuantity - ing.supplyUseAmt).toFixed(2))),
            lastUsedDate: effectiveDate.toISOString(),
          });
        }
      });
      onSaved(meal, async () => {
        await db.transaction('rw', db.foodLogs, db.supplyItems, async () => {
          if (!await db.foodLogs.get(meal.id)) return;
          for (const ing of added) {
            if (!ing.supplyItemId || !ing.supplyUseAmt) continue;
            const current = await db.supplyItems.get(ing.supplyItemId);
            if (!current) throw new Error('Restore the deleted pantry item before undoing this meal.');
            await db.supplyItems.update(current.id, {
              currentQuantity: Number((current.currentQuantity + ing.supplyUseAmt).toFixed(2)),
            });
          }
          await db.foodLogs.delete(meal.id);
        });
      });
      onClose();
    } catch (error) {
      setSaveError(error instanceof Error ? error.message : 'Could not save meal. Please try again.');
    } finally { setSaving(false); }

  };

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="w-full max-w-md max-h-[92vh] overflow-y-auto no-scrollbar rounded-t-[32px] sm:rounded-[32px] bg-[#141416] border border-white/10 p-5 space-y-4 pb-8">
        {/* Top Sheet Header */}
        <div className="flex items-center justify-between pt-0.5">
          <button
            onClick={onClose}
            className="px-4 py-1.5 rounded-full bg-white/[0.1] border border-white/10 text-xs font-bold text-white"
          >
            Cancel
          </button>
          <h3 className="text-base font-bold text-white">Log Meal &amp; Cooking</h3>
          <button
            onClick={() => void handleSave()}
            disabled={!canSave}
            className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition ${
              canSave
                ? 'bg-[#6EE718] text-black font-black'
                : 'bg-white/[0.08] border border-white/10 text-white/40'
            }`}
          >
            Save Meal
          </button>
        </div>

        {saveError && <p role="alert" className="text-sm text-rose-300">{saveError}</p>}
        <p className="text-xs text-white/50">Add ingredients to calculate and save your meal.</p>
        {/* Meal Type Pill Bar */}
        <div className="grid grid-cols-4 gap-1 p-1 rounded-full bg-[#242428] border border-white/[0.06]">
          {(['Breakfast', 'Lunch', 'Dinner', 'Snacks'] as MealType[]).map((t) => (
            <button
              key={t}
              onClick={() => setMealType(t)}
              className={`py-2 rounded-full text-xs font-bold transition ${
                mealType === t ? 'bg-white/25 text-white' : 'text-white/75'
              }`}
            >
              {t}
            </button>
          ))}
        </div>

        {/* TOTAL CALCULATED NUTRITION Card */}
        <div className="rounded-3xl bg-[#111511] border border-[#6EE718]/25 p-4 space-y-3">
          <div className="flex items-start justify-between gap-3">
            <div className="flex-1 min-w-0">
              <div className="text-[10.5px] font-bold tracking-[0.12em] uppercase text-[#6EE718]">
                TOTAL CALCULATED NUTRITION
              </div>
              <input
                value={mealName}
                onChange={(e) => setMealName(e.target.value)}
                placeholder="Meal Name (e.g. Chicken & Rice)"
                className="w-full bg-transparent text-base font-bold text-white placeholder:text-white/35 focus:outline-none mt-1"
              />
            </div>
            <div className="text-right shrink-0">
              <div className="text-2xl font-black text-white tabular-nums leading-none">{totals.kcal}</div>
              <div className="text-[11px] font-bold text-[#6EE718] mt-0.5">kcal</div>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2">
            <div className="rounded-2xl bg-[#2a1218] border border-rose-500/25 py-2.5 px-2 text-center">
              <div className="text-[10px] font-bold tracking-wider uppercase text-rose-400">PROTEIN</div>
              <div className="text-base font-black text-white tabular-nums mt-0.5">{totals.pro} g</div>
              <div className="text-[9.5px] text-white/40">4 kcal/g</div>
            </div>
            <div className="rounded-2xl bg-[#281b0f] border border-amber-500/25 py-2.5 px-2 text-center">
              <div className="text-[10px] font-bold tracking-wider uppercase text-[#FB923C]">CARBS</div>
              <div className="text-base font-black text-white tabular-nums mt-0.5">{totals.carbs} g</div>
              <div className="text-[9.5px] text-white/40">4 kcal/g</div>
            </div>
            <div className="rounded-2xl bg-[#241f0d] border border-yellow-500/25 py-2.5 px-2 text-center">
              <div className="text-[10px] font-bold tracking-wider uppercase text-yellow-400">FATS</div>
              <div className="text-base font-black text-white tabular-nums mt-0.5">{totals.fat} g</div>
              <div className="text-[9.5px] text-white/40">9 kcal/g</div>
            </div>
          </div>
        </div>

        {/* FROM YOUR STASH INVENTORY */}
        {availableStash.length > 0 && (
          <div className="space-y-2">
            <div className="flex items-center gap-1.5 text-[11px] font-bold tracking-[0.12em] uppercase text-[#38BDF8]">
              <span>FROM YOUR STASH INVENTORY</span>
            </div>
            <div className="flex gap-2.5 overflow-x-auto no-scrollbar pb-0.5">
              {availableStash.map((s) => (
                <button
                  key={s.id}
                  onClick={() => addFromStash(s)}
                  className="min-w-[195px] rounded-2xl bg-[#101c24] border border-sky-400/25 px-3 py-2.5 flex items-center gap-2.5 text-left shrink-0 hover:border-sky-400/50 transition"
                >
                  <Flame className="w-4 h-4 text-[#38BDF8] fill-[#38BDF8] shrink-0" />
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-white truncate">1 Serving {s.name}</div>
                    <div className="text-[10.5px] text-white/55 truncate">
                      {formatQty(s.currentQuantity)} {s.unit} • {s.caloriesPerServing ?? 0} kcal • {s.proteinPerServing ?? 0}g P
                    </div>
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* INGREDIENTS IN THIS MEAL */}
        <div className="space-y-2">
          <div className="text-[11px] font-bold tracking-[0.12em] uppercase text-white/75">
            INGREDIENTS IN THIS MEAL ({added.length})
          </div>
          {added.length === 0 ? (
            <div className="rounded-2xl bg-[#1c1c1e] border border-white/[0.06] p-3.5 flex items-center gap-3">
              <div className="w-9 h-9 rounded-full bg-[#6EE718]/15 border border-[#6EE718]/30 flex items-center justify-center shrink-0">
                <Utensils className="w-4 h-4 text-[#6EE718]" />
              </div>
              <div>
                <div className="text-xs font-bold text-white">No ingredients added yet</div>
                <div className="text-[11px] text-white/50">
                  Search or tap items below to calculate macros automatically.
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-1.5">
              {added.map((ing) => (
                <div
                  key={ing.id}
                  className="rounded-2xl bg-[#1c1c1e] border border-white/[0.08] px-3.5 py-2.5 flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-white truncate">{ing.name}</div>
                    <div className="text-[10.5px] text-white/50">
                      {ing.kcal} kcal • {ing.pro}g P • {ing.carbs}g C • {ing.fat}g F
                    </div>
                  </div>
                  <button
                    onClick={() => setAdded((prev) => prev.filter((x) => x.id !== ing.id))}
                    className="w-6 h-6 rounded-full bg-white/10 text-white/75 flex items-center justify-center shrink-0"
                    aria-label={`Remove ${ing.name}`}
                  >
                    <Minus className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* TAP INGREDIENTS YOU COOKED / ATE */}
        <div className="space-y-2.5">
          <div className="text-[11px] font-bold tracking-[0.12em] uppercase text-[#6EE718]">
            TAP INGREDIENTS YOU COOKED / ATE
          </div>

          <div className="relative">
            <Search className="w-4 h-4 text-white/40 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search eggs, chicken, roti, paneer, dal, rice, ghee..."
              className="w-full pl-10 pr-3.5 py-2.5 rounded-2xl bg-[#1c1c1e] border border-white/[0.08] text-xs text-white placeholder:text-white/35 focus:outline-none focus:border-[#6EE718]/40"
            />
          </div>

          <div className="flex gap-2 overflow-x-auto no-scrollbar pb-0.5">
            {(['Proteins', 'Carbs & Grains', 'Fats & Dairy', 'Veggies & Fruit'] as FoodCategory[]).map((cat) => (
              <button
                key={cat}
                onClick={() => setCategory(cat)}
                className={`px-3.5 py-1.5 rounded-full text-[11px] font-bold whitespace-nowrap shrink-0 transition ${
                  category === cat ? 'bg-[#6EE718] text-black font-black' : 'bg-[#242428] text-white/80'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            {filteredIngredients.map((item) => (
              <button
                key={item.name}
                onClick={() => addFromPreset(item)}
                className="rounded-2xl bg-[#1c1c1e] border border-white/[0.08] p-3 flex items-center gap-2.5 text-left hover:border-[#6EE718]/35 transition"
              >
                <span className="w-5 h-5 rounded-full bg-[#6EE718] text-black flex items-center justify-center shrink-0">
                  <Plus className="w-3.5 h-3.5 stroke-[2.75]" />
                </span>
                <div className="min-w-0">
                  <div className="text-xs font-bold text-white truncate">{item.name}</div>
                  <div className="text-[10px] text-white/50 truncate">
                    {item.serving} • {item.kcal} kcal
                  </div>
                </div>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
