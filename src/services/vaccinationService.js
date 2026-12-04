/**
 * Servicio centralizado de elegibilidad y trazabilidad sanitaria de vacunaciones por animal.
 * Regla clave: Una vacunación o tratamiento grupal ("Todo el Hato", "Lote", "Terneras 3-9m")
 * aplica ÚNICAMENTE a los animales que ya habían nacido o ingresado a la finca hasta la fecha
 * de la vacunación (y que aún no habían salido/muerto antes de esa fecha).
 * Crías nacidas o animales ingresados posteriormente NUNCA heredan vacunas históricas.
 */

/**
 * Normaliza una fecha (YYYY-MM-DD, ISO string o Date) a formato comparable 'YYYY-MM-DD'.
 */
export function toDateOnly(val) {
  if (!val) return '';
  if (typeof val === 'string') {
    const trimmed = val.trim();
    const match = trimmed.match(/^(\d{4}-\d{2}-\d{2})/);
    if (match) return match[1];
    const parsed = new Date(trimmed);
    if (!isNaN(parsed.getTime())) {
      const y = parsed.getFullYear();
      const m = String(parsed.getMonth() + 1).padStart(2, '0');
      const d = String(parsed.getDate()).padStart(2, '0');
      return `${y}-${m}-${d}`;
    }
    return '';
  }
  if (val instanceof Date && !isNaN(val.getTime())) {
    const y = val.getFullYear();
    const m = String(val.getMonth() + 1).padStart(2, '0');
    const d = String(val.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }
  return '';
}

/**
 * Obtiene la fecha en la que el animal comenzó a existir en la finca:
 * - Si nació en finca: birthDate (o entryDate como respaldo).
 * - Si fue comprado/trasladado/compañía: entryDate (o birthDate como respaldo).
 * - Si no tiene ninguna de las dos, usa la fecha de createdAt.
 */
export function getAnimalFarmArrivalDate(animal) {
  if (!animal) return '';
  const isBornInFarm =
    animal.entryType === 'Nacimiento' ||
    animal.origin === 'Nacido en finca' ||
    (!animal.entryDate && Boolean(animal.birthDate));

  if (isBornInFarm) {
    return toDateOnly(animal.birthDate || animal.entryDate || animal.createdAt);
  }
  return toDateOnly(animal.entryDate || animal.birthDate || animal.createdAt);
}

/**
 * Verifica si un animal estaba presente en la finca en la fecha de la vacunación.
 * - Excluye crías nacidas o animales ingresados DESPUÉS de vacDate.
 * - Si nació/ingresó el mismo día vacDate pero fue registrado después de vacCreatedAt,
 *   se excluye de vacunas grupales registradas antes de su nacimiento/ingreso.
 * - Excluye animales vendidos o muertos ANTES de vacDate.
 */
export function isAnimalEligibleOnVaccinationDate(animal, vacDateVal, vacCreatedAt = null) {
  if (!animal) return false;
  const vacDate = toDateOnly(vacDateVal);
  if (!vacDate) return true;

  const arrivalDate = getAnimalFarmArrivalDate(animal);
  if (arrivalDate) {
    // Nació o ingresó a la finca DESPUÉS de la fecha de vacunación
    if (arrivalDate > vacDate) {
      return false;
    }

    // Mismo día: si la vacuna se registró antes de que naciera/ingresara este animal
    if (arrivalDate === vacDate && animal.createdAt && vacCreatedAt) {
      const animalTs = new Date(animal.createdAt).getTime();
      const vacTs = new Date(vacCreatedAt).getTime();
      if (!isNaN(animalTs) && !isNaN(vacTs) && animalTs > vacTs) {
        return false;
      }
    }
  }

  // Si el animal ya había sido vendido o muerto ANTES de la vacunación
  if (animal.status === 'Vendido' || animal.status === 'Muerto') {
    const endDate = toDateOnly(animal.exitDate || animal.deathDate);
    if (endDate && endDate < vacDate) {
      return false;
    }
  }

  return true;
}

/**
 * Evalúa si un registro de vacunación específico corresponde a un animal dado.
 */
export function doesVaccinationApplyToAnimal(vaccination, animal) {
  if (!vaccination || !animal) return false;
  const animalIdStr = String(animal.id);
  const vacDate = toDateOnly(vaccination.date);

  // 1. Selección individual explícita
  if (vaccination.targetType === 'individual') {
    if (vaccination.cattleId != null && String(vaccination.cattleId) === animalIdStr) {
      return true;
    }
    if (Array.isArray(vaccination.selectedCattleIds)) {
      return vaccination.selectedCattleIds.some(id => String(id) === animalIdStr);
    }
    return false;
  }

  // 2. Selección múltiple explícita
  if (vaccination.targetType === 'multiple') {
    return (
      Array.isArray(vaccination.selectedCattleIds) &&
      vaccination.selectedCattleIds.some(id => String(id) === animalIdStr)
    );
  }

  // 3. Vacunaciones grupales ('all', 'batch', 'young_females'):
  //    SIEMPRE exigir que el animal ya existiera en la finca para la fecha de la vacuna
  if (!isAnimalEligibleOnVaccinationDate(animal, vacDate, vaccination.createdAt)) {
    return false;
  }

  //    Si la vacunación guardó la foto exacta de los IDs vacunados en ese momento, respetarla estrictamente
  if (Array.isArray(vaccination.selectedCattleIds) && vaccination.selectedCattleIds.length > 0) {
    return vaccination.selectedCattleIds.some(id => String(id) === animalIdStr);
  }

  //    Compatibilidad con registros históricos grupales previos sin snapshot de selectedCattleIds
  if (vaccination.targetType === 'all') {
    return true;
  }

  if (vaccination.targetType === 'batch') {
    return Boolean(
      vaccination.batchName &&
      (vaccination.batchName === animal.entryBatch || vaccination.batchName === animal.paddock)
    );
  }

  if (vaccination.targetType === 'young_females') {
    if (animal.sex !== 'Hembra') return false;
    if (animal.birthDate && vacDate) {
      const birthParts = toDateOnly(animal.birthDate).split('-');
      const vacParts = vacDate.split('-');
      if (birthParts.length === 3 && vacParts.length === 3) {
        const bDate = new Date(parseInt(birthParts[0], 10), parseInt(birthParts[1], 10) - 1, parseInt(birthParts[2], 10));
        const vDate = new Date(parseInt(vacParts[0], 10), parseInt(vacParts[1], 10) - 1, parseInt(vacParts[2], 10));
        const ageMonthsAtVac = (vDate - bDate) / (1000 * 60 * 60 * 24 * 30.4375);
        return ageMonthsAtVac >= 2 && ageMonthsAtVac <= 12;
      }
    }
    const cat = (animal.category || '').toLowerCase();
    return cat.includes('ternera') || cat.includes('novilla');
  }

  return false;
}

/**
 * Devuelve las vacunaciones aplicables a un animal, ordenadas de la más reciente a la más antigua.
 */
export function getAnimalVaccinations(animal, vaccinations = []) {
  if (!animal || !Array.isArray(vaccinations) || vaccinations.length === 0) {
    return [];
  }
  return vaccinations
    .filter(v => doesVaccinationApplyToAnimal(v, animal))
    .sort((a, b) => {
      const da = toDateOnly(a.date);
      const db = toDateOnly(b.date);
      if (db !== da) return db.localeCompare(da);
      return new Date(b.createdAt || 0) - new Date(a.createdAt || 0);
    });
}
