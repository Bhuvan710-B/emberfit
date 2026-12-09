import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { AlertTriangle, Archive, CheckCircle2, ChevronRight, Circle, Flame, Minus, Plus, Search, ShoppingCart, Sparkles, Trash2, Utensils } from 'lucide-react';
import { useAppState } from '../context/AppStateContext';
import { startOfDayKey } from '../engines/emberEngine';
import {
  expiryStatusText,
  formatQty,
  isAboutToExpire,
  isExpired,
  isInShoppingList,
  isLowStock,
  parseGrocerySentence,
} from '../engines/pantryParser';
import { db, safeUUID } from '../db/database';
import { AddToPantryModal } from '../components/AddToPantryModal';

import type { FoodLog, StorageLocation, SupplyItem } from '../types/models';

export const FuelAndStashView: React.FC<{ onAddMeal: () => void }> = ({ onAddMeal }) => {
  const { profile, foodLogs, supplies, effectiveDate, effectiveDayKey, reloadAll, showSuccess, showUndo } =
    useAppState();

  const [tab, setTab] = useState<'meals' | 'pantry'>('meals');
  const [showAddPantry, setShowAddPantry] = useState(false);
  const [showShopping, setShowShopping] = useState(false);
  const [editingMeal, setEditingMeal] = useState<FoodLog | null>(null);
  const [pantrySearch, setPantrySearch] = useState('');
  const [pantryFilter, setPantryFilter] = useState<'All' | StorageLocation | 'Low Stock' | 'Expiring'>('All');

  // Shopping Quick Add
  const [shopInput, setShopInput] = useState('');

  const todayMeals = foodLogs.filter((f) => startOfDayKey(new Date(f.timestamp)) === effectiveDayKey);
  const totalCal = todayMeals.reduce((s, f) => s + f.calories, 0);
  const totalPro = todayMeals.reduce((s, f) => s + f.proteinGrams, 0);
  const totalCarbs = todayMeals.reduce((s, f) => s + f.carbsGrams, 0);
  const totalFat = todayMeals.reduce((s, f) => s + f.fatGrams, 0);

  const calTarget = profile?.dailyCalorieTarget ?? 2950;
  const proTarget = profile?.dailyProteinTargetGrams ?? 150;
  const carbTarget = 440;
  const fatTarget = 65;

  const remCal = Math.max(0, calTarget - totalCal);
  const remPro = Math.max(0, proTarget - totalPro);
  const availablePantry = supplies.filter((s) => s.currentQuantity > 0);
  const recEgg = availablePantry.find((s) => s.name.toLowerCase().includes('egg') && s.currentQuantity >= 2);
  const recChicken = availablePantry.find((s) => s.name.toLowerCase().includes('chicken'));
  const recWhey = availablePantry.find((s) => /whey|protein/.test(s.name.toLowerCase()));

  const smartRec =
    remCal <= 50 && remPro <= 5
      ? { title: 'Daily Nutrition Goal Hit!', desc: 'Ember is fully energized. Focus on rest & hydration.', cal: 0, pro: 0, item: null as SupplyItem | null }
      : recChicken
      ? { title: 'Chicken & Rice Plate', desc: `You need ${Math.round(remPro)}g protein. 150g Chicken + 1 cup Rice from your fridge & cupboard delivers 48g protein and 420 kcal.`, cal: 420, pro: 48, item: recChicken }
      : recEgg
      ? { title: '3 Boiled Eggs & Toast', desc: 'Clean bioavailable protein from your fridge: 19g protein, 215 kcal.', cal: 215, pro: 19, item: recEgg }
      : recWhey
      ? { title: 'Whey Protein Shake', desc: 'Fast recovery scoop from your cupboard: 25g protein, 120 kcal.', cal: 120, pro: 25, item: recWhey }
      : { title: 'Chicken & Rice Plate', desc: `You need ${Math.round(remPro)}g protein. 150g Chicken + 1 cup Rice from your fridge & cupboard delivers 48g protein and 420 kcal.`, cal: 420, pro: 48, item: null as SupplyItem | null };

  const quickLogSmartRec = async () => {
    if (smartRec.item) {
      await cookAndLog(smartRec.item);
      return;
    }
    if (smartRec.cal <= 0) return;
    const meal: FoodLog = {
      id: safeUUID(),
      name: smartRec.title,
      mealType: 'Lunch',
      calories: smartRec.cal,
      proteinGrams: smartRec.pro,
      carbsGrams: 45,
      fatGrams: 8,
      timestamp: effectiveDate.toISOString(),
    };
    await db.foodLogs.add(meal);
    await reloadAll();
    showUndo(`Logged ${smartRec.title}`, async () => {
      await db.foodLogs.delete(meal.id);
    });
  };

  const shoppingItems = supplies.filter((s) => isInShoppingList(s, effectiveDate));

  const deleteMeal = async (meal: FoodLog) => {
    await db.foodLogs.delete(meal.id);
    await reloadAll();
    showUndo(`Deleted ${meal.name}`, async () => {
      await db.foodLogs.add(meal);
    });
  };

  const cookAndLog = async (item: SupplyItem) => {
    const useAmt = Math.min(item.currentQuantity, Math.max(0.1, item.dailyUsage));
    const meal: FoodLog = {
      id: safeUUID(),
      name: `${item.name} Serving`,
      mealType: 'Lunch',
      calories: item.caloriesPerServing || 180,
      proteinGrams: item.proteinPerServing || 20,
      carbsGrams: item.carbsPerServing || 10,
      fatGrams: item.fatPerServing || 5,
      timestamp: effectiveDate.toISOString(),
    };
    await db.foodLogs.add(meal);
    await db.supplyItems.update(item.id, {
      currentQuantity: Math.max(0, Number((item.currentQuantity - useAmt).toFixed(2))),
      lastUsedDate: effectiveDate.toISOString(),
    });
    await reloadAll();
    showSuccess(`Cooked & logged ${item.name} (-${formatQty(useAmt)} ${item.unit})`);
  };

  const adjustPantryQty = async (item: SupplyItem, delta: number) => {
    const step = item.dailyUsage >= 1 ? 1 : 0.25;
    const nextQty = Math.max(0, Number((item.currentQuantity + delta * step).toFixed(2)));
    await db.supplyItems.update(item.id, {
      currentQuantity: nextQty,
      lastUsedDate: delta < 0 ? effectiveDate.toISOString() : item.lastUsedDate,
    });
    await reloadAll();
  };

  const fridgeCount = supplies.filter((s) => s.storageLocation === 'Fridge').length;
  const freezerCount = supplies.filter((s) => s.storageLocation === 'Freezer').length;
  const cupboardCount = supplies.filter((s) => s.storageLocation === 'Cupboard').length;
  const lowCount = supplies.filter((s) => isLowStock(s)).length;
  const expiringCount = supplies.filter((s) => isAboutToExpire(s, effectiveDate) || isExpired(s, effectiveDate)).length;

  const addShoppingItem = async () => {
    if (!shopInput.trim()) return;
    const parsed = parseGrocerySentence(shopInput);
    const item: SupplyItem = {
      id: safeUUID(),
      name: parsed.name,
      category: parsed.category,
      storageLocation: parsed.storageLocation,
      currentQuantity: 0,
      totalCapacity: parsed.quantity,
      unit: parsed.unit,
      dailyUsage: 1,
      restockThreshold: 1,
      targetMuscleFocus: 'All',
      notes: '',
      isAvailable: false,
      caloriesPerServing: parsed.caloriesPerServing,
      proteinPerServing: parsed.proteinPerServing,
      carbsPerServing: parsed.carbsPerServing,
      fatPerServing: parsed.fatPerServing,
      isTickedInShoppingList: false,
      addedDate: effectiveDate.toISOString(),
    };
    await db.supplyItems.add(item);
    await reloadAll();
    setShopInput('');
  };

  const restockTicked = async () => {
    const ticked = shoppingItems.filter((i) => i.isTickedInShoppingList);
    for (const item of ticked) {
      const nextExpiry =
        item.storageLocation === 'Fridge'
          ? new Date(effectiveDate.getTime() + 7 * 86400 * 1000).toISOString()
          : item.storageLocation === 'Freezer'
          ? new Date(effectiveDate.getTime() + 60 * 86400 * 1000).toISOString()
          : item.expiryDate
          ? new Date(effectiveDate.getTime() + 30 * 86400 * 1000).toISOString()
          : undefined;
      await db.supplyItems.update(item.id, {
        currentQuantity: item.totalCapacity > 0 ? item.totalCapacity : 1,
        isTickedInShoppingList: false,
        expiryDate: nextExpiry,
      });
    }
    await reloadAll();
    showSuccess(`Restocked ${ticked.length} item(s) to Pantry!`);
  };

  return (
    <div className="space-y-4 pb-40">
      {/* Centered Header */}
      <div className="text-center pt-1">
        <h1 className="text-base font-bold text-white">Fuel &amp; Stash</h1>
      </div>

      {/* Pill Segment Switcher */}
      <div className="grid grid-cols-2 gap-1 p-1 rounded-full bg-white/[0.06] border border-white/10">
        {(['meals', 'pantry'] as const).map((t) => {
          const active = tab === t;
          return (
            <button
              key={t}
              onClick={() => setTab(t)}
              className="relative py-2.5 rounded-full text-xs font-bold flex items-center justify-center gap-1.5"
            >
              {active && (
                <motion.div
                  layoutId="fuelSegment"
                  transition={{ type: 'spring', stiffness: 440, damping: 32 }}
                  className="absolute inset-0 rounded-full bg-[#6EE718]"
                />
              )}
              <span className={`relative z-10 flex items-center gap-1.5 ${active ? 'text-black font-black' : 'text-white/80'}`}>
                {t === 'meals' ? (
                  <>
                    <Utensils className="w-3.5 h-3.5" /> Meals &amp; Nutrition
                  </>
                ) : (
                  <>
                    <Archive className="w-3.5 h-3.5" /> Pantry &amp; Stash
                  </>
                )}
              </span>
            </button>
          );
        })}
      </div>

      {tab === 'meals' ? (
        <div className="space-y-4">
          {/* DAILY NUTRITION Header + Log Meal Pill */}
          <div className="flex items-center justify-between pt-1">
            <div>
              <div className="text-[11px] font-bold tracking-[0.12em] uppercase text-[#6EE718]">
                DAILY NUTRITION
              </div>
              <div className="text-[22px] font-black text-white leading-tight">
                {todayMeals.length} {todayMeals.length === 1 ? 'Meal' : 'Meals'} Logged
              </div>
            </div>
            <button
              onClick={onAddMeal}
              className="px-4 py-2 rounded-full bg-[#6EE718] text-black text-xs font-black flex items-center gap-1 shadow-[0_0_24px_rgba(110,231,24,0.28)]"
            >
              <Plus className="w-3.5 h-3.5 stroke-[2.5]" /> Log Meal
            </button>
          </div>

          {/* Centered Multi-Arc Macro Ring */}
          <div className="flex justify-center py-1">
            <div className="relative w-44 h-44 rounded-full bg-[#0a0c0a] shadow-[0_0_48px_rgba(110,231,24,0.16)] flex items-center justify-center">
              <svg viewBox="0 0 160 160" className="w-full h-full -rotate-90">
                <circle
                  cx="80"
                  cy="80"
                  r="64"
                  fill="none"
                  stroke="#222426"
                  strokeWidth="13"
                />
                {/* Lime segment */}
                <circle
                  cx="80"
                  cy="80"
                  r="52"
                  fill="none"
                  stroke="#6EE718"
                  strokeWidth="12"
                  strokeLinecap="round"
                  strokeDasharray="86 260"
                  strokeDashoffset="0"
                />
                {/* Rose/Red segment */}
                <circle
                  cx="80"
                  cy="80"
                  r="52"
                  fill="none"
                  stroke="#FF3B5C"
                  strokeWidth="12"
                  strokeLinecap="round"
                  strokeDasharray="96 260"
                  strokeDashoffset="-102"
                />
                {/* Orange segment */}
                <circle
                  cx="80"
                  cy="80"
                  r="52"
                  fill="none"
                  stroke="#FB923C"
                  strokeWidth="12"
                  strokeLinecap="round"
                  strokeDasharray="106 260"
                  strokeDashoffset="-214"
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <div className="text-[32px] font-black text-white tabular-nums leading-none">
                  {totalCal.toLocaleString()}
                </div>
                <div className="text-[10px] font-bold tracking-[0.16em] text-white/55 mt-1">
                  KCAL
                </div>
              </div>
            </div>
          </div>

          {/* 4-Column Macro Summary Card */}
          <div className="rounded-3xl bg-[#111114] border border-white/10 p-4 grid grid-cols-4 gap-2">
            <div>
              <div className="text-[10px] font-bold tracking-wider uppercase text-white/75">CALORIES</div>
              <div className="text-lg font-black text-white tabular-nums mt-0.5">{totalCal}</div>
              <div className="text-[10px] text-white/45">/ {calTarget} kcal</div>
            </div>
            <div>
              <div className="text-[10px] font-bold tracking-wider uppercase text-[#FF1494]">PROTEIN</div>
              <div className="text-lg font-black text-white tabular-nums mt-0.5">{Math.round(totalPro)}g</div>
              <div className="text-[10px] text-white/45">/ {proTarget}g</div>
            </div>
            <div>
              <div className="text-[10px] font-bold tracking-wider uppercase text-[#FB923C]">CARBS</div>
              <div className="text-lg font-black text-white tabular-nums mt-0.5">{Math.round(totalCarbs)}g</div>
              <div className="text-[10px] text-white/45">/ {carbTarget}g</div>
            </div>
            <div>
              <div className="text-[10px] font-bold tracking-wider uppercase text-[#A855F7]">FATS</div>
              <div className="text-lg font-black text-white tabular-nums mt-0.5">{Math.round(totalFat)}g</div>
              <div className="text-[10px] text-white/45">/ {fatTarget}g</div>
            </div>
          </div>

          {/* WHAT SHOULD I EAT NOW? Smart Pantry Card */}
          <div className="rounded-3xl bg-[#071406] border border-[#6EE718]/30 p-4 space-y-3">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-1.5 text-[11px] font-bold tracking-[0.1em] uppercase text-[#6EE718]">
                <Sparkles className="w-3.5 h-3.5 shrink-0" />
                <span>WHAT SHOULD I EAT NOW?</span>
              </div>
              <span className="text-[11px] font-mono text-white/60 whitespace-nowrap shrink-0">
                {remCal.toLocaleString()} kcal • {Math.round(remPro)}g P left
              </span>
            </div>

            <div className="space-y-1">
              <div className="text-[17px] font-black text-white">{smartRec.title}</div>
              <p className="text-xs text-white/70 leading-relaxed">{smartRec.desc}</p>
            </div>

            {smartRec.pro > 0 && (
              <div className="flex justify-end">
                <button
                  onClick={() => void quickLogSmartRec()}
                  className="px-4 py-2 rounded-full bg-[#6EE718] text-black text-xs font-black flex items-center gap-1.5"
                >
                  <Plus className="w-3.5 h-3.5 stroke-[2.75]" /> Cook &amp; Log (+{smartRec.pro}g P)
                </button>
              </div>
            )}
          </div>

          {/* FREQUENT & RECENT MEALS Card */}
          <div className="rounded-3xl bg-[#111114] border border-white/10 p-4 space-y-2.5">
            <div>
              <div className="text-[11px] font-bold tracking-[0.12em] uppercase text-[#6EE718]">
                FREQUENT &amp; RECENT MEALS
              </div>
              <p className="text-xs text-white/55 mt-0.5">
                1-tap to re-log your regular meals without recalculating.
              </p>
            </div>

            {todayMeals.length > 0 && (
              <div className="space-y-2 pt-1">
                {todayMeals.map((m) => (
                  <div
                    key={m.id}
                    onClick={() => setEditingMeal({ ...m })}
                    className="rounded-2xl bg-white/[0.04] border border-white/[0.08] p-3 flex items-center justify-between cursor-pointer hover:border-[#6EE718]/35 transition"
                  >
                    <div>
                      <div className="text-sm font-bold text-white">{m.name}</div>
                      <div className="text-xs text-white/55">
                        {m.mealType} • {m.calories} kcal • {Math.round(m.proteinGrams)}g P
                      </div>
                    </div>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        void deleteMeal(m);
                      }}
                      className="p-2 text-white/45 hover:text-rose-400"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className="space-y-3.5">
          {/* ACTIVE PANTRY & STASH Hero Card */}
          <div className="rounded-3xl bg-[#111411] border border-[#6EE718]/25 p-4 space-y-2 shadow-[0_0_32px_rgba(110,231,24,0.08)]">
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="text-[11px] font-bold tracking-[0.12em] uppercase text-[#6EE718]">
                  ACTIVE PANTRY &amp; STASH
                </div>
                <div className="text-[21px] font-black text-white leading-tight mt-0.5">
                  {supplies.length} Items in Inventory
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  onClick={() => setShowShopping(true)}
                  aria-label="Open Smart Shopping List"
                  className="px-2.5 py-1.5 rounded-full bg-white/[0.08] border border-white/10 flex items-center gap-1.5"
                >
                  <ShoppingCart className="w-3.5 h-3.5 text-white" />
                  <span className="w-4 h-4 rounded-full bg-[#F97316] text-black text-[10px] font-black flex items-center justify-center tabular-nums">
                    {shoppingItems.length}
                  </span>
                </button>
                <button
                  onClick={() => setShowAddPantry(true)}
                  className="px-3.5 py-1.5 rounded-full bg-[#6EE718] text-black text-xs font-black flex items-center gap-1"
                >
                  <Plus className="w-3.5 h-3.5 stroke-[2.75]" /> Add Item
                </button>
              </div>
            </div>

            <div className="flex items-center gap-3 text-[11px] text-white/60 pt-0.5">
              <span>❄️ {fridgeCount} Fridge</span>
              <span>•</span>
              <span>🧊 {freezerCount} Freezer</span>
              <span>•</span>
              <span>📦 {cupboardCount} Cupboard</span>
            </div>
          </div>

          {/* Low / Expiring Smart Shopping Alert Banner */}
          <button
            onClick={() => setShowShopping(true)}
            className="w-full rounded-2xl bg-[#1f1306] border border-amber-500/35 px-4 py-3 flex items-center justify-between gap-3 text-left"
          >
            <div className="flex items-center gap-3 min-w-0">
              <AlertTriangle className="w-5 h-5 text-[#F59E0B] shrink-0" />
              <div className="min-w-0">
                <div className="text-xs font-bold text-white truncate">
                  {lowCount} {lowCount === 1 ? 'item' : 'items'} running low • {expiringCount} expiring soon
                </div>
                <div className="text-[11px] text-white/55 truncate">
                  Tap to view your Smart Shopping List
                </div>
              </div>
            </div>
            <ChevronRight className="w-4 h-4 text-white/45 shrink-0" />
          </button>

          {/* CHEF EMBER'S MEAL SUGGESTION Card */}
          <div className="rounded-3xl bg-[#16100a] border border-orange-500/30 p-4 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-[10.5px] font-bold tracking-[0.1em] uppercase text-[#F97316]">
                <Flame className="w-3.5 h-3.5 fill-[#F97316]" />
                <span>CHEF EMBER&apos;S MEAL SUGGESTION</span>
              </div>
              <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-400/25 text-emerald-400 text-[10px] font-bold">
                IN PANTRY
              </span>
            </div>

            <div>
              <div className="text-[17px] font-black text-white">
                {smartRec.title === 'Chicken & Rice Plate' ? 'Grilled Chicken & Rice Bowl' : smartRec.title}
              </div>
              <p className="text-xs text-white/65 leading-relaxed mt-1">
                {smartRec.desc}
              </p>
            </div>

            <div className="flex items-center justify-between pt-0.5 gap-2">
              <div className="text-xs font-bold">
                <span className="text-[#6EE718]">{smartRec.cal || 420} kcal</span>
                <span className="text-white/40 mx-1.5">•</span>
                <span className="text-[#38BDF8]">+{smartRec.pro || 48}g Protein</span>
              </div>
              <button
                onClick={() => void quickLogSmartRec()}
                className="px-3.5 py-1.5 rounded-full bg-[#6EE718] text-black text-xs font-black flex items-center gap-1.5 shrink-0"
              >
                <Utensils className="w-3 h-3" /> Cook &amp; Log (1-Tap)
              </button>
            </div>
          </div>

          {/* Search Pantry */}
          <div className="relative">
            <Search className="w-4 h-4 text-white/40 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              value={pantrySearch}
              onChange={(e) => setPantrySearch(e.target.value)}
              placeholder="Search pantry (chicken, eggs, rice, whey)..."
              className="w-full pl-10 pr-3.5 py-2.5 rounded-2xl bg-[#111114] border border-white/10 text-xs text-white placeholder:text-white/35 focus:outline-none focus:border-[#6EE718]/40"
            />
          </div>

          {/* Filter Pills */}
          <div className="flex gap-2 overflow-x-auto pb-0.5 no-scrollbar">
            {(['All', 'Fridge', 'Freezer', 'Cupboard', 'Low Stock', 'Expiring'] as const).map((loc) => (
              <button
                key={loc}
                onClick={() => setPantryFilter(loc)}
                className={`px-3.5 py-1.5 rounded-full text-[11px] font-bold whitespace-nowrap shrink-0 transition ${
                  pantryFilter === loc
                    ? 'bg-[#6EE718] text-black font-black'
                    : 'bg-white/[0.08] text-white/80'
                }`}
              >
                {loc}
              </button>
            ))}
          </div>

          {/* Inventory List */}
          <div className="space-y-2.5">
            {supplies
              .filter((item) => {
                const matchFilter =
                  pantryFilter === 'All'
                    ? true
                    : pantryFilter === 'Low Stock'
                    ? isLowStock(item)
                    : pantryFilter === 'Expiring'
                    ? isAboutToExpire(item, effectiveDate) || isExpired(item, effectiveDate)
                    : item.storageLocation === pantryFilter;
                const matchSearch =
                  !pantrySearch.trim() || item.name.toLowerCase().includes(pantrySearch.toLowerCase());
                return matchFilter && matchSearch;
              })
              .map((item) => {
                const expText = expiryStatusText(item, effectiveDate);
                const low = isLowStock(item);
                const locBadge =
                  item.storageLocation === 'Freezer'
                    ? '❄️ Freezer'
                    : item.storageLocation === 'Fridge'
                    ? '🧊 Fridge'
                    : '📦 Cupboard';
                return (
                  <div
                    key={item.id}
                    className="rounded-2xl bg-[#111114] border border-white/10 p-3.5 flex items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-11 h-11 rounded-xl bg-sky-500/15 border border-sky-400/20 flex items-center justify-center shrink-0">
                        <Flame className="w-4 h-4 text-[#38BDF8] fill-[#38BDF8]" />
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-black text-white truncate">{item.name}</span>
                          <span className="text-[10px] px-2 py-0.5 rounded-full bg-white/[0.08] text-white/75 font-semibold shrink-0">
                            {locBadge}
                          </span>
                        </div>
                        <div className="text-xs mt-0.5 truncate">
                          <span className={low ? 'text-amber-400 font-bold' : 'text-[#6EE718] font-bold'}>
                            {formatQty(item.currentQuantity)} {item.unit} left
                          </span>
                          {expText && (
                            <span
                              className={
                                isExpired(item, effectiveDate)
                                  ? ' text-rose-400 font-bold'
                                  : isAboutToExpire(item, effectiveDate)
                                  ? ' text-amber-300'
                                  : ' text-white/45'
                              }
                            >
                              {' '}
                              • {expText}
                            </span>
                          )}
                          {item.proteinPerServing > 0 && (
                            <span className="text-[#38BDF8] font-bold"> • {item.proteinPerServing}g P</span>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        onClick={() => void adjustPantryQty(item, -1)}
                        disabled={item.currentQuantity <= 0}
                        aria-label={`Decrease ${item.name}`}
                        className="w-7 h-7 rounded-full bg-white/[0.08] text-white/80 flex items-center justify-center disabled:opacity-35"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => void adjustPantryQty(item, 1)}
                        aria-label={`Increase ${item.name}`}
                        className="w-7 h-7 rounded-full bg-sky-500/20 text-[#38BDF8] flex items-center justify-center"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
          </div>
        </div>
      )}

      {/* Add Pantry Modal */}
      {showAddPantry && (
        <AddToPantryModal
          effectiveDate={effectiveDate}
          onClose={() => setShowAddPantry(false)}
          onSaved={async (msg) => {
            await reloadAll();
            showSuccess(msg);
          }}
        />
      )}

      {/* Edit Meal Modal */}
      {editingMeal && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="w-full max-w-md rounded-t-3xl sm:rounded-3xl bg-black border border-white/10 p-5 space-y-4">
            <div className="flex justify-between items-center">
              <button onClick={() => setEditingMeal(null)} className="text-sm text-white/60">Cancel</button>
              <h3 className="text-base font-black">Edit Meal</h3>
              <button
                onClick={async () => {
                  await db.foodLogs.put(editingMeal);
                  await reloadAll();
                  setEditingMeal(null);
                  showSuccess('Meal updated');
                }}
                className="text-sm font-black text-lime-400"
              >
                Save
              </button>
            </div>
            <input
              value={editingMeal.name}
              onChange={(e) => setEditingMeal({ ...editingMeal, name: e.target.value })}
              className="w-full px-3.5 py-2.5 rounded-xl bg-white/8 border border-white/15 text-sm font-semibold text-white"
            />
            <div className="grid grid-cols-2 gap-2.5">
              <div className="bg-white/5 rounded-xl p-2.5">
                <label className="text-[10px] text-white/50 block">Calories</label>
                <input
                  type="number"
                  value={editingMeal.calories}
                  onChange={(e) => setEditingMeal({ ...editingMeal, calories: Math.max(0, Number(e.target.value) || 0) })}
                  className="w-full bg-transparent text-sm font-bold text-white focus:outline-none"
                />
              </div>
              <div className="bg-white/5 rounded-xl p-2.5">
                <label className="text-[10px] text-white/50 block">Protein (g)</label>
                <input
                  type="number"
                  value={editingMeal.proteinGrams}
                  onChange={(e) => setEditingMeal({ ...editingMeal, proteinGrams: Math.max(0, Number(e.target.value) || 0) })}
                  className="w-full bg-transparent text-sm font-bold text-white focus:outline-none"
                />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Shopping List Modal */}
      {showShopping && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-md flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="w-full max-w-md max-h-[85vh] flex flex-col rounded-t-3xl sm:rounded-3xl bg-[#060609] border border-white/10 p-5 space-y-4">
            <div className="flex justify-between items-center">
              <h3 className="text-base font-black">Pantry Shopping List</h3>
              <button onClick={() => setShowShopping(false)} className="px-3 py-1 rounded-full bg-white/10 text-xs font-bold text-cyan-300">
                Done
              </button>
            </div>
            <div className="flex gap-2">
              <input
                value={shopInput}
                onChange={(e) => setShopInput(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && void addShoppingItem()}
                placeholder="Quick add (e.g. 2 avocados)"
                className="flex-1 px-3 py-2 rounded-xl bg-white/8 border border-white/15 text-xs text-white"
              />
              <button onClick={() => void addShoppingItem()} className="px-3.5 py-2 rounded-xl bg-cyan-400 text-black font-black text-xs">
                Add
              </button>
            </div>
            <div className="flex-1 overflow-y-auto no-scrollbar space-y-2">
              {shoppingItems.length === 0 ? (
                <div className="text-center py-8 text-xs text-white/55">Pantry is fully stocked!</div>
              ) : (
                shoppingItems.map((item) => (
                  <button
                    key={item.id}
                    onClick={async () => {
                      await db.supplyItems.update(item.id, { isTickedInShoppingList: !item.isTickedInShoppingList });
                      await reloadAll();
                    }}
                    className="w-full text-left glass-card rounded-xl p-3 flex items-center justify-between"
                  >
                    <div className="flex items-center gap-2.5">
                      {item.isTickedInShoppingList ? (
                        <CheckCircle2 className="w-5 h-5 text-lime-400" />
                      ) : (
                        <Circle className="w-5 h-5 text-white/30" />
                      )}
                      <div>
                        <div className={`text-sm font-semibold ${item.isTickedInShoppingList ? 'line-through text-white/40' : ''}`}>
                          {item.name}
                        </div>
                        <div className="text-[10px] text-white/50">{item.storageLocation}</div>
                      </div>
                    </div>
                    <span className="text-xs font-bold text-cyan-400">
                      +{formatQty(item.totalCapacity || 1)} {item.unit}
                    </span>
                  </button>
                ))
              )}
            </div>
            {shoppingItems.some((i) => i.isTickedInShoppingList) && (
              <button onClick={() => void restockTicked()} className="w-full py-3 rounded-2xl bg-lime-400 text-black font-black text-sm">
                Restock Ticked Items to Pantry
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
