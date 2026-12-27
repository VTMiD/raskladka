import { canvas, screenToWorld, DEFAULT_HINT } from './canvas-core.js';
import { draw } from './canvas/render.js';
import { state } from './state.js';
import { setStatus } from './utils.js';
import { t } from '../i18n/i18n.js';

export function enterMeasureMode(){
  state.remnantMode = false;
  state.remnantPreview = null;
  state.rectRemnantMode = false;
  state.rectRemnantDrag = null;
  const mr = document.getElementById('btnMarkRemnant');
  if (mr) mr.classList.remove('active');
  const rr = document.getElementById('btnRectRemnant');
  if (rr) rr.classList.remove('active');

  state.measureMode = true;
  state.measurePoints = [];
  state.measurePreview = null;
  canvas.style.cursor = 'crosshair';
  const btn = document.getElementById('btnMeasure');
  if(btn) btn.classList.add('active');
  const hint = document.getElementById('canvasHint');
  if(hint) hint.textContent = t('cs.measureHint');
  setStatus(t('cs.measureModeEnter'));
  draw();
}

export function exitMeasureMode(){
  state.measureMode = false;
  state.measurePoints = [];
  state.measurePreview = null;
  canvas.style.cursor = '';
  const btn = document.getElementById('btnMeasure');
  if(btn) btn.classList.remove('active');
  const hint = document.getElementById('canvasHint');
  if(hint) hint.textContent = DEFAULT_HINT;
  setStatus('');
  draw();
}

export function handleMeasureClick(w){
  if(state.measurePoints.length === 0){
    state.measurePoints = [{ x: w.x, y: w.y }];
    state.measurePreview = null;
    setStatus(t('cs.measurePointA'));
  } else {
    const a = state.measurePoints[0];
    const b = { x: w.x, y: w.y };
    const len = Math.hypot(b.x - a.x, b.y - a.y);
    if(len > 0.01){
      state.measurements.push({ a: { ...a }, b: { ...b } });
      setStatus(t('cs.measureDone', { len: len.toFixed(1) }));
    }
    state.measurePoints = [];
    state.measurePreview = null;
  }
  draw();
}
