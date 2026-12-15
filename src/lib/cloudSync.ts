import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { auth, db, clampStr, handleFirestoreError, OperationType, toValidDocId } from '@/lib/firebase';
import type {
  AppData,
  CacaoDiagnosis,
  CacaoHarvest,
  CacaoLot,
  CacaoManagementRecord,
  CarbonRecord,
  CoffeeDiagnosis,
  CoffeeHarvest,
  EconomicRecord,
  FarmConfig,
  FarmEvent,
  RiceHarvest,
  RicePlot,
} from '@/types';

const QUERY_LIMIT = 100;

function nonNeg(value: unknown, fallback = 0): number {
  const n = Number(value);
  return Number.isFinite(n) && n >= 0 ? n : fallback;
}

function clampNum(value: unknown, min: number, max: number, fallback = min): number {
  const n = Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

function mapFarmConfig(raw: Record<string, unknown>): FarmConfig {
  const mods = (raw.modules && typeof raw.modules === 'object' ? raw.modules : {}) as Record<string, unknown>;
  return {
    farmName: typeof raw.farmName === 'string' ? raw.farmName : 'Mi Finca',
    location: typeof raw.location === 'string' ? raw.location : '',
    size: nonNeg(raw.size),
    modules: {
      coffee: typeof mods.coffee === 'boolean' ? mods.coffee : true,
      rice: typeof mods.rice === 'boolean' ? mods.rice : true,
      cacao: typeof mods.cacao === 'boolean' ? mods.cacao : true,
    },
    lastBackup: typeof raw.lastBackup === 'string' ? raw.lastBackup : null,
  };
}

async function listUserSubcollection<T>(
  uid: string,
  subcollection: string,
  mapper: (raw: Record<string, unknown>, id: string) => T
): Promise<T[]> {
  const path = `users/${uid}/${subcollection}`;
  try {
    const q = query(
      collection(db, 'users', uid, subcollection),
      where('ownerId', '==', uid),
      limit(QUERY_LIMIT)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => mapper(d.data() as Record<string, unknown>, d.id));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function loadCloudData(uid: string): Promise<AppData | null> {
  if (!auth.currentUser || auth.currentUser.uid !== uid) return null;

  const configPath = `users/${uid}/farmConfig/main`;
  let farmConfig: FarmConfig = {
    farmName: 'Mi Finca',
    location: '',
    size: 0,
    modules: { coffee: true, rice: true, cacao: true },
    lastBackup: null,
  };

  try {
    const configSnap = await getDoc(doc(db, 'users', uid, 'farmConfig', 'main'));
    if (configSnap.exists()) {
      farmConfig = mapFarmConfig(configSnap.data() as Record<string, unknown>);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, configPath);
  }

  const [
    coffeeDiagnoses,
    coffeeHarvests,
    ricePlots,
    riceHarvests,
    cacaoLots,
    cacaoHarvests,
    cacaoDiagnoses,
    cacaoManagement,
    events,
    economicRecords,
    carbonRecords,
  ] = await Promise.all([
    listUserSubcollection<CoffeeDiagnosis>(uid, 'coffeeDiagnoses', (r, id) => {
      const soil = (r.soilParams && typeof r.soilParams === 'object' ? r.soilParams : {}) as Record<string, unknown>;
      return {
        id,
        date: String(r.date ?? ''),
        result: r.result as CoffeeDiagnosis['result'],
        confidence: clampNum(r.confidence, 0, 100, 0),
        soilParams: {
          ph: Number(soil.ph ?? 5.5),
          phosphorus: Number(soil.phosphorus ?? 0),
          potassium: Number(soil.potassium ?? 0),
          organicMatter: Number(soil.organicMatter ?? 0),
        },
        recommendation: String(r.recommendation ?? ''),
        recommendationType: r.recommendationType as CoffeeDiagnosis['recommendationType'],
        notes: String(r.notes ?? ''),
      };
    }),
    listUserSubcollection<CoffeeHarvest>(uid, 'coffeeHarvests', (r, id) => ({
      id,
      lotName: String(r.lotName ?? ''),
      date: String(r.date ?? ''),
      ripeKg: nonNeg(r.ripeKg),
      totalKg: nonNeg(r.totalKg),
      quality: r.quality as CoffeeHarvest['quality'],
      notes: String(r.notes ?? ''),
    })),
    listUserSubcollection<RicePlot>(uid, 'ricePlots', (r, id) => ({
      id,
      name: String(r.name ?? ''),
      area: nonNeg(r.area),
      status: r.status as RicePlot['status'],
      rotationPhase: clampNum(r.rotationPhase, 0, 10, 1),
      soilMoisture: clampNum(r.soilMoisture, 0, 100, 50),
      moistureZones: Array.isArray(r.moistureZones) ? (r.moistureZones as { name: string; value: number }[]) : undefined,
      lastRotationDate: String(r.lastRotationDate ?? ''),
      notes: String(r.notes ?? ''),
    })),
    listUserSubcollection<RiceHarvest>(uid, 'riceHarvests', (r, id) => ({
      id,
      plotId: String(r.plotId ?? ''),
      date: String(r.date ?? ''),
      productionKg: nonNeg(r.productionKg),
      areaHarvested: nonNeg(r.areaHarvested),
      grainMoisture: nonNeg(r.grainMoisture),
      rotationPhase: Number(r.rotationPhase ?? 1),
      notes: String(r.notes ?? ''),
    })),
    listUserSubcollection<CacaoLot>(uid, 'cacaoLots', (r, id) => ({
      id,
      name: String(r.name ?? ''),
      area: nonNeg(r.area),
      trees: nonNeg(r.trees),
      variety: String(r.variety ?? ''),
      plantingYear: typeof r.plantingYear === 'number' ? r.plantingYear : null,
      notes: String(r.notes ?? ''),
    })),
    listUserSubcollection<CacaoHarvest>(uid, 'cacaoHarvests', (r, id) => ({
      id,
      lotId: String(r.lotId ?? ''),
      date: String(r.date ?? ''),
      pods: nonNeg(r.pods),
      wetKg: nonNeg(r.wetKg),
      dryKg: nonNeg(r.dryKg),
      notes: String(r.notes ?? ''),
    })),
    listUserSubcollection<CacaoDiagnosis>(uid, 'cacaoDiagnoses', (r, id) => ({
      id,
      lotId: String(r.lotId ?? ''),
      date: String(r.date ?? ''),
      result: r.result as CacaoDiagnosis['result'],
      affectedPods: nonNeg(r.affectedPods),
      notes: String(r.notes ?? ''),
    })),
    listUserSubcollection<CacaoManagementRecord>(uid, 'cacaoManagement', (r, id) => ({
      id,
      lotId: String(r.lotId ?? ''),
      date: String(r.date ?? ''),
      shadePercent: clampNum(r.shadePercent, 0, 100, 40),
      shadeAction: r.shadeAction as CacaoManagementRecord['shadeAction'],
      phytosanitaryAction: r.phytosanitaryAction as CacaoManagementRecord['phytosanitaryAction'],
      notes: String(r.notes ?? ''),
    })),
    listUserSubcollection<FarmEvent>(uid, 'events', (r, id) => ({
      id,
      date: String(r.date ?? ''),
      type: r.type as FarmEvent['type'],
      title: String(r.title ?? ''),
      description: String(r.description ?? ''),
      module: r.module as FarmEvent['module'],
      done: Boolean(r.done),
    })),
    listUserSubcollection<EconomicRecord>(uid, 'economicRecords', (r, id) => {
      const c = (r.costs && typeof r.costs === 'object' ? r.costs : {}) as Record<string, unknown>;
      return {
        id,
        module: r.module as EconomicRecord['module'],
        date: String(r.date ?? ''),
        area: nonNeg(r.area),
        productionKg: nonNeg(r.productionKg),
        pricePerKg: nonNeg(r.pricePerKg),
        costs: {
          seeds: nonNeg(c.seeds),
          fertilizer: nonNeg(c.fertilizer),
          labor: nonNeg(c.labor),
          transport: nonNeg(c.transport),
          other: nonNeg(c.other),
        },
        mermaPct: clampNum(r.mermaPct, 0, 100, 0),
        notes: String(r.notes ?? ''),
      };
    }),
    listUserSubcollection<CarbonRecord>(uid, 'carbonRecords', (r, id) => ({
      id,
      date: String(r.date ?? ''),
      area: nonNeg(r.area),
      fertilizerKg: nonNeg(r.fertilizerKg),
      fuelLiters: nonNeg(r.fuelLiters),
      fuelType: (r.fuelType as CarbonRecord['fuelType']) ?? 'diesel',
      electricityKwh: nonNeg(r.electricityKwh),
      shadeTrees: nonNeg(r.shadeTrees),
      notes: String(r.notes ?? ''),
    })),
  ]);

  return {
    farmConfig,
    coffeeDiagnoses,
    coffeeHarvests,
    ricePlots,
    riceHarvests,
    cacaoLots,
    cacaoHarvests,
    cacaoDiagnoses,
    cacaoManagement,
    events,
    economicRecords,
    carbonRecords,
  };
}

async function syncFarmConfig(uid: string, config: FarmConfig, prev?: FarmConfig): Promise<void> {
  if (prev && JSON.stringify(prev) === JSON.stringify(config)) return;
  const path = `users/${uid}/farmConfig/main`;
  const ref = doc(db, 'users', uid, 'farmConfig', 'main');
  const payload = {
    ownerId: uid,
    farmName: clampStr(config.farmName, 120) || 'Mi Finca',
    location: clampStr(config.location, 160),
    size: nonNeg(config.size),
    modules: {
      coffee: Boolean(config.modules.coffee),
      rice: Boolean(config.modules.rice),
      cacao: Boolean(config.modules.cacao),
    },
    lastBackup: config.lastBackup ? clampStr(config.lastBackup, 40) : null,
    updatedAt: serverTimestamp(),
  };

  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      const { ownerId: _omit, ...updateFields } = payload;
      void _omit;
      await updateDoc(ref, updateFields);
    } else {
      await setDoc(ref, payload);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

async function syncCollectionItems<T extends { id: string }>(
  uid: string,
  subcollection: string,
  items: T[],
  prevItems: T[],
  buildFields: (item: T, validId: string) => Record<string, unknown>,
  timestampMode: 'createdAt' | 'updatedAt'
): Promise<void> {
  const prevMap = new Map(prevItems.map((item) => [toValidDocId(item.id), item]));
  const nextIds = new Set(items.map((item) => toValidDocId(item.id)));

  for (const prev of prevItems) {
    const validId = toValidDocId(prev.id);
    if (!nextIds.has(validId)) {
      const path = `users/${uid}/${subcollection}/${validId}`;
      try {
        await deleteDoc(doc(db, 'users', uid, subcollection, validId));
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, path);
      }
    }
  }

  for (const item of items) {
    const validId = toValidDocId(item.id);
    const prev = prevMap.get(validId);
    const fields = buildFields(item, validId);
    if (prev && JSON.stringify(buildFields(prev, validId)) === JSON.stringify(fields)) {
      continue;
    }

    const path = `users/${uid}/${subcollection}/${validId}`;
    const ref = doc(db, 'users', uid, subcollection, validId);
    try {
      const snap = await getDoc(ref);
      if (snap.exists()) {
        const updateData =
          timestampMode === 'updatedAt'
            ? { ...fields, updatedAt: serverTimestamp() }
            : fields;
        await updateDoc(ref, updateData);
      } else {
        await setDoc(ref, {
          id: validId,
          ownerId: uid,
          ...fields,
          [timestampMode]: serverTimestamp(),
        });
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  }
}

export async function syncAllData(uid: string, data: AppData, prev?: AppData): Promise<void> {
  if (!auth.currentUser || auth.currentUser.uid !== uid) return;

  await Promise.all([
    syncFarmConfig(uid, data.farmConfig, prev?.farmConfig),
    syncCollectionItems(
      uid,
      'coffeeDiagnoses',
      data.coffeeDiagnoses,
      prev?.coffeeDiagnoses ?? [],
      (d) => ({
        date: clampStr(d.date, 32) || '2026-01-01',
        result: d.result,
        confidence: clampNum(d.confidence, 0, 100, 0),
        soilParams: {
          ph: Number(d.soilParams.ph) || 0,
          phosphorus: Number(d.soilParams.phosphorus) || 0,
          potassium: Number(d.soilParams.potassium) || 0,
          organicMatter: Number(d.soilParams.organicMatter) || 0,
        },
        recommendation: clampStr(d.recommendation, 2000),
        recommendationType: d.recommendationType,
        notes: clampStr(d.notes, 1000),
      }),
      'createdAt'
    ),
    syncCollectionItems(
      uid,
      'coffeeHarvests',
      data.coffeeHarvests,
      prev?.coffeeHarvests ?? [],
      (h) => ({
        lotName: clampStr(h.lotName, 120) || 'Lote',
        date: clampStr(h.date, 32) || '2026-01-01',
        ripeKg: nonNeg(h.ripeKg),
        totalKg: nonNeg(h.totalKg),
        quality: h.quality,
        notes: clampStr(h.notes, 1000),
      }),
      'createdAt'
    ),
    syncCollectionItems(
      uid,
      'ricePlots',
      data.ricePlots,
      prev?.ricePlots ?? [],
      (p) => ({
        name: clampStr(p.name, 120) || 'Lote',
        area: nonNeg(p.area),
        status: p.status,
        rotationPhase: clampNum(p.rotationPhase, 0, 10, 1),
        soilMoisture: clampNum(p.soilMoisture, 0, 100, 50),
        ...(Array.isArray(p.moistureZones)
          ? { moistureZones: p.moistureZones.slice(0, 10) }
          : {}),
        lastRotationDate: clampStr(p.lastRotationDate, 32) || '2026-01-01',
        notes: clampStr(p.notes, 1000),
      }),
      'updatedAt'
    ),
    syncCollectionItems(
      uid,
      'riceHarvests',
      data.riceHarvests,
      prev?.riceHarvests ?? [],
      (h) => ({
        plotId: toValidDocId(h.plotId),
        date: clampStr(h.date, 32) || '2026-01-01',
        productionKg: nonNeg(h.productionKg),
        areaHarvested: nonNeg(h.areaHarvested),
        grainMoisture: nonNeg(h.grainMoisture),
        rotationPhase: Number(h.rotationPhase) || 1,
        notes: clampStr(h.notes, 1000),
      }),
      'createdAt'
    ),
    syncCollectionItems(
      uid,
      'cacaoLots',
      data.cacaoLots,
      prev?.cacaoLots ?? [],
      (l) => ({
        name: clampStr(l.name, 120) || 'Lote',
        area: nonNeg(l.area),
        trees: nonNeg(l.trees),
        variety: clampStr(l.variety, 120),
        plantingYear:
          typeof l.plantingYear === 'number' && l.plantingYear >= 1900 && l.plantingYear <= 2100
            ? l.plantingYear
            : null,
        notes: clampStr(l.notes, 1000),
      }),
      'updatedAt'
    ),
    syncCollectionItems(
      uid,
      'cacaoHarvests',
      data.cacaoHarvests,
      prev?.cacaoHarvests ?? [],
      (h) => ({
        lotId: toValidDocId(h.lotId),
        date: clampStr(h.date, 32) || '2026-01-01',
        pods: nonNeg(h.pods),
        wetKg: nonNeg(h.wetKg),
        dryKg: nonNeg(h.dryKg),
        notes: clampStr(h.notes, 1000),
      }),
      'createdAt'
    ),
    syncCollectionItems(
      uid,
      'cacaoDiagnoses',
      data.cacaoDiagnoses,
      prev?.cacaoDiagnoses ?? [],
      (d) => ({
        lotId: toValidDocId(d.lotId),
        date: clampStr(d.date, 32) || '2026-01-01',
        result: d.result,
        affectedPods: nonNeg(d.affectedPods),
        notes: clampStr(d.notes, 1000),
      }),
      'createdAt'
    ),
    syncCollectionItems(
      uid,
      'cacaoManagement',
      data.cacaoManagement,
      prev?.cacaoManagement ?? [],
      (m) => ({
        lotId: toValidDocId(m.lotId),
        date: clampStr(m.date, 32) || '2026-01-01',
        shadePercent: clampNum(m.shadePercent, 0, 100, 40),
        shadeAction: m.shadeAction,
        phytosanitaryAction: m.phytosanitaryAction,
        notes: clampStr(m.notes, 1000),
      }),
      'createdAt'
    ),
    syncCollectionItems(
      uid,
      'events',
      data.events,
      prev?.events ?? [],
      (e) => ({
        date: clampStr(e.date, 32) || '2026-01-01',
        type: e.type,
        title: clampStr(e.title, 160) || 'Actividad',
        description: clampStr(e.description, 1000),
        module: e.module,
        done: Boolean(e.done),
      }),
      'updatedAt'
    ),
    syncCollectionItems(
      uid,
      'economicRecords',
      data.economicRecords,
      prev?.economicRecords ?? [],
      (r) => ({
        module: r.module,
        date: clampStr(r.date, 32) || '2026-01-01',
        area: nonNeg(r.area),
        productionKg: nonNeg(r.productionKg),
        pricePerKg: nonNeg(r.pricePerKg),
        costs: {
          seeds: nonNeg(r.costs.seeds),
          fertilizer: nonNeg(r.costs.fertilizer),
          labor: nonNeg(r.costs.labor),
          transport: nonNeg(r.costs.transport),
          other: nonNeg(r.costs.other),
        },
        mermaPct: clampNum(r.mermaPct, 0, 100, 0),
        notes: clampStr(r.notes, 1000),
      }),
      'updatedAt'
    ),
    syncCollectionItems(
      uid,
      'carbonRecords',
      data.carbonRecords,
      prev?.carbonRecords ?? [],
      (r) => ({
        date: clampStr(r.date, 32) || '2026-01-01',
        area: nonNeg(r.area),
        fertilizerKg: nonNeg(r.fertilizerKg),
        fuelLiters: nonNeg(r.fuelLiters),
        fuelType: r.fuelType,
        electricityKwh: nonNeg(r.electricityKwh),
        shadeTrees: nonNeg(r.shadeTrees),
        notes: clampStr(r.notes, 1000),
      }),
      'updatedAt'
    ),
  ]);
}
