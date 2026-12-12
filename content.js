(function () {
    'use strict';

    let isRunning = false;

    const TR_MONTHS = [
        'ocak', 'şubat', 'mart', 'nisan', 'mayıs', 'haziran',
        'temmuz', 'ağustos', 'eylül', 'ekim', 'kasım', 'aralık'
    ];

    function setReactValue(element, value) {
        if (!element) return;
        const prototype = element.tagName === 'TEXTAREA'
            ? window.HTMLTextAreaElement.prototype
            : window.HTMLInputElement.prototype;
        const setter = Object.getOwnPropertyDescriptor(prototype, 'value').set;
        setter.call(element, value);
        element.dispatchEvent(new Event('input', { bubbles: true }));
        element.dispatchEvent(new Event('change', { bubbles: true }));
    }

    function setFileInput(inputEl, file) {
        if (!inputEl || !file) return;
        const dt = new DataTransfer();
        dt.items.add(file);
        inputEl.files = dt.files;
        inputEl.dispatchEvent(new Event('change', { bubbles: true }));
    }

    const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

    function findCalendarHeader() {
        const els = [...document.querySelectorAll('div, span, button, p')].filter((el) => {
            if (el.closest('#eba-auto-panel')) return false;
            const txt = (el.innerText || '').trim().toLocaleLowerCase('tr-TR');
            if (txt.length > 25 || txt.length < 7) return false;
            const hasMonth = TR_MONTHS.some((m) => txt.includes(m));
            const hasYear = /\b20\d{2}\b/.test(txt);
            return hasMonth && hasYear;
        });

        if (els.length === 0) return null;
        const headerEl = els[els.length - 1];
        const txt = headerEl.innerText.trim().toLocaleLowerCase('tr-TR');
        const monthIdx = TR_MONTHS.findIndex((m) => txt.includes(m));
        const yearMatch = txt.match(/\b(20\d{2})\b/);
        if (monthIdx === -1 || !yearMatch) return null;

        let container = headerEl.parentElement;
        let navBtns = [];
        for (let i = 0; i < 4 && container; i++) {
            const btns = [...container.querySelectorAll('button')].filter(
                (b) => !b.closest('#eba-auto-panel') && b !== headerEl && !/^\d{1,2}$/.test(b.innerText.trim())
            );
            if (btns.length >= 2) {
                navBtns = btns;
                break;
            }
            container = container.parentElement;
        }

        return {
            month: monthIdx + 1,
            year: parseInt(yearMatch[1], 10),
            prevBtn: navBtns[0] || null,
            nextBtn: navBtns[navBtns.length - 1] || null
        };
    }

    async function selectDate(day, month, year) {
        const dateBtn = document.querySelector('button[data-dp-trigger]') ||
            [...document.querySelectorAll('button')].find(
                (b) => b.innerText.trim() === 'Tarih Seçiniz'
            );
        if (!dateBtn) return;

        dateBtn.click();
        await sleep(400);

        const targetMonth = parseInt(month, 10);
        const targetYear = parseInt(year, 10);

        if (targetMonth >= 1 && targetMonth <= 12 && targetYear >= 2000) {
            for (let step = 0; step < 36; step++) {
                const cal = findCalendarHeader();
                if (!cal) break;

                const diff = (targetYear - cal.year) * 12 + (targetMonth - cal.month);
                if (diff === 0) break;

                if (diff < 0 && cal.prevBtn) {
                    cal.prevBtn.click();
                } else if (diff > 0 && cal.nextBtn) {
                    cal.nextBtn.click();
                } else {
                    break;
                }
                await sleep(180);
            }
        }

        if (day) {
            const dayBtns = [...document.querySelectorAll('button')].filter(
                (b) => !b.closest('#eba-auto-panel') && b.innerText.trim() === String(parseInt(day, 10)) && !b.disabled
            );
            if (dayBtns.length > 0) {
                dayBtns[dayBtns.length - 1].click();
                await sleep(300);
            }
        }
    }

    async function fillCurrentForm(config) {
        const fileInputs = document.querySelectorAll('input[type="file"]');
        const pdfInput = fileInputs[0];
        const coverInput = fileInputs[1];

        const nameInput = document.querySelector('input[placeholder="Adı Giriniz"]');
        const urlInput = document.querySelector('input[placeholder="http://"]');
        const descInput = document.querySelector('textarea[placeholder="Belge Açıklaması Giriniz"]');

        if (!nameInput) {
            throw new Error("Form ekranı bulunamadı!");
        }

        if (config.pdfFile && pdfInput) {
            setFileInput(pdfInput, config.pdfFile);
            await sleep(400);
        }

        if (config.title) {
            setReactValue(nameInput, config.title);
            await sleep(200);
        }

        if (config.url && urlInput) {
            setReactValue(urlInput, config.url);
            await sleep(200);
        }

        if (config.desc && descInput) {
            setReactValue(descInput, config.desc);
            await sleep(200);
        }

        if (config.coverFile && coverInput) {
            setFileInput(coverInput, config.coverFile);
            await sleep(400);
        }

        if (config.day) {
            await selectDate(config.day, config.month, config.year);
        }

        if (config.activityType) {
            const typeLabel = [...document.querySelectorAll('label')].find(
                (l) => l.innerText.includes('Etkinlik Tipi')
            );
            const dropdownBtn = typeLabel
                ? typeLabel.parentElement.querySelector('[role="button"]')
                : document.querySelector('[id^="btn-toggle-"][id$="-select"]');

            if (dropdownBtn) {
                dropdownBtn.click();
                await sleep(400);

                const target = config.activityType.toLocaleLowerCase('tr-TR');
                const candidates = [...document.querySelectorAll('li, button, [role="option"], div, span')].filter((el) => {
                    if (el.closest('#eba-auto-panel') || el === dropdownBtn || dropdownBtn.contains(el)) return false;
                    if (el.children.length > 1) return false;
                    const txt = (el.innerText || '').trim().toLocaleLowerCase('tr-TR');
                    return txt === target || (txt.includes(target) && txt.length < target.length + 25);
                });

                if (candidates.length > 0) {
                    const exact = candidates.find(
                        (el) => el.innerText.trim().toLocaleLowerCase('tr-TR') === target
                    );
                    (exact || candidates[candidates.length - 1]).click();
                    await sleep(300);
                }
            }
        }
    }

    async function runAllStudents(config, statusEl) {
        isRunning = true;
        const getStudentAddButtons = () =>
            [...document.querySelectorAll('button')].filter(
                (b) => b.innerText.trim() === 'Ekle' && b.className.includes('border-[#D5D7DA]')
            );

        const total = getStudentAddButtons().length;
        if (total === 0) {
            statusEl.innerText = "Öğrenci 'Ekle' butonu bulunamadı!";
            isRunning = false;
            return;
        }

        const startIdx = Math.max(0, (parseInt(config.startIndex, 10) || 1) - 1);

        for (let i = startIdx; i < total; i++) {
            if (!isRunning) {
                statusEl.innerText = `Durduruldu (${i}. öğrencide).`;
                break;
            }

            statusEl.innerText = `İşleniyor: ${i + 1} / ${total}`;

            const studentBtns = getStudentAddButtons();
            if (!studentBtns[i]) break;
            studentBtns[i].scrollIntoView({ behavior: 'smooth', block: 'center' });
            studentBtns[i].click();
            await sleep(800);

            const modalAddBtns = [...document.querySelectorAll('button')].filter(
                (b) => b.innerText.trim() === 'Ekle' && b.className.includes('h-9')
            );

            let targetAddBtn = modalAddBtns.find((btn) => {
                let parent = btn.parentElement;
                for (let depth = 0; depth < 4 && parent; depth++) {
                    const ekleCount = [...parent.querySelectorAll('button')].filter(
                        (b) => b.innerText.trim() === 'Ekle'
                    ).length;
                    if (ekleCount > 1) break;

                    const txt = (parent.innerText || '').toLocaleLowerCase('tr-TR');
                    if (txt.includes('etkinlik')) {
                        return true;
                    }
                    parent = parent.parentElement;
                }
                return false;
            });

            if (!targetAddBtn) {
                const catIdx = Math.max(0, (parseInt(config.categoryIndex, 10) || 2) - 1);
                targetAddBtn = modalAddBtns[catIdx];
            }

            if (!targetAddBtn) {
                statusEl.innerText = "Hata: 'Etkinlik' Ekle butonu bulunamadı!";
                isRunning = false;
                break;
            }
            targetAddBtn.click();
            await sleep(800);

            try {
                await fillCurrentForm(config);
            } catch (err) {
                statusEl.innerText = "Hata: " + err.message;
                isRunning = false;
                break;
            }
            await sleep(500);

            const saveBtns = [...document.querySelectorAll('button')].filter(
                (b) => b.innerText.trim() === 'Kaydet' && b.className.includes('py-3')
            );
            if (saveBtns.length > 0) {
                saveBtns[saveBtns.length - 1].click();
            }
            await sleep(1500);

            const okBtn = [...document.querySelectorAll('button')].find(
                (b) => b.innerText.trim().toLowerCase() === 'tamam'
            );
            if (okBtn) {
                okBtn.click();
                await sleep(800);
            }

            const closeBtn = [...document.querySelectorAll('button')].find(
                (b) => b.innerText.trim() === 'Vazgeç' || (b.className.includes('w-6 h-6') && b.type === 'submit')
            );
            if (closeBtn) {
                closeBtn.click();
                await sleep(600);
            }
        }

        if (isRunning) {
            statusEl.innerText = `Tamamlandı! (${total} öğrenci)`;
            isRunning = false;
        }
    }

    function createPanel() {
        if (document.getElementById('eba-auto-panel')) return;

        const now = new Date();
        const panel = document.createElement('div');
        panel.id = 'eba-auto-panel';
        panel.style.cssText = `
            position: fixed; top: 70px; right: 20px; width: 295px; z-index: 999999;
            background: #181D27; color: #fff; padding: 14px; border-radius: 12px;
            box-shadow: 0 10px 25px rgba(0,0,0,0.4); font-family: sans-serif; font-size: 12px;
            border: 1px solid #374151;
        `;

        panel.innerHTML = `
            <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:10px; font-weight:bold; font-size:13px;">
                <span>⚡ EBA Otomatik Ekle</span>
                <button id="eba-toggle-btn" style="background:none; border:none; color:#9CA3AF; cursor:pointer; font-size:14px;">—</button>
            </div>
            <div id="eba-panel-body" style="display:flex; flex-direction:column; gap:7px;">
                <label>PDF Dosyası:<input type="file" id="eba-pdf" accept=".pdf" style="width:100%; margin-top:2px;"></label>
                <label>Kapak Fotoğrafı:<input type="file" id="eba-cover" accept="image/*" style="width:100%; margin-top:2px;"></label>
                <input type="text" id="eba-title" placeholder="Etkinlik Adı (Örn: Kasım Bülteni)" style="padding:6px; border-radius:6px; border:none; color:#000;">
                <input type="text" id="eba-url" placeholder="Web Sitesi (https://...)" style="padding:6px; border-radius:6px; border:none; color:#000;">
                <input type="text" id="eba-type" placeholder="Etkinlik Tipi (Listede yazan ad)" style="padding:6px; border-radius:6px; border:none; color:#000;">
                <input type="text" id="eba-desc" placeholder="Açıklama (Opsiyonel)" style="padding:6px; border-radius:6px; border:none; color:#000;">
                <div style="display:flex; gap:5px;">
                    <input type="number" id="eba-day" min="1" max="31" placeholder="Gün" style="width:30%; padding:6px; border-radius:6px; border:none; color:#000;">
                    <input type="number" id="eba-month" min="1" max="12" value="${now.getMonth() + 1}" placeholder="Ay" style="width:30%; padding:6px; border-radius:6px; border:none; color:#000;">
                    <input type="number" id="eba-year" min="2020" max="2035" value="${now.getFullYear()}" placeholder="Yıl" style="width:40%; padding:6px; border-radius:6px; border:none; color:#000;">
                </div>
                <div style="display:flex; justify-content:space-between; align-items:center; gap:6px;">
                    <label style="display:flex; align-items:center; gap:4px;">
                        Başla:
                        <input type="number" id="eba-start" value="1" min="1" style="width:48px; padding:4px; border-radius:6px; border:none; color:#000;">
                    </label>
                    <label style="display:flex; align-items:center; gap:4px;">
                        Sıra:
                        <input type="number" id="eba-cat" value="2" min="1" max="4" title="Etkinlik sırası (Yedek)" style="width:48px; padding:4px; border-radius:6px; border:none; color:#000;">
                    </label>
                </div>
                <button id="eba-test-btn" style="background:#3B82F6; color:#fff; border:none; padding:8px; border-radius:6px; cursor:pointer; font-weight:bold;">1. Açık Formu Doldur (Test)</button>
                <button id="eba-run-btn" style="background:#10B981; color:#fff; border:none; padding:8px; border-radius:6px; cursor:pointer; font-weight:bold;">2. Tüm Sınıfa Uygula</button>
                <button id="eba-stop-btn" style="background:#EF4444; color:#fff; border:none; padding:6px; border-radius:6px; cursor:pointer; font-weight:bold;">Durdur</button>
                <div id="eba-status" style="color:#FBBF24; font-size:11px; min-height:16px;">Hazır.</div>
            </div>
        `;

        document.body.appendChild(panel);

        const body = document.getElementById('eba-panel-body');
        document.getElementById('eba-toggle-btn').onclick = () => {
            body.style.display = body.style.display === 'none' ? 'flex' : 'none';
        };

        const getConfig = () => ({
            pdfFile: document.getElementById('eba-pdf').files[0],
            coverFile: document.getElementById('eba-cover').files[0],
            title: document.getElementById('eba-title').value.trim(),
            url: document.getElementById('eba-url').value.trim(),
            activityType: document.getElementById('eba-type').value.trim(),
            desc: document.getElementById('eba-desc').value.trim(),
            day: document.getElementById('eba-day').value.trim(),
            month: document.getElementById('eba-month').value.trim(),
            year: document.getElementById('eba-year').value.trim(),
            categoryIndex: document.getElementById('eba-cat').value,
            startIndex: document.getElementById('eba-start').value
        });

        const statusEl = document.getElementById('eba-status');

        document.getElementById('eba-test-btn').onclick = async () => {
            try {
                statusEl.innerText = "Form dolduruluyor...";
                await fillCurrentForm(getConfig());
                statusEl.innerText = "Form dolduruldu! Kontrol edip Kaydet'e basabilirsiniz.";
            } catch (e) {
                statusEl.innerText = e.message;
            }
        };

        document.getElementById('eba-run-btn').onclick = () => {
            if (isRunning) return;
            runAllStudents(getConfig(), statusEl);
        };

        document.getElementById('eba-stop-btn').onclick = () => {
            isRunning = false;
        };
    }

    setTimeout(createPanel, 1500);
})();