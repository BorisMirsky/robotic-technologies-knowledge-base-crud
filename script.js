// ======================== ПРОСТОЕ ПЕРЕКЛЮЧЕНИЕ ВКЛАДОК ========================
function showTab(tabName) {
    // Скрываем все вкладки
    document.getElementById('tab-blocks').classList.remove('active');
    document.getElementById('tab-operations').classList.remove('active');
    
    // Убираем активный класс у всех кнопок
    document.querySelectorAll('.tab-btn').forEach(btn => {
        btn.classList.remove('active');
    });
    
    // Показываем нужную вкладку
    if (tabName === 'blocks') {
        document.getElementById('tab-blocks').classList.add('active');
        document.querySelector('.tab-btn:first-child').classList.add('active');
    } else if (tabName === 'operations') {
        document.getElementById('tab-operations').classList.add('active');
        document.querySelector('.tab-btn:last-child').classList.add('active');
    }
}


// ======================== ИНИЦИАЛИЗАЦИЯ БАЗЫ ========================
let db = null;
const DB_NAME = 'KnowledgeBaseDB';
const STORE_NAME = 'blocks';
const DB_VERSION = 1;

function openDB() {
    return new Promise((resolve, reject) => {
        const request = indexedDB.open(DB_NAME, DB_VERSION);
        request.onupgradeneeded = (e) => {
            const db = e.target.result;
            if (!db.objectStoreNames.contains(STORE_NAME)) {
                db.createObjectStore(STORE_NAME, { keyPath: 'id' });
            }
        };
        request.onsuccess = (e) => resolve(e.target.result);
        request.onerror = (e) => reject(e.target.error);
    });
}

// ======================== ВСПОМОГАТЕЛЬНЫЕ ФУНКЦИИ ========================
function generateGUID() {
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
        const r = (Math.random() * 16) | 0;
        const v = c === 'x' ? r : (r & 0x3) | 0x8;
        return v.toString(16);
    });
}

function getAllRecords() {
    return new Promise((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readonly');
        const store = tx.objectStore(STORE_NAME);
        const request = store.getAll();
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
    });
}

function getRecordsByBlock(blockName) {
    return new Promise((resolve, reject) => {
        getAllRecords()
            .then((records) => {
                const filtered = records.filter((r) => r.block === blockName);
                resolve(filtered);
            })
            .catch(reject);
    });
}

function getUniqueBlocks() {
    return new Promise((resolve, reject) => {
        getAllRecords()
            .then((records) => {
                const blocks = [...new Set(records.map((r) => r.block))];
                resolve(blocks.sort());
            })
            .catch(reject);
    });
}

function saveRecord(record) {
    return new Promise((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        const store = tx.objectStore(STORE_NAME);
        const request = store.put(record);
        request.onsuccess = () => resolve();
        request.onerror = () => reject(request.error);
    });
}

function deleteRecord(id) {
    return new Promise((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        const store = tx.objectStore(STORE_NAME);
        const request = store.delete(id);
        request.onsuccess = () => resolve();
        request.onerror = () => reject(request.error);
    });
}

function recordExists(id) {
    return new Promise((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readonly');
        const store = tx.objectStore(STORE_NAME);
        const request = store.get(id);
        request.onsuccess = () => resolve(!!request.result);
        request.onerror = () => reject(request.error);
    });
}

// ======================== СОСТОЯНИЕ ПРИЛОЖЕНИЯ ========================
let currentBlock = null;
let editingId = null;

// ======================== DOM-ЭЛЕМЕНТЫ ========================
const blockListEl = document.getElementById('block-list');
const recordsBodyEl = document.getElementById('records-body');
const currentBlockTitleEl = document.getElementById('current-block-title');

const modalEl = document.getElementById('modal');
const modalTitleEl = document.getElementById('modal-title');
const formEl = document.getElementById('record-form');
const formOldIdEl = document.getElementById('form-old-id');
const formBlockEl = document.getElementById('form-block');
const formFastenerEl = document.getElementById('form-fastener');
const formToolEl = document.getElementById('form-tool');
const formIdEl = document.getElementById('form-id');
const modalCloseEl = document.querySelector('.modal-close');

const createBlockBtn = document.getElementById('create-block-btn');

// Вкладки
const tabBtns = document.querySelectorAll('.tab-btn');
const tabBlocks = document.getElementById('tab-blocks');
const tabOperations = document.getElementById('tab-operations');

// ======================== ПЕРЕКЛЮЧЕНИЕ ВКЛАДОК ========================
tabBtns.forEach((btn) => {
    btn.addEventListener('click', function() {
        // Убираем активный класс у всех кнопок
        tabBtns.forEach((b) => b.classList.remove('active'));
        // Добавляем активный класс нажатой кнопке
        this.classList.add('active');

        // Получаем имя вкладки из data-атрибута
        const tabName = this.getAttribute('data-tab');

        // Скрываем обе вкладки
        tabBlocks.classList.remove('active');
        tabOperations.classList.remove('active');

        // Показываем нужную
        if (tabName === 'blocks') {
            tabBlocks.classList.add('active');
        } else if (tabName === 'operations') {
            tabOperations.classList.add('active');
        }
    });
});

// ======================== ОТРИСОВКА ========================
function renderSidebar(blocks, activeBlock) {
    blockListEl.innerHTML = '';
    if (blocks.length === 0) {
        const li = document.createElement('li');
        li.textContent = '📭 Нет блоков';
        li.style.color = '#94a3b8';
        li.style.cursor = 'default';
        blockListEl.appendChild(li);
        return;
    }

    blocks.forEach((block) => {
        const li = document.createElement('li');
        li.textContent = block;
        if (block === activeBlock) {
            li.classList.add('active');
        }
        li.addEventListener('click', () => {
            loadBlock(block);
        });
        blockListEl.appendChild(li);
    });
}

function renderTable(records) {
    recordsBodyEl.innerHTML = '';
    if (!records || records.length === 0) {
        const tr = document.createElement('tr');
        const td = document.createElement('td');
        td.colSpan = 5;
        td.className = 'empty-msg';
        td.textContent = '📭 Нет записей в этом блоке';
        tr.appendChild(td);
        recordsBodyEl.appendChild(tr);
        return;
    }

    records.forEach((record) => {
        const tr = document.createElement('tr');
        tr.innerHTML = `
            <td>${escapeHtml(record.block)}</td>
            <td>${escapeHtml(record.fastener)}</td>
            <td>${escapeHtml(record.tool)}</td>
            <td><code>${escapeHtml(record.id)}</code></td>
            <td>
                <button class="btn-edit" data-id="${escapeHtml(record.id)}">✏️ Изменить</button>
                <button class="btn-delete" data-id="${escapeHtml(record.id)}">🗑️ Удалить</button>
            </td>
        `;
        recordsBodyEl.appendChild(tr);
    });

    document.querySelectorAll('.btn-edit').forEach((btn) => {
        btn.addEventListener('click', () => openEditForm(btn.dataset.id));
    });
    document.querySelectorAll('.btn-delete').forEach((btn) => {
        btn.addEventListener('click', () => handleDelete(btn.dataset.id));
    });
}

function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

// ======================== ЗАГРУЗКА БЛОКА ========================
async function loadBlock(blockName) {
    currentBlock = blockName;
    currentBlockTitleEl.textContent = `📄 ${blockName}`;

    try {
        const records = await getRecordsByBlock(blockName);
        renderTable(records);
        await refreshSidebar(blockName);
    } catch (err) {
        console.error('Ошибка загрузки блока:', err);
    }
}

// ======================== ОБНОВЛЕНИЕ САЙДБАРА ========================
async function refreshSidebar(activeBlock) {
    try {
        const blocks = await getUniqueBlocks();
        renderSidebar(blocks, activeBlock || currentBlock);
    } catch (err) {
        console.error('Ошибка обновления сайдбара:', err);
    }
}

// ======================== СОЗДАНИЕ / РЕДАКТИРОВАНИЕ ========================
function openCreateForm() {
    editingId = null;
    modalTitleEl.textContent = '➕ Создать новую запись';
    formEl.reset();
    formOldIdEl.value = '';
    formIdEl.value = generateGUID();
    formIdEl.disabled = false;
    modalEl.classList.add('open');
}

async function openEditForm(id) {
    try {
        const records = await getAllRecords();
        const record = records.find((r) => r.id === id);
        if (!record) {
            alert('Запись не найдена');
            return;
        }

        editingId = id;
        modalTitleEl.textContent = '✏️ Редактировать запись';
        formOldIdEl.value = id;
        formBlockEl.value = record.block;
        formFastenerEl.value = record.fastener;
        formToolEl.value = record.tool;
        formIdEl.value = record.id;
        formIdEl.disabled = false;
        modalEl.classList.add('open');
    } catch (err) {
        console.error('Ошибка открытия формы редактирования:', err);
    }
}

async function handleFormSubmit(e) {
    e.preventDefault();

    const newId = formIdEl.value.trim();
    const block = formBlockEl.value.trim();
    const fastener = formFastenerEl.value.trim();
    const tool = formToolEl.value.trim();

    if (!newId || !block || !fastener || !tool) {
        alert('Все поля обязательны для заполнения');
        return;
    }

    const oldId = formOldIdEl.value;
    if (newId !== oldId) {
        const exists = await recordExists(newId);
        if (exists) {
            alert(`Запись с ID "${newId}" уже существует!`);
            return;
        }
    }

    const record = { id: newId, block, fastener, tool };

    try {
        await saveRecord(record);
        modalEl.classList.remove('open');

        if (currentBlock) {
            await loadBlock(currentBlock);
        } else {
            await loadBlock(block);
        }
        await refreshSidebar(currentBlock || block);
    } catch (err) {
        console.error('Ошибка сохранения:', err);
        alert('Ошибка сохранения записи');
    }
}

// ======================== УДАЛЕНИЕ ========================
async function handleDelete(id) {
    if (!confirm(`Удалить запись с ID "${id}"?`)) return;

    try {
        const records = await getAllRecords();
        const record = records.find((r) => r.id === id);
        if (!record) {
            alert('Запись не найдена');
            return;
        }

        await deleteRecord(id);

        const remaining = await getRecordsByBlock(record.block);
        if (remaining.length === 0 && currentBlock === record.block) {
            currentBlock = null;
            currentBlockTitleEl.textContent = 'Выберите блок';
            renderTable([]);
            await refreshSidebar(null);
        } else if (currentBlock === record.block) {
            await loadBlock(currentBlock);
        } else {
            await refreshSidebar(currentBlock);
        }
    } catch (err) {
        console.error('Ошибка удаления:', err);
        alert('Ошибка удаления записи');
    }
}

// ======================== МОДАЛЬНОЕ ОКНО ========================
modalCloseEl.addEventListener('click', () => {
    modalEl.classList.remove('open');
});

modalEl.addEventListener('click', (e) => {
    if (e.target === modalEl) {
        modalEl.classList.remove('open');
    }
});

formEl.addEventListener('submit', handleFormSubmit);


// ======================== ЗАПУСК ========================
async function init() {
    try {
        db = await openDB();
        console.log('✅ База данных открыта');

        await refreshSidebar(null);

        const blocks = await getUniqueBlocks();
        if (blocks.length > 0) {
            currentBlock = blocks[0];
            await loadBlock(blocks[0]);
        } else {
            currentBlock = null;
            currentBlockTitleEl.textContent = '📄 Нет блоков';
            renderTable([]);
        }

        createBlockBtn.addEventListener('click', openCreateForm);

        // ПРИНУДИТЕЛЬНО ПОКАЗЫВАЕМ ТОЛЬКО ВКЛАДКУ "БЛОКИ" ПРИ СТАРТЕ
        const tabBlocks = document.getElementById('tab-blocks');
        const tabOperations = document.getElementById('tab-operations');
        
        if (tabBlocks) tabBlocks.style.display = 'block';
        if (tabOperations) tabOperations.style.display = 'none';
        
        // Убеждаемся, что кнопка "Блоки" активна
        document.querySelectorAll('.tab-btn').forEach(btn => {
            btn.classList.remove('active');
        });
        const firstBtn = document.querySelector('.tab-btn:first-child');
        if (firstBtn) firstBtn.classList.add('active');

    } catch (err) {
        console.error('❌ Ошибка инициализации:', err);
        alert('Не удалось открыть базу данных. Проверьте консоль.');
    }
}

document.addEventListener('DOMContentLoaded', init);



// ======================== ГЛОБАЛЬНАЯ ФУНКЦИЯ ДЛЯ ВКЛАДОК ========================
// ======================== ГЛОБАЛЬНАЯ ФУНКЦИЯ ДЛЯ ВКЛАДОК ========================
window.showTab = function(tabName) {
    // Получаем элементы вкладок
    const tabBlocks = document.getElementById('tab-blocks');
    const tabOperations = document.getElementById('tab-operations');
    
    // Скрываем обе вкладки
    if (tabBlocks) tabBlocks.style.display = 'none';
    if (tabOperations) tabOperations.style.display = 'none';
    
    // Убираем активный класс у всех кнопок
    document.querySelectorAll('.tab-btn').forEach(btn => {
        btn.classList.remove('active');
    });
    
    // Показываем нужную вкладку через style.display
    if (tabName === 'blocks') {
        if (tabBlocks) {
            tabBlocks.style.display = 'block';
            // Находим первую кнопку и делаем её активной
            const firstBtn = document.querySelector('.tab-btn:first-child');
            if (firstBtn) firstBtn.classList.add('active');
        }
    } else if (tabName === 'operations') {
        if (tabOperations) {
            tabOperations.style.display = 'block';
            const lastBtn = document.querySelector('.tab-btn:last-child');
            if (lastBtn) lastBtn.classList.add('active');
        }
    }
};