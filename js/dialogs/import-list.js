// js/dialogs/import-list.js
import { state } from '../state.js';
import { parseDxfText } from '../dxf-import.js';
import { renderPartsTable } from '../parts.js';
import { draw } from '../canvas.js';
import { pushHistory } from '../history.js';
import { isServerAvailable } from '../utils.js';

// ═══ Сессионная папка деталей (браузер) ═══
let _sessionPartsDirHandle = null;

export function openImportListModal() {
    const modal = document.createElement('div');
    modal.className = 'modal-overlay active';
    modal.innerHTML = `
    <div class="modal-window" style="width:560px">
      <div class="modal-header" style="background:#eaf4ff;border-bottom-color:#c9e0f5;color:#004a99">
        <span>📋 Импорт деталей из списка</span>
        <button class="close-btn" id="btnCloseImportList" style="color:#004a99">✕</button>
      </div>
      <div class="modal-body">
        <div class="hint" style="margin-bottom:8px">Вставьте номера деталей, разделенные пробелом, запятой или переносом строки.</div>
        <textarea id="importListText" style="width:100%;height:150px;padding:8px;border:1px solid #ccc;border-radius:4px;font-family:monospace;font-size:13px;resize:vertical" placeholder="Пример: 57 88 89 93 115..."></textarea>

        <!-- ═══ БЛОК «ПАПКА ДЕТАЛЕЙ» ═══ -->
        <div id="importListDest" style="margin-top:12px; padding:8px 10px; background:#eaf4ff; border:1px solid #c9e0f5; border-radius:4px; font-size:12px;">
          <b>📁 Папка деталей:</b><br>
          <span id="importListDestPath" style="font-family:monospace; word-break:break-all;">—</span>
          <div style="margin-top:6px;">
            <button type="button" id="btnPickPartsDir" style="padding:4px 10px; font-size:12px; background:#fff; border:1px solid #4a90d9; color:#004a99; border-radius:4px; cursor:pointer;">📁 Выбрать папку</button>
          </div>
        </div>

        <div id="importListStatus" style="margin-top:10px;font-size:13px;color:#555"></div>
      </div>
      <div class="modal-footer">
        <button id="btnDoImportList" class="primary">Импортировать</button>
        <button id="btnCancelImportList">Отмена</button>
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
            destPathEl.textContent = 'Выбрано: ' + _sessionPartsDirHandle.name + ' (полный путь скрыт браузером)';
            destPathEl.style.color = '#1a6a25';
            destPathEl.style.fontWeight = '600';
            destBoxEl.style.background = '#eaf9ec';
            destBoxEl.style.borderColor = '#9ed5a4';
        } else {
            if (btnPickDir) btnPickDir.style.display = 'inline-block';
            destPathEl.textContent = '(папка не выбрана — нажмите «📁 Выбрать папку»)';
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
                alert('В локальной версии путь задаётся в ⚙ → «Настройки хранения данных» → «Детали».');
                return;
            }
            if (!window.showDirectoryPicker) {
                alert('Браузер не поддерживает выбор папки (нужен Chrome/Edge).');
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
                alert('Ошибка выбора папки: ' + err.message);
            }
        };
    }

    document.getElementById('btnDoImportList').onclick = async () => {
        const text = document.getElementById('importListText').value;
        const statusEl = document.getElementById('importListStatus');
        const btn = document.getElementById('btnDoImportList');
        if (!text.trim()) { alert('Вставьте список номеров'); return; }

        const ids = text.split(/[\s,;\n]+/).filter(Boolean);
        btn.disabled = true;
        statusEl.textContent = `Поиск ${ids.length} деталей...`;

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
                    throw new Error('Браузер не поддерживает выбор папки (нужен Chrome/Edge).');
                }
                if (!_sessionPartsDirHandle) {
                    alert('Сначала выберите папку деталей (кнопка «📁 Выбрать папку»).');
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

            let msg = `✅ Успешно загружено: ${addedCount} дет.`;
            if (notFound.length > 0) msg += `\n❌ Не найдены: ${notFound.join(', ')}`;
            statusEl.textContent = msg;
            statusEl.style.color = notFound.length > 0 ? '#b00' : '#080';
            if (addedCount > 0) setTimeout(close, 2500);
        } catch (err) {
            statusEl.textContent = 'Ошибка: ' + err.message;
            statusEl.style.color = '#b00';
        } finally {
            btn.disabled = false;
        }
    };
}