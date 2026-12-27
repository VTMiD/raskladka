// js/dialogs/import-list.js
import { state } from '../state.js';
import { parseDxfText } from '../dxf-import.js';
import { renderPartsTable } from '../parts.js';
import { draw } from '../canvas.js';
import { pushHistory } from '../history.js';
import { isServerAvailable } from '../utils.js';
import { t } from '../../i18n/i18n.js';

// ═══ Сессионная папка деталей (браузер) ═══
let _sessionPartsDirHandle = null;

export function openImportListModal() {
    const modal = document.createElement('div');
    modal.className = 'modal-overlay active';
    modal.innerHTML = `
    <div class="modal-window" style="width:560px">
      <div class="modal-header" style="background:#eaf4ff;border-bottom-color:#c9e0f5;color:#004a99">
        <span>${t('md.importList.title')}</span>
        <button class="close-btn" id="btnCloseImportList" style="color:#004a99">✕</button>
      </div>
      <div class="modal-body">
        <div class="hint" style="margin-bottom:8px">${t('md.importList.hint')}</div>
        <textarea id="importListText" style="width:100%;height:150px;padding:8px;border:1px solid #ccc;border-radius:4px;font-family:monospace;font-size:13px;resize:vertical" placeholder="${t('md.importList.placeholder')}"></textarea>

        <!-- ═══ БЛОК «ПАПКА ДЕТАЛЕЙ» ═══ -->
        <div id="importListDest" style="margin-top:12px; padding:8px 10px; background:#eaf4ff; border:1px solid #c9e0f5; border-radius:4px; font-size:12px;">
          <b>${t('md.importList.partsFolderLabel')}</b><br>
          <span id="importListDestPath" style="font-family:monospace; word-break:break-all;">—</span>
          <div style="margin-top:6px;">
            <button type="button" id="btnPickPartsDir" style="padding:4px 10px; font-size:12px; background:#fff; border:1px solid #4a90d9; color:#004a99; border-radius:4px; cursor:pointer;">${t('md.importList.pickFolderBtn')}</button>
          </div>
        </div>

        <div id="importListStatus" style="margin-top:10px;font-size:13px;color:#555"></div>
      </div>
      <div class="modal-footer">
        <button id="btnDoImportList" class="primary">${t('md.importList.importBtn')}</button>
        <button id="btnCancelImportList">${t('common.cancel')}</button>
      </div>
    </div>`;
    document.body.appendChild(modal);

    const close = () => modal.remove();
    document.getElementById('btnCloseImportList').onclick = close;
    document.getElementById('btnCancelImportList').onclick = close;

    const destPathEl = modal.querySelector('#importListDestPath');
    const destBoxEl = modal.querySelector('#importListDest');
    const btnPickDir = modal.querySelector('#btnPickPartsDir');

    // ═══ Обновление блока «Папка деталей» ═══
    function updateDestPath() {
        if (!destPathEl || !destBoxEl) return;

        if (isServerAvailable()) {
            if (btnPickDir) btnPickDir.style.display = 'none';
            try {
                const raw = localStorage.getItem('raskladka.paths.v1');
                const paths = raw ? JSON.parse(raw) : {};
                const partsPath = paths.parts || 'D:\\_Раскладка_Проект\\Детали';
                destPathEl.textContent = partsPath;
                destPathEl.style.color = '#004a99';
                destPathEl.style.fontWeight = '600';
                destBoxEl.style.background = '#eaf4ff';
                destBoxEl.style.borderColor = '#c9e0f5';
            } catch (_) {
                destPathEl.textContent = 'D:\\_Раскладка_Проект\\Детали';
            }
        } else if (_sessionPartsDirHandle) {
            if (btnPickDir) btnPickDir.style.display = 'inline-block';
            destPathEl.textContent = t('shipment.destChosen', { name: _sessionPartsDirHandle.name });
            destPathEl.style.color = '#1a6a25';
            destPathEl.style.fontWeight = '600';
            destBoxEl.style.background = '#eaf9ec';
            destBoxEl.style.borderColor = '#9ed5a4';
        } else {
            if (btnPickDir) btnPickDir.style.display = 'inline-block';
            destPathEl.textContent = t('md.importList.dirNotSelected');
            destPathEl.style.color = '#8a5a00';
            destPathEl.style.fontWeight = 'normal';
            destBoxEl.style.background = '#fff8e1';
            destBoxEl.style.borderColor = '#f0d9a8';
        }
    }
    updateDestPath();

    // ═══ Кнопка «📁 Выбрать папку» ═══
    if (btnPickDir) {
        btnPickDir.onclick = async () => {
            if (isServerAvailable()) {
                alert(t('md.importList.alertLocalVersionPath'));
                return;
            }
            if (!window.showDirectoryPicker) {
                alert(t('md.importList.alertNoDirPicker'));
                return;
            }
            try {
                _sessionPartsDirHandle = await window.showDirectoryPicker({
                    mode: 'read',
                    startIn: 'documents'
                });
                updateDestPath();
            } catch (err) {
                if (err.name === 'AbortError') return;
                alert(t('md.importList.alertPickDirError', { msg: err.message }));
            }
        };
    }

    document.getElementById('btnDoImportList').onclick = async () => {
        const text = document.getElementById('importListText').value;
        const statusEl = document.getElementById('importListStatus');
        const btn = document.getElementById('btnDoImportList');
        if (!text.trim()) { alert(t('md.importList.alertPasteList')); return; }

        const ids = text.split(/[\s,;\n]+/).filter(Boolean);
        btn.disabled = true;
        statusEl.textContent = t('md.importList.searching', { n: ids.length });

        try {
            let files = [];
            let notFound = [];

            if (isServerAvailable()) {
                // ═══ Локальный сервер ═══
                const res = await fetch('/api/find-parts-by-list', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ ids }),
                });
                const data = await res.json();
                if (!data.ok) throw new Error(data.error);
                files = data.files || [];
                notFound = data.notFound || [];
            } else {
                // ═══ Браузер (FS Access API) ═══
                if (!window.showDirectoryPicker) {
                    throw new Error(t('md.importList.alertNoDirPicker'));
                }
                if (!_sessionPartsDirHandle) {
                    alert(t('md.importList.alertPickDirFirst'));
                    btn.disabled = false;
                    statusEl.textContent = '';
                    return;
                }
                const handle = _sessionPartsDirHandle;

                // Собираем имена файлов
                const allNames = [];
                for await (const [name, entry] of handle.entries()) {
                    if (entry.kind === 'file' && /\.dxf$/i.test(name)) allNames.push(name);
                }

                // Ищем по id
                for (const id of ids) {
                    const hit = allNames.find(f => f.toLowerCase().includes(id.toLowerCase()));
                    if (hit) {
                        try {
                            const fh = await handle.getFileHandle(hit);
                            const file = await fh.getFile();
                            const content = await file.text();
                            files.push({ name: hit, content });
                        } catch (_) {
                            notFound.push(id);
                        }
                    } else {
                        notFound.push(id);
                    }
                }
            }

            let addedCount = 0;
            for (const file of files) {
                try {
                    const part = parseDxfText(file.content, file.name);
                    part.qty = 1;
                    part.dxfText = file.content;
                    const existing = state.parts.find(p => p.name.toLowerCase() === part.name.toLowerCase());
                    if (existing) existing.qty++;
                    else state.parts.push(part);
                    addedCount++;
                } catch (err) { console.warn('Ошибка парсинга', file.name, err); }
            }

            state.selectedRows.clear();
            renderPartsTable();
            draw();
            pushHistory();

            let msg = t('md.importList.loadedOk', { n: addedCount });
            if (notFound.length > 0) msg += t('md.importList.notFound', { list: notFound.join(', ') });
            statusEl.textContent = msg;
            statusEl.style.color = notFound.length > 0 ? '#b00' : '#080';
            if (addedCount > 0) setTimeout(close, 2500);
        } catch (err) {
            statusEl.textContent = t('status.error', { msg: err.message });
            statusEl.style.color = '#b00';
        } finally {
            btn.disabled = false;
        }
    };
}
