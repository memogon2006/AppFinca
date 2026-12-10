/**
 * Servicio de historial y trazabilidad de pesajes registrados en el módulo de Báscula Rápida.
 * Identifica pesajes provenientes de Báscula Rápida tanto por marca explícita (`source: 'quick_weigh'`)
 * como por registros históricos previos (`notes` con "Pesaje rápido de báscula" o "Pesaje masivo de báscula").
 */

/**
 * Determina si un registro de pesaje fue creado desde el módulo de Báscula Rápida.
 */
export function isQuickWeighing(weighing) {
  if (!weighing) return false;
  if (weighing.source === 'quick_weigh') return true;
  const notes = String(weighing.notes || '').toLowerCase();
  return (
    notes.includes('pesaje rápido de báscula') ||
    notes.includes('pesaje rapido de bascula') ||
    notes.includes('pesaje masivo de báscula') ||
    notes.includes('pesaje masivo de bascula') ||
    notes.includes('báscula rápida') ||
    notes.includes('bascula rapida')
  );
}

/**
 * Extrae una marca de tiempo numérica (ms) para desempatar y ordenar pesajes con precisión.
 */
export function getWeighingTimestamp(weighing) {
  if (!weighing) return 0;
  if (weighing.createdAt) {
    const t = new Date(weighing.createdAt).getTime();
    if (!isNaN(t)) return t;
  }
  if (weighing.updatedAt) {
    const t = new Date(weighing.updatedAt).getTime();
    if (!isNaN(t)) return t;
  }
  // Extraer timestamp embebido en IDs generados como "w_1794082727050_eib7b"
  if (typeof weighing.id === 'string') {
    const m = weighing.id.match(/^w_(\d{10,15})/);
    if (m) {
      const parsed = Number(m[1]);
      if (!isNaN(parsed)) return parsed;
    }
  }
  if (weighing.date) {
    const d = new Date(String(weighing.date).slice(0, 10) + 'T12:00:00').getTime();
    if (!isNaN(d)) return d;
  }
  return 0;
}

/**
 * Comparador descendente (más reciente primero): primero por fecha (YYYY-MM-DD), luego por timestamp.
 */
export function compareWeighingsDesc(a, b) {
  const da = String(a?.date || '').slice(0, 10);
  const db = String(b?.date || '').slice(0, 10);
  if (db !== da) return db.localeCompare(da);
  return getWeighingTimestamp(b) - getWeighingTimestamp(a);
}

/**
 * Comparador ascendente (más antiguo primero) para calcular diferencias entre pesajes consecutivos.
 */
export function compareWeighingsAsc(a, b) {
  return compareWeighingsDesc(b, a);
}

/**
 * Construye un mapa rápido de animal por String(id) y un mapa de todos los pesajes ordenados por animal.
 */
function buildAnimalContext(cattle = [], weighings = []) {
  const cattleById = new Map();
  (cattle || []).forEach(c => {
    if (c && c.id !== undefined && c.id !== null) {
      cattleById.set(String(c.id), c);
    }
  });

  const weighingsByAnimal = new Map();
  (weighings || []).forEach(w => {
    if (!w || w.cattleId === undefined || w.cattleId === null) return;
    const key = String(w.cattleId);
    if (!weighingsByAnimal.has(key)) weighingsByAnimal.set(key, []);
    weighingsByAnimal.get(key).push(w);
  });

  weighingsByAnimal.forEach(list => list.sort(compareWeighingsAsc));
  return { cattleById, weighingsByAnimal };
}

/**
 * Calcula el peso anterior inmediato a un pesaje dado para ese mismo animal.
 */
function findPreviousWeight(weighing, animal, sortedAnimalWeighings) {
  const currentWeight = parseFloat(weighing?.weight) || 0;
  const idx = sortedAnimalWeighings.findIndex(w => w.id === weighing.id);

  // Buscar el pesaje anterior con fecha distinta o registro anterior distinto
  if (idx > 0) {
    for (let i = idx - 1; i >= 0; i--) {
      const prev = sortedAnimalWeighings[i];
      const prevW = parseFloat(prev.weight) || 0;
      if (prevW > 0) {
        return {
          previousWeight: prevW,
          previousDate: prev.date || '',
          diffKg: Number((currentWeight - prevW).toFixed(1))
        };
      }
    }
  }

  const entryW = parseFloat(animal?.entryWeight) || 0;
  if (entryW > 0) {
    return {
      previousWeight: entryW,
      previousDate: animal?.entryDate || '',
      diffKg: Number((currentWeight - entryW).toFixed(1))
    };
  }

  return {
    previousWeight: null,
    previousDate: '',
    diffKg: null
  };
}

/**
 * Devuelve TODOS los registros de pesaje provenientes de Báscula Rápida,
 * enriquecidos con los datos del animal y la diferencia de peso vs el pesaje previo.
 */
export function getQuickWeighingEntries(weighings = [], cattle = []) {
  const { cattleById, weighingsByAnimal } = buildAnimalContext(cattle, weighings);

  return (weighings || [])
    .filter(isQuickWeighing)
    .map(w => {
      const key = String(w.cattleId);
      const animal = cattleById.get(key) || null;
      const sortedAnimalWeighs = weighingsByAnimal.get(key) || [];
      const weight = parseFloat(w.weight) || 0;
      const { previousWeight, previousDate, diffKg } = findPreviousWeight(w, animal, sortedAnimalWeighs);

      return {
        id: w.id,
        cattleId: key,
        date: String(w.date || '').slice(0, 10),
        weight,
        previousWeight,
        previousDate,
        diffKg,
        notes: w.notes || 'Pesaje rápido de báscula',
        source: w.source || 'quick_weigh',
        timestamp: getWeighingTimestamp(w),
        createdAt: w.createdAt || null,
        animal,
        tagNumber: animal?.tagNumber || `ID ${key}`,
        animalName: animal?.name || '',
        batch: animal?.entryBatch || animal?.paddock || 'Sin lote',
        ironBrand: animal?.ironBrand || '',
        owner: animal?.owner || '',
        sex: animal?.sex || '',
        category: animal?.category || '',
        color: animal?.color || '',
        status: animal?.status || 'Activo',
      };
    })
    .sort(compareWeighingsDesc);
}

/**
 * Devuelve el ÚLTIMO pesaje registrado en Báscula Rápida de cada animal
 * que ha sido pesado en el módulo de Báscula Rápida (uno por bovino).
 */
export function getLatestQuickWeighingByAnimal(weighings = [], cattle = []) {
  const allEntries = getQuickWeighingEntries(weighings, cattle);
  const countByAnimal = new Map();
  const latestByAnimal = new Map();

  allEntries.forEach(entry => {
    const key = entry.cattleId;
    countByAnimal.set(key, (countByAnimal.get(key) || 0) + 1);
    if (!latestByAnimal.has(key)) {
      latestByAnimal.set(key, entry);
    }
  });

  return Array.from(latestByAnimal.values()).map(entry => ({
    ...entry,
    quickWeighCount: countByAnimal.get(entry.cattleId) || 1
  }));
}

/**
 * Agrupa los pesajes de Báscula Rápida por fecha de jornada (YYYY-MM-DD),
 * manteniendo el último peso de cada animal dentro de esa jornada para métricas limpias.
 */
export function getQuickWeighSessionsByDate(weighings = [], cattle = []) {
  const allEntries = getQuickWeighingEntries(weighings, cattle);
  const byDate = new Map();

  allEntries.forEach(entry => {
    const dateKey = entry.date || 'Sin fecha';
    if (!byDate.has(dateKey)) {
      byDate.set(dateKey, {
        date: dateKey,
        rawCount: 0,
        byAnimal: new Map(),
      });
    }
    const group = byDate.get(dateKey);
    group.rawCount += 1;
    // allEntries ya viene ordenado descendente: el primero que llega es el último registrado ese día
    if (!group.byAnimal.has(entry.cattleId)) {
      group.byAnimal.set(entry.cattleId, entry);
    }
  });

  return Array.from(byDate.values())
    .map(group => {
      const entries = Array.from(group.byAnimal.values());
      const totalBiomass = entries.reduce((sum, e) => sum + (e.weight || 0), 0);
      const avgWeight = entries.length > 0 ? totalBiomass / entries.length : 0;
      const validDiffs = entries.filter(e => e.diffKg !== null);
      const avgDiff = validDiffs.length > 0
        ? validDiffs.reduce((sum, e) => sum + e.diffKg, 0) / validDiffs.length
        : null;

      return {
        date: group.date,
        entries,
        animalCount: entries.length,
        rawCount: group.rawCount,
        totalBiomass: Math.round(totalBiomass * 10) / 10,
        avgWeight: Math.round(avgWeight * 10) / 10,
        avgDiff: avgDiff !== null ? Math.round(avgDiff * 10) / 10 : null,
      };
    })
    .sort((a, b) => String(b.date).localeCompare(String(a.date)));
}

/**
 * Resumen de los pesajes en Báscula Rápida de un bovino específico.
 */
export function getAnimalQuickWeighSummary(animal, weighings = []) {
  if (!animal) {
    return { latest: null, history: [], count: 0 };
  }
  const entries = getQuickWeighingEntries(
    (weighings || []).filter(w => String(w.cattleId) === String(animal.id)),
    [animal]
  );
  return {
    latest: entries[0] || null,
    history: entries,
    count: entries.length,
  };
}
