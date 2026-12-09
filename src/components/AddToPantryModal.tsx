import React, { useState } from 'react';
import { Flame, Sparkles } from 'lucide-react';
import { db, safeUUID } from '../db/database';
import { parseGrocerySentence } from '../engines/pantryParser';
import type { StorageLocation, SupplyCategory, SupplyItem } from '../types/models';

interface Props {
  effectiveDate: Date;
  onClose: () => void;
  onSaved: (message: string) => void;
}

const CATEGORIES: SupplyCategory[] = [
  'Meat & Eggs',
  'Dairy',
  'Vegetables',
  'Fruit',
  'Grains & Flour',
  'Oils & Spices',
  'Snacks',
  'Drinks',
  'Gym Supplements',
];

const STAPLES: {
  name: string;
  loc: StorageLocation;
  qty: number;
  unit: string;
  cat: SupplyCategory;
  cal: number;
  pro: number;
  carbs: number;
  fat: number;
  label: string;
}[] = [
  { name: 'Chicken Breast', loc: 'Fridge', qty: 1, unit: 'kg', cat: 'Meat & Eggs', cal: 229, pro: 46, carbs: 0, fat: 5, label: '1 kg • +46g P' },
  { name: 'Whole Eggs', loc: 'Fridge', qty: 12, unit: 'eggs', cat: 'Meat & Eggs', cal: 72, pro: 6, carbs: 1, fat: 5, label: '12 eggs • +6g P' },
  { name: 'Fresh Spinach', loc: 'Fridge', qty: 500, unit: 'g', cat: 'Vegetables', cal: 23, pro: 3, carbs: 4, fat: 0, label: '500 g • +3g P' },
  { name: 'Whey Protein Isolate', loc: 'Cupboard', qty: 1, unit: 'kg', cat: 'Gym Supplements', cal: 117, pro: 25, carbs: 2, fat: 1, label: '1 kg • +25g P' },
  { name: 'Basmati Rice', loc: 'Cupboard', qty: 2, unit: 'kg', cat: 'Grains & Flour', cal: 205, pro: 4, carbs: 45, fat: 0, label: '2 kg • +4g P' },
];

export const AddToPantryModal: React.FC<Props> = ({ effectiveDate, onClose, onSaved }) => {
  const [mode, setMode] = useState<'quick' | 'custom'>('quick');
  const [sentence, setSentence] = useState('');

  // Custom item fields
  const [name, setName] = useState('');
  const [loc, setLoc] = useState<StorageLocation>('Fridge');
  const [cat, setCat] = useState<SupplyCategory>('Meat & Eggs');
  const [qty, setQty] = useState(1);
  const [unit, setUnit] = useState('kg');

  const addSentenceHaul = async (text: string) => {
    const clean = text.trim();
    if (!clean) return;
    const parts = clean
      .replace(/^bought\s+/i, '')
      .split(/\s*(?:,|and)\s*/i)
      .map((s) => s.trim())
      .filter(Boolean);

    let added = 0;
    for (const part of parts) {
      const parsed = parseGrocerySentence(part);
      if (!parsed.name) continue;
      const item: SupplyItem = {
        id: safeUUID(),
        name: parsed.name,
        category: parsed.category,
        storageLocation: parsed.storageLocation,
        currentQuantity: parsed.quantity,
        totalCapacity: parsed.quantity,
        unit: parsed.unit,
        dailyUsage: parsed.quantity >= 5 ? 1 : 0.25,
        restockThreshold: Math.max(1, parsed.quantity * 0.2),
        targetMuscleFocus: 'All',
        notes: '',
        isAvailable: true,
        caloriesPerServing: parsed.caloriesPerServing,
        proteinPerServing: parsed.proteinPerServing,
        carbsPerServing: parsed.carbsPerServing,
        fatPerServing: parsed.fatPerServing,
        isTickedInShoppingList: false,
        addedDate: effectiveDate.toISOString(),
        expiryDate:
          parsed.storageLocation === 'Fridge'
            ? new Date(effectiveDate.getTime() + 6 * 86400 * 1000).toISOString()
            : undefined,
      };
      await db.supplyItems.add(item);
      added++;
    }
    if (added > 0) {
      onSaved(`Added ${added} item${added > 1 ? 's' : ''} to Pantry`);
      onClose();
    }
  };

  const addStaple = async (st: (typeof STAPLES)[number]) => {
    const item: SupplyItem = {
      id: safeUUID(),
      name: st.name,
      category: st.cat,
      storageLocation: st.loc,
      currentQuantity: st.qty,
      totalCapacity: st.qty,
      unit: st.unit,
      dailyUsage: st.qty >= 5 ? 1 : 0.25,
      restockThreshold: Math.max(1, st.qty * 0.2),
      targetMuscleFocus: 'All',
      notes: '',
      isAvailable: true,
      caloriesPerServing: st.cal,
      proteinPerServing: st.pro,
      carbsPerServing: st.carbs,
      fatPerServing: st.fat,
      isTickedInShoppingList: false,
      addedDate: effectiveDate.toISOString(),
      expiryDate:
        st.loc === 'Fridge'
          ? new Date(effectiveDate.getTime() + 6 * 86400 * 1000).toISOString()
          : undefined,
    };
    await db.supplyItems.add(item);
    onSaved(`Added ${st.name} to ${st.loc}`);
    onClose();
  };

  const saveCustom = async () => {
    const clean = name.trim();
    if (!clean) return;
    const item: SupplyItem = {
      id: safeUUID(),
      name: clean,
      category: cat,
      storageLocation: loc,
      currentQuantity: Math.max(0.1, qty),
      totalCapacity: Math.max(1, qty),
      unit: unit.trim() || 'pcs',
      dailyUsage: 1,
      restockThreshold: Math.max(1, qty * 0.2),
      targetMuscleFocus: 'All',
      notes: '',
      isAvailable: true,
      caloriesPerServing: 180,
      proteinPerServing: 20,
      carbsPerServing: 10,
      fatPerServing: 5,
      isTickedInShoppingList: false,
      addedDate: effectiveDate.toISOString(),
    };
    await db.supplyItems.add(item);
    onSaved(`Added ${clean} to ${loc}`);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="w-full max-w-md max-h-[90vh] overflow-y-auto no-scrollbar rounded-t-[32px] sm:rounded-[32px] bg-[#141416] border border-white/10 p-5 space-y-5 pb-8">
        {/* Top Sheet Header */}
        <div className="relative flex items-center justify-center pt-1">
          <button
            onClick={onClose}
            className="absolute left-0 px-4 py-1.5 rounded-full bg-white/[0.1] border border-white/10 text-xs font-bold text-white"
          >
            Cancel
          </button>
          <h3 className="text-base font-bold text-white">Add to Pantry</h3>
        </div>

        {/* Segment Switcher */}
        <div className="grid grid-cols-2 gap-1 p-1 rounded-full bg-[#242428] border border-white/[0.06]">
          <button
            onClick={() => setMode('quick')}
            className={`py-2 rounded-full text-xs font-bold transition ${
              mode === 'quick' ? 'bg-white/25 text-white' : 'text-white/70'
            }`}
          >
            Quick Add &amp; Haul
          </button>
          <button
            onClick={() => setMode('custom')}
            className={`py-2 rounded-full text-xs font-bold transition ${
              mode === 'custom' ? 'bg-white/25 text-white' : 'text-white/70'
            }`}
          >
            Custom Item
          </button>
        </div>

        {mode === 'quick' ? (
          <div className="space-y-5">
            {/* Grocery Sentence Haul */}
            <div className="space-y-2">
              <div className="text-sm font-medium text-white/55 px-1">Grocery Sentence Haul</div>
              <div className="rounded-2xl bg-[#1c1c1e] border border-white/[0.06] p-4 space-y-3">
                <div className="flex items-center gap-2 text-xs font-bold text-white">
                  <Sparkles className="w-4 h-4 text-[#6EE718]" />
                  <span>Type or paste your grocery haul</span>
                </div>

                <div className="flex gap-2">
                  <input
                    value={sentence}
                    onChange={(e) => setSentence(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') void addSentenceHaul(sentence);
                    }}
                    placeholder="e.g. bought 1 kg chicken and 6 eggs"
                    className="flex-1 px-3.5 py-2.5 rounded-xl bg-white/[0.07] border border-white/[0.06] text-xs text-white placeholder:text-white/35 focus:outline-none focus:border-[#6EE718]/40"
                  />
                  {sentence.trim() && (
                    <button
                      onClick={() => void addSentenceHaul(sentence)}
                      className="px-3.5 py-2 rounded-xl bg-[#6EE718] text-black text-xs font-black shrink-0"
                    >
                      Add
                    </button>
                  )}
                </div>

                <div className="flex gap-2 overflow-x-auto no-scrollbar">
                  {['"bought 1 kg chicken and 6 eggs"', '"2 cartons milk and 500g paneer"'].map((example) => (
                    <button
                      key={example}
                      onClick={() => void addSentenceHaul(example.replace(/"/g, ''))}
                      className="px-3 py-1 rounded-full bg-sky-500/15 text-[#38BDF8] text-[11px] font-medium whitespace-nowrap shrink-0"
                    >
                      {example}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Common Pantry Staples (1-Tap Add) */}
            <div className="space-y-2">
              <div className="text-sm font-medium text-white/55 px-1">Common Pantry Staples (1-Tap Add)</div>
              <div className="rounded-2xl bg-[#1c1c1e] border border-white/[0.06] p-3">
                <div className="flex gap-2.5 overflow-x-auto no-scrollbar">
                  {STAPLES.map((st) => (
                    <button
                      key={st.name}
                      onClick={() => void addStaple(st)}
                      className="min-w-[148px] rounded-xl bg-white/[0.05] border border-white/[0.06] p-3 text-left space-y-1.5 hover:border-[#6EE718]/35 transition shrink-0"
                    >
                      <div className="flex items-center justify-between">
                        <Flame className="w-3.5 h-3.5 text-[#6EE718] fill-[#6EE718]" />
                        <span className="text-[10px] font-semibold text-[#38BDF8]">{st.loc}</span>
                      </div>
                      <div className="text-xs font-bold text-white truncate">{st.name}</div>
                      <div className="text-[10.5px] text-white/50">{st.label}</div>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        ) : (
          <div className="space-y-3.5">
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Item name (e.g. Greek Yogurt)"
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#1c1c1e] border border-white/10 text-sm font-semibold text-white placeholder:text-white/35"
            />
            <div className="grid grid-cols-3 gap-1.5">
              {(['Fridge', 'Freezer', 'Cupboard'] as StorageLocation[]).map((l) => (
                <button
                  key={l}
                  onClick={() => setLoc(l)}
                  className={`py-2 rounded-xl text-xs font-bold ${
                    loc === l ? 'bg-[#38BDF8] text-black font-black' : 'bg-[#1c1c1e] text-white/75'
                  }`}
                >
                  {l}
                </button>
              ))}
            </div>
            <select
              value={cat}
              onChange={(e) => setCat(e.target.value as SupplyCategory)}
              className="w-full px-3 py-2.5 rounded-xl bg-[#1c1c1e] border border-white/10 text-sm font-bold text-white"
            >
              {CATEGORIES.map((c) => (
                <option key={c} value={c} className="bg-[#141416]">
                  {c}
                </option>
              ))}
            </select>
            <div className="grid grid-cols-2 gap-2.5">
              <div className="bg-[#1c1c1e] rounded-xl p-2.5 border border-white/10">
                <label className="text-[10px] text-white/50 block">Quantity</label>
                <input
                  type="number"
                  min={0.1}
                  step={0.5}
                  value={qty}
                  onChange={(e) => setQty(Math.max(0.1, Number(e.target.value) || 1))}
                  className="w-full bg-transparent text-sm font-bold text-white focus:outline-none"
                />
              </div>
              <div className="bg-[#1c1c1e] rounded-xl p-2.5 border border-white/10">
                <label className="text-[10px] text-white/50 block">Unit (kg, g, pcs)</label>
                <input
                  value={unit}
                  onChange={(e) => setUnit(e.target.value)}
                  className="w-full bg-transparent text-sm font-bold text-white focus:outline-none"
                />
              </div>
            </div>
            <button
              onClick={() => void saveCustom()}
              className="w-full py-3 rounded-2xl bg-[#6EE718] text-black font-black text-sm"
            >
              Save to Pantry
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
