// js/canvas-context.js
import { state } from './state.js';
import { printPartDrawing, printPartsDrawing } from './report/report.js';
import { setStatus } from './utils.js';
import { pushHistory } from './history.js';
import { openJobsModal } from './parts.js';
import { t } from '../i18n/i18n.js';
import {
  rotateSelected, mirrorSelected, removePlacedPart, duplicatePlacedPart,
  toggleFixSelected, unfixAllPlaced,
  rotateSelectedGroup, mirrorSelectedGroup, deleteSelectedGroup,
  toggleFixGroup, duplicateSelection,
} from './canvas-ops.js';

const contextMenuEl = () => document.getElementById('contextMenu');

export function hideContextMenu(){
  const el = contextMenuEl();
  if(el){ el.style.display = 'none'; el.innerHTML = ''; }
}

function buildContextMenuItem(label, handler, opts = {}){
  const el = document.createElement('div');
  el.className = 'context-menu-item'
    + (opts.danger ? ' danger' : '')
    + (opts.disabled ? ' disabled' : '');
  el.textContent = label;
  if(!opts.disabled){
    el.addEventListener('click', ev => {
      ev.stopPropagation();
      hideContextMenu();
      try { handler(); } catch(err){ console.error(err); setStatus(t('status.error', { msg: err.message })); }
    });
  }
  return el;
}

function runNestRemainder(){
  import('./fixing.js')
    .then(m => m.nestRemainder())
    .catch(err => { console.error(err); setStatus(t('status.error', { msg: err.message })); });
}

function setLayerForSelection(layerId) {
  const isGroup = !!(state.selectedParts && state.selectedParts.length > 0);
  let count = 0;
  
  if (isGroup) {
    for (const sp of state.selectedParts) {
      const pl = state.sheets[sp.sheetIdx]?.placed[sp.placedIdx];
      if (pl) { pl.layerId = layerId; count++; }
    }
  } else if (state.selectedPart) {
    const pl = state.sheets[state.selectedPart.sheetIdx]?.placed[state.selectedPart.placedIdx];
    if (pl) { pl.layerId = layerId; count++; }
  }

  if (count > 0) {
    import('./canvas/render.js').then(m => m.draw());
    pushHistory();
    const layerName = state.layers.find(l => l.id === layerId)?.name || layerId;
    setStatus(t('status.movedToLayer', { name: layerName, n: count }));
  }
}

function showLayerPicker() {
  const modal = document.createElement('div');
  modal.className = 'modal-overlay active';
  modal.style.zIndex = '2000';
  
  const sortedLayers = [...state.layers].sort((a, b) => a.order - b.order);
  
  const layerButtons = sortedLayers.map(l => `
    <button class="layer-select-btn" data-id="${l.id}" style="display:flex; align-items:center; gap:10px; width:100%; padding:10px; margin-bottom:6px; border:1px solid #ccc; background:#fff; border-radius:4px; cursor:pointer; text-align:left; transition:background .15s;">
      <span style="width:16px; height:16px; border-radius:50%; background:${l.color}; display:inline-block; border:1px solid rgba(0,0,0,0.2);"></span>
      <span style="font-size:13px; font-weight:500;">${l.name}</span>
    </button>
  `).join('');

  modal.innerHTML = `
    <div class="modal-window" style="width:300px">
      <div class="modal-header" style="background:#eaf4ff;border-bottom-color:#c9e0f5;color:#004a99">
        <span>${t('context.moveToLayerTitle')}</span>
        <button class="close-btn" id="btnCloseLayerPicker" style="color:#004a99">✕</button>
      </div>
      <div class="modal-body" style="padding:15px; max-height: 400px; overflow-y: auto;">
        ${layerButtons}
      </div>
      <div class="modal-footer">
        <button id="btnCancelLayerPicker">${t('common.cancel')}</button>
      </div>
    </div>`;

  document.body.appendChild(modal);

  modal.querySelectorAll('.layer-select-btn').forEach(btn => {
    btn.onmouseover = () => btn.style.background = '#eaf4ff';
    btn.onmouseout = () => btn.style.background = '#fff';
  });

  const close = () => modal.remove();
  
  modal.querySelector('#btnCloseLayerPicker').onclick = close;
  modal.querySelector('#btnCancelLayerPicker').onclick = close;
  modal.addEventListener('click', e => { if (e.target === modal) close(); });
  
  modal.querySelectorAll('.layer-select-btn').forEach(btn => {
    btn.onclick = () => {
      const layerId = parseInt(btn.dataset.id, 10);
      setLayerForSelection(layerId);
      close();
    };
  });
}

// ─── Уникальные детали из выделенной группы ───
function collectUniqueSelectedParts() {
  const uniqueParts = [];
  const seen = new Set();
  const sel = state.selectedParts || [];
  for (const sp of sel) {
    const sh = state.sheets[sp.sheetIdx];
    const placed = sh && sh.placed[sp.placedIdx];
    if (!placed) continue;
    const pi = placed.partIdx;
    if (seen.has(pi)) continue;
    seen.add(pi);
    const p = state.parts[pi];
    if (p) uniqueParts.push(p);
  }
  return uniqueParts;
}

export function showContextMenu(screenX, screenY, hit){
  const el = contextMenuEl();
  if(!el) return;
  el.innerHTML = '';
  el.style.display = 'block';

  const isGroup = !!(state.selectedParts && state.selectedParts.length > 1);

  if(isGroup){
    let allFixed = true;
    for(const sp of state.selectedParts){
      const pl = state.sheets[sp.sheetIdx]?.placed[sp.placedIdx];
      if(!pl || !pl._fixed){ allFixed = false; break; }
    }
    el.appendChild(buildContextMenuItem(
      allFixed
        ? t('context.unfixSelected', { n: state.selectedParts.length })
        : t('context.fixSelected', { n: state.selectedParts.length }),
      () => toggleFixGroup()
    ));
    el.appendChild(document.createElement('div')).className = 'context-menu-sep';
  } else if(hit){
    const pl = state.sheets[hit.sheetIdx]?.placed[hit.placedIdx];
    if(pl){
      const isFixed = !!pl._fixed;
      el.appendChild(buildContextMenuItem(
        isFixed ? t('context.unfixPart') : t('context.fixPart'),
        () => toggleFixSelected()
      ));
      el.appendChild(document.createElement('div')).className = 'context-menu-sep';
    }
  }

  if (isGroup || hit) {
    el.appendChild(buildContextMenuItem(
      t('context.moveToLayer'),
      () => showLayerPicker()
    ));

    el.appendChild(buildContextMenuItem(
      t('context.moveToJob'),
      () => {
        let sel = [];
        if (state.selectedParts && state.selectedParts.length) {
          sel = state.selectedParts.map(sp => ({ sheetIdx: sp.sheetIdx, placedIdx: sp.placedIdx }));
        } else if (state.selectedPart) {
          sel = [{ sheetIdx: state.selectedPart.sheetIdx, placedIdx: state.selectedPart.placedIdx }];
        }
        if (!sel.length) {
          setStatus(t('status.selectPartsFirst'));
          return;
        }
        openJobsModal();
      }
    ));

    el.appendChild(document.createElement('div')).className = 'context-menu-sep';
  }

  el.appendChild(buildContextMenuItem(t('context.unfixAll'), () => unfixAllPlaced()));
  el.appendChild(buildContextMenuItem(t('context.onRemnant'), () => runNestRemainder()));

  if(isGroup){
    el.appendChild(document.createElement('div')).className = 'context-menu-sep';
    el.appendChild(buildContextMenuItem(t('context.rotate90'), () => {
      if(rotateSelectedGroup(1)) pushHistory();
    }));
    el.appendChild(buildContextMenuItem(t('context.mirrorX'), () => {
      if(mirrorSelectedGroup('x')) pushHistory();
    }));
    el.appendChild(buildContextMenuItem(t('context.mirrorY'), () => {
      if(mirrorSelectedGroup('y')) pushHistory();
    }));
    el.appendChild(document.createElement('div')).className = 'context-menu-sep';

    const uniqueParts = collectUniqueSelectedParts();
    if (uniqueParts.length > 0) {
      el.appendChild(buildContextMenuItem(
        t('context.printSelectedDrawings', { n: uniqueParts.length }),
        () => printPartsDrawing(uniqueParts)
      ));
      el.appendChild(document.createElement('div')).className = 'context-menu-sep';
    }

    el.appendChild(buildContextMenuItem(
      t('context.duplicateSelected', { n: state.selectedParts.length }),
      () => duplicateSelection()
    ));
    el.appendChild(buildContextMenuItem(
      t('context.deleteSelected', { n: state.selectedParts.length }),
      () => deleteSelectedGroup(),
      { danger: true }
    ));
  } else if(hit){
    const pl = state.sheets[hit.sheetIdx]?.placed[hit.placedIdx];
    const isFixed = !!(pl && pl._fixed);
    el.appendChild(document.createElement('div')).className = 'context-menu-sep';
    el.appendChild(buildContextMenuItem(t('context.rotate90'), () => {
      if(rotateSelected(1)) pushHistory();
    }, { disabled: isFixed }));
    el.appendChild(buildContextMenuItem(t('context.mirrorX'), () => {
      if(mirrorSelected('x')) pushHistory();
    }, { disabled: isFixed }));
    el.appendChild(buildContextMenuItem(t('context.mirrorY'), () => {
      if(mirrorSelected('y')) pushHistory();
    }, { disabled: isFixed }));
    
    el.appendChild(document.createElement('div')).className = 'context-menu-sep';

    el.appendChild(buildContextMenuItem(t('context.setCutNumber'), () => {
      const current = pl._cutOrder || '';
      const v = prompt(t('context.setCutNumberPrompt'), current);
      if (v === null) return;
      const num = parseInt(v, 10);
      
      if (!isNaN(num) && num > 0) {
        for (const p of state.sheets[hit.sheetIdx].placed) {
          p._manualCutOrder = false;
        }
        pl._cutOrder = num;
        pl._manualCutOrder = true;
        import('./cut-order.js').then(m => {
          m.assignCutOrder(state.sheets[hit.sheetIdx]);
          import('./canvas/render.js').then(d => d.draw());
          pushHistory();
          setStatus(t('status.cutNumberAssigned', { n: num }));
        });
      }
    }));

    el.appendChild(buildContextMenuItem(t('context.printPartDrawing'), () => {
      const part = state.parts[pl.partIdx];
      if (part) printPartDrawing(part);
    }));

    el.appendChild(buildContextMenuItem(t('context.duplicatePart'), () => duplicatePlacedPart(hit.sheetIdx, hit.placedIdx)));
    el.appendChild(buildContextMenuItem(t('context.deletePart'), () => {
      if(removePlacedPart(hit.sheetIdx, hit.placedIdx)) pushHistory();
    }, { danger: true, disabled: isFixed }));
  }

  el.appendChild(document.createElement('div')).className = 'context-menu-sep';
  el.appendChild(buildContextMenuItem(t('context.close'), () => {}));

  const menuW = 280;
  const menuH = el.offsetHeight || 320;
  let x = screenX, y = screenY;
  if(x + menuW > window.innerWidth - 8)  x = window.innerWidth  - menuW - 8;
  if(y + menuH > window.innerHeight - 8) y = window.innerHeight - menuH - 8;
  el.style.left = Math.max(4, x) + 'px';
  el.style.top  = Math.max(4, y) + 'px';
}