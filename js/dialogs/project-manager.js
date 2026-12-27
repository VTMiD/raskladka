// js/dialogs/project-manager.js
import { state } from '../state.js';
import { setStatus, isServerAvailable } from '../utils.js';
import { makeQrSvg } from '../qr-barcode.js';
import { buildDefaultFileName, getCurrentProjectName, buildProjectName, setCurrentProjectName } from '../project-io.js';
import { listProjectsFromDB, getProjectFromDB, deleteProjectFromDB } from '../storage-indexeddb.js';
import { t } from '../../i18n/i18n.js';

export async function ensureProjectSaved() {
    const projName = getCurrentProjectName();
    const isNotSaved = !projName || projName === 'Без_имени.dxfnest.json' || projName.toLowerCase().includes('без_имени');
    if (isNotSaved) {
        if (confirm(t('project.confirmNotSaved'))) {
            const btnSave = document.getElementById('btnSaveProject');
            if (btnSave) openSaveProjectDialog(btnSave);
        }
        return false;
    }
    return true;
}

export async function loadProjectFromServer(fileName, resultEl) {
    // ═══ ИНТЕРНЕТ-ВЕРСИЯ (IndexedDB) ═══
    if (!isServerAvailable()) {
        resultEl.textContent = t('project.loadingFromBrowser', { name: fileName });
        resultEl.style.color = '#555';
        try {
            const record = await getProjectFromDB(fileName);
            if (!record || !record.content) throw new Error(t('project.notFoundInBrowser'));
            
            const envelope = JSON.parse(record.content);
            if (!envelope || !envelope.state) throw new Error(t('project.invalidFormat'));

            if (envelope.state.layers && Array.isArray(envelope.state.layers)) {
                state.layers = envelope.state.layers;
            }

            await window.ProjectHooks.restore(envelope.state);
            setCurrentProjectName(fileName);

            const msg = t('project.loadedSuccess', { name: fileName });
            setStatus(msg);
            resultEl.textContent = msg;
            resultEl.style.color = '#080';

            import('../canvas.js').then(m => m.draw());
            setTimeout(() => { resultEl.textContent = t('project.openedClose'); }, 1500);
            return;
        } catch (err) {
            resultEl.textContent = t('status.error', { msg: err.message });
            resultEl.style.color = '#b00';
            return;
        }
    }

    // ═══ ЛОКАЛЬНАЯ ВЕРСИЯ (Сервер) ═══
    resultEl.textContent = t('project.searching', { name: fileName });
    resultEl.style.color = '#555';

    const variants = [
        fileName,
        fileName.replace(/\.dxfnest\.json$/i, '.json'),
        fileName.replace(/\.json$/i, ''),
        fileName.replace(/\.dxfnest\.json$/i, '') + '.dxfnest.json',
    ];
    const uniqueVariants = [...new Set(variants)];

    let lastError = null;
    for (const variant of uniqueVariants) {
        try {
            const res = await fetch('/api/find-project?name=' + encodeURIComponent(variant));
            if (res.ok) {
                const data = await res.json();
                const envelope = JSON.parse(data.content);
                if (!envelope || !envelope.state) throw new Error(t('project.invalidFormat'));

                if (envelope.state.layers && Array.isArray(envelope.state.layers)) {
                    state.layers = envelope.state.layers;
                }

                await window.ProjectHooks.restore(envelope.state);
                setCurrentProjectName(variant);

                const msg = t('project.loadedSuccess', { name: variant });
                setStatus(msg);
                resultEl.textContent = msg;
                resultEl.style.color = '#080';

                import('../canvas.js').then(m => m.draw());
                setTimeout(() => { resultEl.textContent = t('project.openedClose'); }, 1500);
                return;
            } else {
                lastError = await res.text();
            }
        } catch (err) { lastError = err.message; }
    }

    resultEl.textContent = t('project.fileNotFoundListing');
    try {
        const listRes = await fetch('/api/list-projects');
        const listData = await listRes.json();
        if (listData.ok && listData.files && listData.files.length) {
            const picked = await showProjectPickerDialog(fileName, listData.files);
            if (picked) return loadProjectFromServer(picked, resultEl);
            resultEl.textContent = t('project.notSelected');
            resultEl.style.color = '#888';
            return;
        }
    } catch (_) {}

    const msg = t('project.notFoundDetailed', { name: fileName });
    setStatus(msg);
    resultEl.textContent = msg;
    resultEl.style.color = '#b00';
}

async function showProjectPickerDialog(expectedName, availableFiles) {
    return new Promise(resolve => {
        const modal = document.createElement('div');
        modal.className = 'modal-overlay active';
        modal.innerHTML = `
        <div class="modal-window" style="width:560px; max-width:95vw">
          <div class="modal-header" style="background:#eaf4ff;border-bottom-color:#c9e0f5;color:#004a99">
            <span>${t('project.pickerTitle')}</span>
            <button class="close-btn" id="ppClose" style="color:#004a99">✕</button>
          </div>
          <div class="modal-body">
            <div class="hint" style="margin-bottom:10px">
              ${t('project.notFoundHint', { name: expectedName })}
            </div>
            <div id="ppList" style="max-height:350px; overflow-y:auto; border:1px solid #ddd; border-radius:4px; background:#fff;">
              ${availableFiles.map(f => `
                <div class="pp-item" data-name="${f.name}" style="padding:8px 12px; cursor:pointer; border-bottom:1px solid #f0f0f0; font-family:monospace; font-size:12px; transition:background .15s;">
                  ${f.name}
                </div>
              `).join('')}
            </div>
            <div class="hint" style="margin-top:10px;font-size:11px;color:#888">
              ${t('project.filesFoundFolder')}
            </div>
          </div>
          <div class="modal-footer">
            <button id="ppCancel">${t('common.cancel')}</button>
          </div>
        </div>`;
        document.body.appendChild(modal);

        const close = (result) => { modal.remove(); resolve(result); };

        modal.querySelector('#ppClose').onclick = () => close(null);
        modal.querySelector('#ppCancel').onclick = () => close(null);
        modal.addEventListener('click', e => { if (e.target === modal) close(null); });

        modal.querySelectorAll('.pp-item').forEach(item => {
            item.onmouseover = () => item.style.background = '#eaf4ff';
            item.onmouseout = () => item.style.background = '#fff';
            item.onclick = () => close(item.dataset.name);
        });
    });
}

export function openSaveProjectDialog(btnSave) {
    const defaultName = (typeof buildDefaultFileName === 'function')
        ? buildDefaultFileName()
        : `PR${new Date().toISOString().slice(0,10)}_${new Date().getHours()}${new Date().getMinutes()}.dxfnest.json`;

    let currentNum = 1;
    const match = defaultName.match(/^PR(\d+)/i);
    if (match) currentNum = parseInt(match[1], 10);

    const currentNumStr = String(currentNum).padStart(2, '0');
    const currentProject = (typeof getCurrentProjectName === 'function') ? getCurrentProjectName() : '';

    const defaultNameClean = defaultName.replace(/\.dxfnest\.json$/i, '').replace(/\.json$/i, '');

    const modal = document.createElement('div');
    modal.className = 'modal-overlay active';
    modal.innerHTML = `
    <div class="modal-window" style="width:540px; max-width:95vw">
      <div class="modal-header" style="background:#eaf4ff;border-bottom-color:#c9e0f5;color:#004a99">
        <span>${t('btn.saveProject')}</span>
        <button class="close-btn" id="spClose" style="color:#004a99">✕</button>
      </div>
      <div class="modal-body">
        <div style="display:flex; align-items:center; gap:12px; margin-bottom:15px; background:#fff8e1; padding:10px 15px; border:1px solid #f0d9a8; border-radius:6px;">
            <label style="font-weight:bold; color:#a05200; font-size:14px; margin:0;">${t('project.projectNumber')}</label>
            <input id="spNum" type="text" inputmode="numeric" value="${currentNumStr}" style="width:80px; padding:6px; border:1px solid #d4a373; border-radius:4px; font-size:16px; font-weight:bold; text-align:center; color:#a05200;">
            <span style="font-size:12px; color:#888;">${t('project.numberHint')}</span>
        </div>
        <div class="hint" style="margin-bottom:8px">${t('project.fileNameHint')}</div>
        <div style="display:flex;flex-direction:column;gap:4px">
          <input id="spName" type="text" style="width:100%;padding:8px 10px;border:1px solid #bbb;border-radius:4px;font-size:16px;font-family:monospace" autocomplete="off" spellcheck="false">
        </div>
        <div style="margin-top:8px; display:flex; gap:8px; flex-wrap:wrap;">
          ${currentProject ? (() => {
            let currClean = currentProject.replace(/\.dxfnest\.json$/i, '');
            const cm = currClean.match(/^(PR\d+)(D\d+)(Sm\d+)(L\d+)?(T[\d.]+)?(Dt\d+)?$/i);
            if (cm) currClean = [cm[1], cm[2], cm[3], cm[4], cm[5], cm[6]].filter(Boolean).join(' ');
            return `<button id="spCurrent" class="small" style="padding:4px 10px; font-size:12px;">${t('project.currentBtn', { name: currClean })}</button>`;
          })() : ''}
          <button id="spNext" class="small" style="padding:4px 10px; font-size:12px;">${t('project.nextNumberBtn')}</button>
        </div>
      </div>
      <div class="modal-footer">
        <button id="spSave" class="primary">${t('project.saveBtn')}</button>
        <button id="spCancel">${t('common.cancel')}</button>
      </div>
    </div>`;
    document.body.appendChild(modal);

    const inpName = modal.querySelector('#spName');
    const inpNum = modal.querySelector('#spNum');
    
    const applyDisplayFormat = (str) => {
        const m = str.match(/^(PR\d+)(D\d+)(Sm\d+)(L\d+)?(T[\d.]+)?(Dt\d+)?$/i);
        if (m) {
            return [m[1], m[2], m[3], m[4], m[5], m[6]].filter(Boolean).join(' ');
        }
        return str;
    };

    inpName.value = applyDisplayFormat(defaultNameClean);
    setTimeout(() => { inpName.focus(); inpName.select(); }, 0);

    inpNum.addEventListener('input', () => {
        let n = parseInt(inpNum.value, 10);
        if (isNaN(n) || n < 1) n = 1;
        inpNum.value = String(n).padStart(2, '0');
        if (typeof buildProjectName === 'function') {
            let newName = buildProjectName(n);
            newName = newName.replace(/\.dxfnest\.json$/i, '').replace(/\.json$/i, '');
            inpName.value = applyDisplayFormat(newName);
        }
    });

    const close = () => modal.remove();
    modal.querySelector('#spClose').onclick = close;
    modal.querySelector('#spCancel').onclick = close;
    modal.addEventListener('click', e => { if (e.target === modal) close(); });

    modal.querySelector('#spSave').onclick = () => {
        let raw = inpName.value.trim();
        if (!raw) { inpName.focus(); return; }
        
        raw = raw.replace(/\s+/g, '');
        
        if (!raw.toLowerCase().endsWith('.json')) {
            raw += '.dxfnest.json';
        }
        
        window.__projectSaveName = raw;
        close();
        btnSave.click();
    };
}

export async function openProjectPicker() {
  // ═══ ИНТЕРНЕТ-ВЕРСИЯ (IndexedDB) ═══
  if (!isServerAvailable()) {
    const modal = document.createElement('div');
    modal.className = 'modal-overlay active';
    modal.innerHTML = `
      <div class="modal-window" style="width:650px; max-width:95vw;">
        <div class="modal-header" style="background:#eaf4ff;border-bottom-color:#c9e0f5;color:#004a99">
          <span>${t('project.pickerTitleBrowser')}</span>
          <button class="close-btn" id="ppClose" style="color:#004a99">✕</button>
        </div>
        <div class="modal-body" style="padding: 0;">
          <div style="padding: 10px 15px; background: #f9f9f9; border-bottom: 1px solid #ddd; display:flex; flex-direction:column; gap:6px;">
            <input type="text" id="ppSearchName" placeholder="${t('project.searchPlaceholder')}" style="width:100%; padding:8px 10px; border:1px solid #bbb; border-radius:4px; font-size:14px; box-sizing:border-box;">
          </div>
          <div id="ppList" style="max-height: 400px; overflow-y: auto;">
            <div style="padding:20px; text-align:center; color:#888;">${t('project.loading')}</div>
          </div>
        </div>
        <div class="modal-footer" style="justify-content:space-between;">
          <button id="ppLoadFromDisk" style="background:#eaf4ff; border:1px solid #4a90d9; color:#004a99; font-weight:bold;">${t('project.loadFromDisk')}</button>
          <button id="ppCancel">${t('common.cancel')}</button>
        </div>
      </div>
    `;
    document.body.appendChild(modal);

    const close = () => modal.remove();
    modal.querySelector('#ppClose').onclick = close;
    modal.querySelector('#ppCancel').onclick = close;
    modal.addEventListener('click', e => { if (e.target === modal) close(); });
        // ═══ ДОБАВЛЯЕМ ЗАГРУЗКУ С ДИСКА ═══
    const btnLoadDisk = modal.querySelector('#ppLoadFromDisk');
    if (btnLoadDisk) {
      btnLoadDisk.onclick = () => {
        close();
        // Создаём скрытый input для выбора файла
        const input = document.createElement('input');
        input.type = 'file';
        input.accept = '.json,.dxfnest,.dxfnest.json';
        input.onchange = async (e) => {
          const file = e.target.files?.[0];
          if (!file) return;

          const dummyEl = document.createElement('div');
          dummyEl.style.display = 'none';
          document.body.appendChild(dummyEl);

          // Временно имитируем, что файл пришёл из IndexedDB, 
          // чтобы использовать существующую логику загрузки
          const reader = new FileReader();
          reader.onload = async (ev) => {
            const content = ev.target.result;
            try {
              const envelope = JSON.parse(content);
              if (!envelope || !envelope.state) throw new Error(t('project.invalidFormatShort'));

              if (envelope.state.layers && Array.isArray(envelope.state.layers)) {
                state.layers = envelope.state.layers;
              }
              await window.ProjectHooks.restore(envelope.state);
              setCurrentProjectName(file.name);
              setStatus(t('project.loadedFromFile', { name: file.name }));
              import('../canvas.js').then(m => m.draw());
            } catch (err) {
              alert(t('project.loadError', { msg: err.message }));
            } finally {
              dummyEl.remove();
            }
          };
          reader.readAsText(file);
        };
        input.click();
      };
    }

    const files = await listProjectsFromDB();
    const listEl = modal.querySelector('#ppList');

    if (!files.length) {
      listEl.innerHTML = '<div style="padding:20px; text-align:center; color:#888;">' + t('project.noSavedInBrowser') + '</div>';
      return;
    }

    const listHtml = files.map((f, idx) => {
      let cleanName = f.name.replace(/\.dxfnest\.json$/i, '').replace(/\.json$/i, '');
      if (!cleanName.includes(' ')) {
        const m = cleanName.match(/^(PR\d+)(D\d+)(Sm\d+)(L\d+)?(T[\d.]+)?(Dt\d+)?$/i);
        if (m) cleanName = [m[1], m[2], m[3], m[4], m[5], m[6]].filter(Boolean).join(' ');
      }
      
      const d = new Date(f.mtime);
      const dateStr = `${String(d.getDate()).padStart(2, '0')}.${String(d.getMonth() + 1).padStart(2, '0')}.${d.getFullYear()} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;

      return `
        <div class="project-item" data-name="${f.name}" data-date="${dateStr}" style="display:flex; justify-content:space-between; align-items:center; padding:10px 15px; border-bottom:1px solid #eee; cursor:pointer; transition: background 0.15s;">
          <div>
            <div class="project-title" style="font-weight:bold; color:#004a99; font-family:monospace; font-size:14px;">${cleanName}</div>
            <div class="project-details" style="font-size:11px; color:#888;">${dateStr}</div>
          </div>
          <div style="display:flex; gap:8px; align-items:center;">
            <button class="btn-delete-project small danger" style="background:#fdecec; color:#b00; border-color:#f0b8b8; border-radius:4px; cursor:pointer; padding:4px 8px;">🗑</button>
            <button class="small primary" style="background:#eaf4ff; color:#004a99; border-color:#4a90d9; pointer-events:none;">${t('project.openBtn')}</button>
          </div>
        </div>
      `;
    }).join('');

    listEl.innerHTML = listHtml;

    modal.querySelectorAll('.project-item').forEach(item => {
      item.onmouseover = () => item.style.background = '#eaf4ff';
      item.onmouseout = () => item.style.background = '#fff';
      
      const btnDel = item.querySelector('.btn-delete-project');
      if (btnDel) {
        btnDel.onclick = async (e) => {
          e.stopPropagation();
          const fileName = item.dataset.name;
          if (!confirm(t('project.deleteConfirm', { name: fileName }))) return;
          await deleteProjectFromDB(fileName);
          item.remove();
        };
      }
      
      item.onclick = async (e) => {
        if (e.target.closest('.btn-delete-project')) return;
        const fileName = item.dataset.name;
        close();
        setStatus(t('project.loadingStatus', { name: fileName }));
        const dummyEl = document.createElement('div');
        dummyEl.style.display = 'none';
        document.body.appendChild(dummyEl);
        await loadProjectFromServer(fileName, dummyEl);
        dummyEl.remove();
      };
    });

    const searchInput = modal.querySelector('#ppSearchName');
    searchInput.oninput = (e) => {
      const q = e.target.value.toLowerCase().trim();
      modal.querySelectorAll('.project-item').forEach(item => {
        const title = item.querySelector('.project-title').textContent.toLowerCase();
        item.style.display = title.includes(q) ? 'flex' : 'none';
      });
    };
    return;
  }

  // ═══ ЛОКАЛЬНАЯ ВЕРСИЯ (Сервер) ═══
  const loadingModal = document.createElement('div');
  loadingModal.className = 'modal-overlay active';
  loadingModal.innerHTML = `
    <div class="modal-window" style="width:500px; text-align:center; padding: 20px;">
      <div class="spinner" style="margin: 0 auto 10px;"></div>
      <div>${t('project.loadingList')}</div>
    </div>`;
  document.body.appendChild(loadingModal);

  try {
    const res = await fetch('/api/list-projects');
    const data = await res.json();
    loadingModal.remove();

    if (!data.ok || !data.files || !data.files.length) {
      alert(t('project.noSavedFiles'));
      return;
    }

    const files = data.files;
    const modal = document.createElement('div');
    modal.className = 'modal-overlay active';
    
    const listHtml = files.map((f, idx) => {
      let cleanName = f.name.replace(/\.dxfnest\.json$/i, '').replace(/\.json$/i, '');
      if (!cleanName.includes(' ')) {
        const m = cleanName.match(/^(PR\d+)(D\d+)(Sm\d+)(L\d+)?(T[\d.]+)?(Dt\d+)?$/i);
        if (m) cleanName = [m[1], m[2], m[3], m[4], m[5], m[6]].filter(Boolean).join(' ');
      }
      
      const d = new Date(f.mtime);
      const dateStr = `${String(d.getDate()).padStart(2, '0')}.${String(d.getMonth() + 1).padStart(2, '0')}.${d.getFullYear()} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;

      return `
        <div class="project-item" data-name="${f.name}" data-date="${dateStr}" style="display:flex; justify-content:space-between; align-items:center; padding:10px 15px; border-bottom:1px solid #eee; cursor:pointer; transition: background 0.15s;">
          <div>
            <div class="project-title" style="font-weight:bold; color:#004a99; font-family:monospace; font-size:14px;">${cleanName}</div>
            <div class="project-details" style="font-size:11px; color:#888;">${dateStr}</div>
          </div>
          <button class="small primary" style="background:#eaf4ff; color:#004a99; border-color:#4a90d9; pointer-events:none;">${t('project.openBtn')}</button>
        </div>
      `;
    }).join('');

    modal.innerHTML = `
      <div class="modal-window" style="width:650px; max-width:95vw;">
        <div class="modal-header" style="background:#eaf4ff;border-bottom-color:#c9e0f5;color:#004a99">
          <span>${t('project.pickerTitleDisk')}</span>
          <button class="close-btn" id="ppClose" style="color:#004a99">✕</button>
        </div>
        <div class="modal-body" style="padding: 0;">
          <div style="padding: 10px 15px; background: #f9f9f9; border-bottom: 1px solid #ddd; display:flex; flex-direction:column; gap:6px;">
            <input type="text" id="ppSearchName" placeholder="${t('project.searchPlaceholder')}" style="width:100%; padding:8px 10px; border:1px solid #bbb; border-radius:4px; font-size:14px; box-sizing:border-box;">
          </div>
          <div id="ppList" style="max-height: 400px; overflow-y: auto;">
            ${listHtml}
          </div>
        </div>
        <div class="modal-footer">
          <button id="ppCancel">${t('common.cancel')}</button>
        </div>
      </div>
    `;
    document.body.appendChild(modal);

    const close = () => modal.remove();
    modal.querySelector('#ppClose').onclick = close;
    modal.querySelector('#ppCancel').onclick = close;
    modal.addEventListener('click', e => { if (e.target === modal) close(); });

    modal.querySelectorAll('.project-item').forEach(item => {
      item.onmouseover = () => item.style.background = '#eaf4ff';
      item.onmouseout = () => item.style.background = '#fff';
      
      item.onclick = async () => {
        const fileName = item.dataset.name;
        close();
        setStatus(t('project.loadingStatus', { name: fileName }));
        const dummyEl = document.createElement('div');
        dummyEl.style.display = 'none';
        document.body.appendChild(dummyEl);
        await loadProjectFromServer(fileName, dummyEl);
        dummyEl.remove();
      };
    });

    const searchInput = modal.querySelector('#ppSearchName');
    searchInput.oninput = (e) => {
      const q = e.target.value.toLowerCase().trim();
      modal.querySelectorAll('.project-item').forEach(item => {
        const title = item.querySelector('.project-title').textContent.toLowerCase();
        item.style.display = title.includes(q) ? 'flex' : 'none';
      });
    };

  } catch (err) {
    if (loadingModal.parentNode) loadingModal.remove();
    alert(t('project.loadListError', { msg: err.message }));
  }
}

// ═══════════════════════════════════════════════════════════════
// ГЕНЕРАЦИЯ И ПОКАЗ QR-КОДА (ВОССТАНОВЛЕНО)
// ═══════════════════════════════════════════════════════════════
export function generateProjectQr(projectName) {
    const qrSvg = makeQrSvg(`PROJECT:${projectName}`, { cellSize: 10, margin: 4 });

    const modal = document.createElement('div');
    modal.className = 'modal-overlay active';
    modal.innerHTML = `
    <div class="modal-window" style="width:460px">
      <div class="modal-header" style="background:#eaf4ff;border-bottom-color:#c9e0f5;color:#004a99">
        <span>${t('project.qrTitle')}</span>
        <button class="close-btn" id="btnCloseQrProj" style="color:#004a99">✕</button>
      </div>
      <div class="modal-body" style="text-align:center">
        <div id="qrProjContainer" style="width:320px;height:320px;margin:0 auto 10px; border: 1px solid #eee; padding: 10px; background: #fff; border-radius: 8px;"></div>
        <div style="font-size:13px;color:#666;word-break:break-all; margin-bottom: 15px;">${t('project.qrFileName', { name: projectName })}</div>
        
        <button id="btnFullscreenQr" class="primary" style="width: 100%; padding: 12px; font-size: 16px; background: #0066cc;">${t('project.qrFullscreen')}</button>
        <div class="hint" style="margin-top:8px">${t('project.qrHint')}</div>
      </div>
      <div class="modal-footer"><button id="btnCloseQrProj2">${t('common.close')}</button></div>
    </div>`;
    document.body.appendChild(modal);

    document.getElementById('qrProjContainer').innerHTML = qrSvg;

    if (isServerAvailable()) {
        fetch('/api/save-file', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ category: 'projects', subfolder: 'Q-KOD', fileName: projectName.replace(/\.json$/i, '') + '.svg', content: qrSvg }),
        }).catch(console.error);
    }

    const close = () => modal.remove();
    document.getElementById('btnCloseQrProj').onclick = close;
    document.getElementById('btnCloseQrProj2').onclick = close;
    modal.addEventListener('click', e => { if (e.target === modal) close(); });

    document.getElementById('btnFullscreenQr').onclick = () => {
        const fsModal = document.createElement('div');
        fsModal.style.cssText = 'position: fixed; inset: 0; background: #000; z-index: 99999; display: flex; flex-direction: column; align-items: center; justify-content: center; cursor: pointer;';
        fsModal.innerHTML = `
            <div style="color: #fff; font-size: 24px; margin-bottom: 20px; font-weight: bold; text-align: center;">
                ${t('project.qrCameraHint')}
            </div>
            <div style="background: #fff; padding: 15px; border-radius: 10px; width: 80vmin; height: 80vmin; max-width: 800px; max-height: 800px;">
                ${qrSvg}
            </div>
            <div style="color: #888; font-size: 16px; margin-top: 20px; text-align: center; word-break: break-all;">
                ${projectName}
            </div>
            <button style="margin-top: 30px; padding: 10px 30px; font-size: 18px; background: #333; color: #fff; border: 1px solid #555; border-radius: 6px;">${t('common.close')}</button>
        `;
        fsModal.onclick = () => fsModal.remove();
        document.body.appendChild(fsModal);
    };
}

export function openQrProjectDialog() {
    const defaultName = (typeof getCurrentProjectName === 'function' && getCurrentProjectName())
        ? getCurrentProjectName()
        : (typeof buildDefaultFileName === 'function' ? buildDefaultFileName() : `PR01.dxfnest.json`);

    const modal = document.createElement('div');
    modal.className = 'modal-overlay active';
    modal.innerHTML = `
    <div class="modal-window" style="width:520px; max-width:95vw">
      <div class="modal-header" style="background:#eaf4ff;border-bottom-color:#c9e0f5;color:#004a99">
        <span>${t('project.qrTitle')}</span>
        <button class="close-btn" id="qpClose" style="color:#004a99">✕</button>
      </div>
      <div class="modal-body">
        <div style="display:flex;flex-direction:column;gap:4px">
          <label for="qpName" style="font-weight:600;font-size:13px;color:#333">${t('project.qrNameLabel')}</label>
          <input id="qpName" type="text" style="width:100%;padding:8px 10px;border:1px solid #bbb;border-radius:4px;font-size:14px;font-family:monospace" autocomplete="off" spellcheck="false">
        </div>
      </div>
      <div class="modal-footer">
        <button id="qpGenerate" class="primary">${t('project.qrGenerate')}</button>
        <button id="qpCancel">${t('common.cancel')}</button>
      </div>
    </div>`;
    document.body.appendChild(modal);

    const inp = modal.querySelector('#qpName');
    inp.value = defaultName.replace(/\.dxfnest\.json$/i, '').replace(/\.json$/i, '');
    setTimeout(() => { inp.focus(); inp.select(); }, 0);

    const close = () => modal.remove();
    modal.querySelector('#qpClose').onclick = close;
    modal.querySelector('#qpCancel').onclick = close;
    modal.addEventListener('click', e => { if (e.target === modal) close(); });

    modal.querySelector('#qpGenerate').onclick = () => {
        let raw = inp.value.trim();
        if (!raw) { inp.focus(); return; }
        const low = raw.toLowerCase();
        if (!low.endsWith('.dxfnest.json') && !low.endsWith('.json')) raw += '.dxfnest.json';
        close();
        generateProjectQr(raw);
    };
}