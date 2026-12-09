export type MachineId = 'turn' | 'mill' | 'five';
export type Operation = { id: MachineId; key?: string; name: string; share: number; hourly: number; removal: number; setup: number; auxiliary: number };
export type EstimateInput = { stock: number; finished: number; quantity: number; complexity: number; materialFactor?: number; materialIncluded?: boolean; eur: number; usd: number; material: number; extra: number; overhead: number; operations: Operation[] };
export type Issue = { field: string; message: string };

// Comma and point are decimal marks. Reject grouping separators to avoid ambiguity.
export function parseDecimal(value: string): number {
  const s = value.trim();
  return /^\d+(?:[.,]\d+)?$/.test(s) ? Number(s.replace(',', '.')) : NaN;
}

export function calculateEstimate(input: EstimateInput) {
  const issues: Issue[] = [];
  function check(field: string, value: number, label: string, min: number, max = 1e12, exclusive = false) {
    if (!Number.isFinite(value) || (exclusive ? value <= min : value < min) || value > max)
      issues.push({ field, message: `${label}: ${exclusive ? `${min} değerinden büyük` : `${min} veya daha büyük`}, en fazla ${max.toLocaleString('tr-TR')} bir sayı girin.` });
  }
  check('stock', input.stock, 'Ham stok hacmi', 0.000001, 1e9);
  check('finished', input.finished, 'Bitmiş parça hacmi', 0.000001, 1e9);
  check('quantity', input.quantity, 'Parti adedi', 1, 1e6);
  if (Number.isFinite(input.quantity) && !Number.isInteger(input.quantity)) issues.push({ field: 'quantity', message: 'Parti adedi tam sayı olmalıdır.' });
  if (Number.isFinite(input.stock) && Number.isFinite(input.finished) && input.finished > input.stock)
    issues.push({ field: 'finished', message: 'Bitmiş parça hacmi ham stok hacminden büyük olamaz.' });
  check('complexity', input.complexity, 'Süre katsayısı', 0, 10, true);
  check('materialFactor', input.materialFactor ?? 1, 'Malzeme süre katsayısı', .05, 20);
  check('eur', input.eur, 'EUR kuru', 0.000001, 1e6);
  check('usd', input.usd, 'USD kuru', 0.000001, 1e6);
  if(input.materialIncluded!==false)check('material', input.material, 'Malzeme bedeli', 0);
  check('extra', input.extra, 'Ek maliyet', 0);
  check('overhead', input.overhead, 'Genel gider', 0, 1000);
  if (!input.operations.length) issues.push({ field: 'operations', message: 'En az bir operasyon seçin.' });
  if (new Set(input.operations.map(o => o.key || o.id)).size !== input.operations.length) issues.push({field:'operations',message:'Aynı operasyon satırı birden fazla eklenemez.'});
  for (const op of input.operations) {
    const row = op.key || op.id;
    check(`${row}.share`, op.share, `${op.name} talaş payı`, 0, 100, true);
    check(`${row}.hourly`, op.hourly, `${op.name} saat ücreti`, 0, 1e9, true);
    check(`${row}.removal`, op.removal, `${op.name} talaş kaldırma hızı`, 0.000001, 1e9);
    check(`${row}.setup`, op.setup, `${op.name} hazırlık süresi`, 0, 1e6);
    check(`${row}.auxiliary`, op.auxiliary, `${op.name} yardımcı süre`, 0, 1e6);
  }
  const shareSum = input.operations.reduce((s, o) => s + o.share, 0);
  if (input.operations.length && (!Number.isFinite(shareSum) || Math.abs(shareSum - 100) > 0.001))
    issues.push({ field: 'shares', message: 'Operasyonların talaş payı toplamı %100 olmalıdır.' });
  if (issues.length) return { issues, estimate: null };

  const removed = input.stock - input.finished;
  const rows = input.operations.map(op => {
    const volume = removed * op.share / 100;
    const cuttingMinutes = volume / op.removal * input.complexity * (input.materialFactor ?? 1);
    const minutes = cuttingMinutes + op.auxiliary;
    const runPerPart = minutes / 60 * op.hourly;
    const setupBatch = op.setup / 60 * op.hourly;
    return { ...op, volume, cuttingMinutes, minutes, runPerPart, setupBatch, batchCost: runPerPart * input.quantity + setupBatch };
  });
  const machining = rows.reduce((s, r) => s + r.runPerPart * input.quantity, 0);
  const setup = rows.reduce((s, r) => s + r.setupBatch, 0);
  const material = input.materialIncluded===false?0:input.material * input.quantity;
  const extra = input.extra * input.quantity;
  const direct = machining + setup + material + extra;
  const overhead = direct * input.overhead / 100;
  const total = direct + overhead;
  const unit = total / input.quantity;
  const minutesPerPart = rows.reduce((s, r) => s + r.minutes, 0);
  const setupMinutes = rows.reduce((s, r) => s + r.setup, 0);
  const batchHours = (minutesPerPart * input.quantity + setupMinutes) / 60;
  return { issues, estimate: { removed, removalPercent: removed / input.stock * 100, rows, machining, setup, material, extra, direct, overhead, total, unit, minutesPerPart, setupMinutes, batchHours, eur: total / input.eur, usd: total / input.usd } };
}
