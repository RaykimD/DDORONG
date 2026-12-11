const RESET_BINGO_STORAGE_KEY = 'ttorong_reset_bingo_v4';

// 알파벳 26자를 25칸에 모두 담기 위해 U/V를 한 칸으로 통합 + Z 포함
const RESET_ALPHABETS = [
    'A', 'B', 'C', 'D', 'E',
    'F', 'G', 'H', 'I', 'J',
    'K', 'L', 'M', 'N', 'O',
    'P', 'Q', 'R', 'S', 'T',
    'U/V', 'W', 'X', 'Y', 'Z'
];

let resetBingoState = {
    letters: [...RESET_ALPHABETS],
    checked: Array(25).fill(false),
    accentColor: '#d64566',
    cellResetCount: 0,
    lineResetCount: 0,
    allResetCount: 0,
    clearAt: null, // 100% 클리어 후 자동 초기화 예정 시각 (timestamp)
    prices: {
        cell: '100개',
        line: '500개',
        all: '1,000개'
    },
    logs: []
};

let resetBingoTimer = null;

function initResetBingo() {
    const saved = localStorage.getItem(RESET_BINGO_STORAGE_KEY);
    if (saved) {
        try {
            const parsed = JSON.parse(saved);
            resetBingoState = {
                ...resetBingoState,
                ...parsed,
                prices: { ...resetBingoState.prices, ...(parsed.prices || {}) }
            };
        } catch (e) {}
    }

    resetBingoState.letters = [...RESET_ALPHABETS];

    if (!Array.isArray(resetBingoState.checked) || resetBingoState.checked.length !== 25) {
        resetBingoState.checked = Array(25).fill(false);
    }
    if (!Array.isArray(resetBingoState.logs)) {
        resetBingoState.logs = [];
    }

    checkResetBingoAutoSchedule();
    renderResetBingo();
}

function saveResetBingo() {
    localStorage.setItem(RESET_BINGO_STORAGE_KEY, JSON.stringify(resetBingoState));
}

/* 1분 경과 시 25칸 빙고판 자동 초기화 스케줄 체크 */
function checkResetBingoAutoSchedule() {
    if (resetBingoTimer) {
        clearInterval(resetBingoTimer);
        resetBingoTimer = null;
    }
    if (!resetBingoState.clearAt) return;

    if (Date.now() >= resetBingoState.clearAt) {
        resetBingoState.checked = Array(25).fill(false);
        resetBingoState.clearAt = null;
        saveResetBingo();
        renderResetBingo();
        return;
    }

    resetBingoTimer = setInterval(() => {
        const remainSec = Math.ceil((resetBingoState.clearAt - Date.now()) / 1000);
        const cdEl = document.getElementById('reset-clear-countdown');
        if (cdEl) cdEl.textContent = `${Math.max(0, remainSec)}초 후 빙고판이 자동 초기화됩니다...`;

        if (remainSec <= 0) {
            clearInterval(resetBingoTimer);
            resetBingoTimer = null;
            resetBingoState.checked = Array(25).fill(false);
            resetBingoState.clearAt = null;
            addResetBingoLog('reset', '1분 경과 자동 판 초기화 완료');
            saveResetBingo();
            renderResetBingo();
        }
    }, 500);
}

function addResetBingoLog(type, message) {
    const d = new Date();
    const timeStr = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}:${String(d.getSeconds()).padStart(2, '0')}`;
    resetBingoState.logs.unshift({
        type, // 'open' | 'reset'
        text: `[${timeStr}] ${message}`
    });
    if (resetBingoState.logs.length > 80) {
        resetBingoState.logs.length = 80;
    }
}

/* 팔레트 색상 변경 (뒤집힌 빙고판 칸 + 좌측 누적 리셋 숫자 동시 적용) */
function setResetBingoAccentColor(hexColor) {
    if (!window.state.isAdmin) return;
    resetBingoState.accentColor = hexColor;
    saveResetBingo();
    renderResetBingo();
}

/* 100% 완성 시 CLEAR 배너 + 폭죽 연출 */
function triggerResetBingoClearCelebration() {
    const boardWrap = document.getElementById('reset-board-wrap');
    if (boardWrap) {
        const oldBanner = boardWrap.querySelector('.bingo-clear-banner');
        if (oldBanner) oldBanner.remove();

        const banner = document.createElement('div');
        banner.className = 'bingo-clear-banner';
        banner.innerHTML = `
            <div class="bingo-clear-badge">🎉 CLEAR! 🎉</div>
            <div class="bingo-clear-sub" id="reset-clear-countdown">60초 후 빙고판이 자동 초기화됩니다...</div>
        `;
        boardWrap.appendChild(banner);
    }

    const colors = ['#ff4d79', '#ffbe0b', '#3a86ff', '#06d6a0', '#8338ec', '#fb5607', '#ff85a1'];
    for (let i = 0; i < 95; i++) {
        const piece = document.createElement('div');
        piece.className = 'confetti-piece';
        piece.style.left = `${Math.random() * 100}vw`;
        piece.style.backgroundColor = colors[Math.floor(Math.random() * colors.length)];
        piece.style.width = `${6 + Math.random() * 7}px`;
        piece.style.height = `${10 + Math.random() * 10}px`;
        piece.style.setProperty('--drift', `${(Math.random() - 0.5) * 240}px`);

        const duration = 2.0 + Math.random() * 1.6;
        const delay = Math.random() * 0.45;
        piece.style.animationDuration = `${duration}s`;
        piece.style.animationDelay = `${delay}s`;

        document.body.appendChild(piece);
        setTimeout(() => piece.remove(), (duration + delay) * 1000 + 100);
    }
}

/* 칸 뒤집기 (시청자도 함께 클릭 가능 / 이미 열린 칸을 다시 닫으면 1개 리셋으로 집계) */
function toggleResetBingoCell(idx) {
    const letter = resetBingoState.letters[idx];
    const wasChecked = resetBingoState.checked[idx];
    const wasAllChecked = resetBingoState.checked.every(Boolean);

    resetBingoState.checked[idx] = !wasChecked;
    const isNowAllChecked = resetBingoState.checked.every(Boolean);

    if (!wasChecked) {
        addResetBingoLog('open', `[${letter}] 칸 뒤집기 (오픈)`);
    } else {
        resetBingoState.cellResetCount += 1;
        addResetBingoLog('reset', `[${letter}] 1개 리셋 적용`);
    }

    if (!wasAllChecked && isNowAllChecked) {
        resetBingoState.clearAt = Date.now() + 60000;
        saveResetBingo();
        renderResetBingo();
        triggerResetBingoClearCelebration();
        checkResetBingoAutoSchedule();
        return;
    } else if (!isNowAllChecked && resetBingoState.clearAt) {
        resetBingoState.clearAt = null;
        checkResetBingoAutoSchedule();
    }

    saveResetBingo();
    renderResetBingo();
}

/* 가로 1줄 리셋 (관리자 전용) */
function resetBingoRow(rowIdx) {
    if (!window.state.isAdmin) return alert('관리자 로그인 후 줄 리셋을 실행할 수 있습니다.');
    let clearedAny = false;
    for (let c = 0; c < 5; c++) {
        const idx = rowIdx * 5 + c;
        if (resetBingoState.checked[idx]) {
            resetBingoState.checked[idx] = false;
            clearedAny = true;
        }
    }
    if (!clearedAny) return;

    resetBingoState.lineResetCount += 1;
    resetBingoState.clearAt = null;
    checkResetBingoAutoSchedule();
    addResetBingoLog('reset', `가로 ${rowIdx + 1}줄 리셋 실행`);
    saveResetBingo();
    renderResetBingo();
}

/* 세로 1줄 리셋 (관리자 전용) */
function resetBingoCol(colIdx) {
    if (!window.state.isAdmin) return alert('관리자 로그인 후 줄 리셋을 실행할 수 있습니다.');
    let clearedAny = false;
    for (let r = 0; r < 5; r++) {
        const idx = r * 5 + colIdx;
        if (resetBingoState.checked[idx]) {
            resetBingoState.checked[idx] = false;
            clearedAny = true;
        }
    }
    if (!clearedAny) return;

    resetBingoState.lineResetCount += 1;
    resetBingoState.clearAt = null;
    checkResetBingoAutoSchedule();
    addResetBingoLog('reset', `세로 ${colIdx + 1}줄 리셋 실행`);
    saveResetBingo();
    renderResetBingo();
}

/* 전체 리셋 (진행 중 후원 미션으로 전체 빙고판을 덮을 때 - 누적 횟수 증가) */
function resetAllBingoBoard() {
    if (!window.state.isAdmin) return alert('관리자 로그인 후 전체 리셋을 실행할 수 있습니다.');
    if (!confirm('전체 리셋 후원을 적용해 빙고판을 모두 덮으시겠습니까?')) return;

    resetBingoState.checked = Array(25).fill(false);
    resetBingoState.allResetCount += 1;
    resetBingoState.clearAt = null;
    checkResetBingoAutoSchedule();
    addResetBingoLog('reset', '전체 리셋 후원 발동!');
    saveResetBingo();
    renderResetBingo();
}

/* 기록 초기화 및 재시작 */
function restartResetBingoFresh() {
    if (!window.state.isAdmin) return;
    if (!confirm('누적 리셋 횟수, 로그, 빙고판을 모두 초기화하고 새로 시작하시겠습니까?')) return;

    resetBingoState.checked = Array(25).fill(false);
    resetBingoState.cellResetCount = 0;
    resetBingoState.lineResetCount = 0;
    resetBingoState.allResetCount = 0;
    resetBingoState.clearAt = null;
    resetBingoState.logs = [];
    checkResetBingoAutoSchedule();
    saveResetBingo();
    renderResetBingo();
}

/* 우측 리셋 단가 입력 변경 */
function updateResetPrice(key, value) {
    if (!window.state.isAdmin) return;
    resetBingoState.prices[key] = value;
    saveResetBingo();
}

function renderResetBingo() {
    const container = document.getElementById('mission-panel-reset');
    if (!container) return;

    const isAdmin = window.state.isAdmin;
    const checkedCount = resetBingoState.checked.filter(Boolean).length;
    const percent = Math.round((checkedCount / 25) * 100);
    const totalResets = (resetBingoState.cellResetCount || 0) + (resetBingoState.lineResetCount || 0) + (resetBingoState.allResetCount || 0);
    const accent = resetBingoState.accentColor || '#d64566';

    let gridHtml = `<div class="reset-corner-badge">줄 리셋</div>`;
    for (let c = 0; c < 5; c++) {
        gridHtml += `
            <button class="reset-line-btn ${isAdmin ? '' : 'readonly'}" onclick="resetBingoCol(${c})" title="세로 ${c + 1}열 리셋">
                ↓ ${c + 1}열
            </button>
        `;
    }

    for (let r = 0; r < 5; r++) {
        gridHtml += `
            <button class="reset-line-btn ${isAdmin ? '' : 'readonly'}" onclick="resetBingoRow(${r})" title="가로 ${r + 1}행 리셋">
                → ${r + 1}행
            </button>
        `;
        for (let c = 0; c < 5; c++) {
            const idx = r * 5 + c;
            const letter = resetBingoState.letters[idx];
            const isFlipped = resetBingoState.checked[idx];
            const fontSizeStyle = letter.length >= 3 ? 'font-size: 1.08rem;' : '';

            gridHtml += `
                <div class="reset-card ${isFlipped ? 'flipped' : ''}" onclick="toggleResetBingoCell(${idx})">
                    <div class="reset-card-inner">
                        <div class="reset-card-front" style="${fontSizeStyle}">${escapeHtml(letter)}</div>
                        <div class="reset-card-back">
                            <span class="back-letter" style="${letter.length >= 3 ? 'font-size: 1rem;' : ''}">${escapeHtml(letter)}</span>
                            <span class="back-check">✔ 완료</span>
                        </div>
                    </div>
                </div>
            `;
        }
    }

    const logsHtml = resetBingoState.logs.length > 0
        ? resetBingoState.logs.map(item => `
            <div class="reset-log-item ${item.type === 'reset' ? 'log-reset-action' : 'log-open'}">
                ${escapeHtml(item.text)}
            </div>
        `).join('')
        : `<div style="text-align:center; color:var(--text-muted); font-size:0.76rem; padding:24px 8px;">아직 기록된 로그가 없습니다.</div>`;

    container.innerHTML = `
        <div class="reset-layout-3col" style="--reset-accent: ${accent};">
            <!-- [좌측] 누적 리셋 상태창 + 스크롤 로그 -->
            <aside class="panel reset-side-panel">
                <div class="reset-stat-box">
                    <div class="reset-stat-title">TOTAL RESETS (누적 리셋)</div>
                    <div class="reset-stat-total">${totalResets}회</div>

                    <div class="reset-stat-breakdown">
                        <div class="reset-sub-stat">
                            <div class="reset-sub-label">1개 리셋</div>
                            <div class="reset-sub-val">${resetBingoState.cellResetCount || 0}회</div>
                        </div>
                        <div class="reset-sub-stat">
                            <div class="reset-sub-label">1줄 리셋</div>
                            <div class="reset-sub-val">${resetBingoState.lineResetCount || 0}회</div>
                        </div>
                        <div class="reset-sub-stat">
                            <div class="reset-sub-label">전체 리셋</div>
                            <div class="reset-sub-val">${resetBingoState.allResetCount || 0}회</div>
                        </div>
                    </div>
                </div>

                <div class="reset-log-box">
                    <div class="reset-log-header">
                        <span>📜 진행 및 리셋 로그</span>
                        ${isAdmin ? `<button class="btn btn-xs reset-log-header-btn" onclick="restartResetBingoFresh()" title="횟수·로그·빙고판 전체 초기화">🔄 기록 초기화 및 재시작</button>` : ''}
                    </div>
                    <div class="reset-log-list">
                        ${logsHtml}
                    </div>
                </div>
            </aside>

            <!-- [중앙] 5x5 알파벳 리셋 빙고판 -->
            <section class="panel reset-center-panel">
                <div class="bingo-progress-header">
                    <div class="bingo-progress-info">
                        <span class="bingo-counts">완료 ${checkedCount} / 25칸 (남은 ${25 - checkedCount}칸)</span>
                    </div>
                    <div style="display: flex; align-items: center; gap: 10px; flex-wrap: wrap;">
                        ${isAdmin ? `
                            <label class="topbar-hide-obs" style="display:inline-flex; align-items:center; gap:5px; font-size:0.78rem; font-weight:700; color:var(--text-secondary); cursor:pointer;">
                                🎨 색상:
                                <input type="color" value="${accent}" onchange="setResetBingoAccentColor(this.value)" style="width:28px; height:22px; border:1px solid var(--border-strong); border-radius:4px; padding:0; background:transparent; cursor:pointer;">
                            </label>
                        ` : ''}
                        <span class="bingo-percent" style="color: ${accent};">${percent}%</span>
                        ${isAdmin ? `
                            <button class="btn btn-sm btn-reset-all-vivid topbar-hide-obs" onclick="resetAllBingoBoard()">🔄 전체 리셋</button>
                        ` : ''}
                    </div>
                </div>

                <div class="progress-track">
                    <div class="progress-fill" style="width: ${percent}%; background: ${accent};"></div>
                </div>

                <div class="reset-board-wrap" id="reset-board-wrap" style="position: relative;">
                    <div class="reset-grid-6x6">
                        ${gridHtml}
                    </div>
                </div>
            </section>

            <!-- [우측] 선명한 컬러 리셋 단가 메뉴판 -->
            <aside class="panel reset-side-panel">
                <div class="reset-price-header">
                    <span style="font-size: 0.95rem; font-weight: 900;">🎈 리셋 단가표</span>
                </div>

                <div class="reset-price-list">
                    <div class="reset-menu-card tier-cell">
                        <div class="reset-menu-row-top">
                            <span class="reset-menu-name">1개 리셋</span>
                            <span class="reset-menu-badge">선택 1칸</span>
                        </div>
                        <div class="reset-menu-price-box">
                            <span>🎈</span>
                            ${isAdmin
                                ? `<input type="text" class="reset-menu-input" style="width: ${Math.max(4, (resetBingoState.prices.cell || '100개').length + 1)}ch;" value="${escapeHtml(resetBingoState.prices.cell)}" oninput="this.style.width = Math.max(4, this.value.length + 1) + 'ch'; updateResetPrice('cell', this.value);" placeholder="100개">`
                                : `<span class="reset-menu-price-text">${escapeHtml(resetBingoState.prices.cell)}</span>`
                            }
                        </div>
                    </div>

                    <div class="reset-menu-card tier-line">
                        <div class="reset-menu-row-top">
                            <span class="reset-menu-name">1줄 리셋</span>
                            <span class="reset-menu-badge">가로·세로 1줄</span>
                        </div>
                        <div class="reset-menu-price-box">
                            <span>🎈</span>
                            ${isAdmin
                                ? `<input type="text" class="reset-menu-input" style="width: ${Math.max(4, (resetBingoState.prices.line || '500개').length + 1)}ch;" value="${escapeHtml(resetBingoState.prices.line)}" oninput="this.style.width = Math.max(4, this.value.length + 1) + 'ch'; updateResetPrice('line', this.value);" placeholder="500개">`
                                : `<span class="reset-menu-price-text">${escapeHtml(resetBingoState.prices.line)}</span>`
                            }
                        </div>
                    </div>

                    <div class="reset-menu-card tier-all">
                        <div class="reset-menu-row-top">
                            <span class="reset-menu-name">전체 리셋</span>
                            <span class="reset-menu-badge" style="color: #e11d48;">25칸 전체</span>
                        </div>
                        <div class="reset-menu-price-box">
                            <span>🎈</span>
                            ${isAdmin
                                ? `<input type="text" class="reset-menu-input" style="width: ${Math.max(4, (resetBingoState.prices.all || '1,000개').length + 1)}ch;" value="${escapeHtml(resetBingoState.prices.all)}" oninput="this.style.width = Math.max(4, this.value.length + 1) + 'ch'; updateResetPrice('all', this.value);" placeholder="1,000개">`
                                : `<span class="reset-menu-price-text">${escapeHtml(resetBingoState.prices.all)}</span>`
                            }
                        </div>
                    </div>
                </div>
            </aside>
        </div>
    `;
}

initResetBingo();