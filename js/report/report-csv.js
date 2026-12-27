// js/report/report-csv.js
import { state } from '../state.js';
import { downloadBlob, setStatus, todayIso } from '../utils.js';
import { t } from '../../i18n/i18n.js';

export function exportSpecToCSV() {
  if (!state.sheets || !state.sheets.length) {
    alert(t('rp.csvNestFirst'));
    return;
  }

  const headers = [
    t('rp.colSheet'), t('rp.csvColCutNo'), t('status.partDefault'), t('rp.csvColXmm'), t('rp.csvColYmm'), 
    t('rp.csvColWidthMm'), t('rp.csvColHeightMm'), t('rp.csvColArea1'), 
    t('partsTable.qtyHeader'), t('rp.csvColTotalArea')
  ];

  const rows = [];
  // ═══ МАГИЯ ДЛЯ EXCEL: указываем разделитель ═══
  rows.push('sep=;'); 
  rows.push(headers.join(';'));

  const totalParts = {};

  for (let si = 0; si < state.sheets.length; si++) {
    const sheet = state.sheets[si];
    const sortedPlaced = [...sheet.placed].sort((a, b) => (a._cutOrder || 9999) - (b._cutOrder || 9999));

    for (const pl of sortedPlaced) {
      const part = state.parts[pl.partIdx];
      if (!part) continue;

      const w = (pl.bbox[2] - pl.bbox[0]).toFixed(1);
      const h = (pl.bbox[3] - pl.bbox[1]).toFixed(1);
      const areaM2 = (part.area / 1e6).toFixed(4);
      const cutOrder = pl._cutOrder || '—';

      if (!totalParts[pl.partIdx]) totalParts[pl.partIdx] = 0;
      totalParts[pl.partIdx]++;

      rows.push([
        si + 1,
        cutOrder,
        `"${part.name}"`,
        pl.x.toFixed(1),
        pl.y.toFixed(1),
        w,
        h,
        areaM2.replace('.', ','),
        '',
        ''
      ].join(';'));
    }
  }

  rows.push('');
  rows.push([t('rp.csvSummary')].join(';'));
  rows.push([t('status.partDefault'), t('partsTable.qtyHeader'), t('rp.csvColArea1'), t('rp.csvColTotalArea')].join(';'));

  for (const partIdx in totalParts) {
    const p = state.parts[partIdx];
    if (!p) continue;
    const count = totalParts[partIdx];
    const area1 = (p.area / 1e6);
    const totalArea = (area1 * count);
    rows.push([
      `"${p.name}"`,
      count,
      area1.toFixed(4).replace('.', ','),
      totalArea.toFixed(4).replace('.', ',')
    ].join(';'));
  }

  const csvContent = rows.join('\r\n');
  
  // ═══ КОДИРОВКА WINDOWS-1251 ДЛЯ EXCEL ═══
  // Excel в РФ лучше всего понимает Windows-1251, а не UTF-8
  const blob = new Blob(['\uFEFF' + csvContent], { type: 'text/csv;charset=utf-8;' });
  const fileName = t('rp.specCsvFileName', { n: state.sheets.length, date: todayIso() });
  
  downloadBlob(blob, fileName);
  setStatus(t('rp.csvExported', { name: fileName }));
}