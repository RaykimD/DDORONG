const RESET_BINGO_STORAGE_KEY = 'ttorong_reset_bingo_v2';

// A~Z + U, V 총 25칸 알파벳 세트
const RESET_ALPHABETS = [
    'A', 'B', 'C', 'D', 'E',
    'F', 'G', 'H', 'I', 'J',
    'K', 'L', 'M', 'N', 'O',
    'P', 'Q', 'R', 'S', 'T',
    'U', 'V', 'W', 'X', 'Y', 'Z'
].slice(0, 25);

let resetBingoState = {
    letters: [...RESET_ALPHABETS],
    checked: Array(25).fill(false),
    cellResetCount: 0,
    lineResetCount: 0,
    allResetCount: 0,
    prices: {
        cell: '1,000원',
        line: '5,000원',
        all: '10,000원'
    },
    logs: []
};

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

    if (!Array.isArray(resetBingoState.letters) || resetBingoState.letters.length !== 25) {
        resetBingoState.letters = [...RESET_ALPHABETS];
    }
    if (!Array.isArray(resetBingoState.checked) || resetBingoState.checked.length !== 25) {
        resetBingoState.checked = Array(25).fill(false);
    }
    if (!Array.isArray(resetBingoState.logs)) {
        resetBingoState.logs = [];
    }

    renderResetBingo();
}

function saveResetBingo() {
    localStorage.setItem(RESET_BINGO_STORAGE_KEY, JSON.stringify(resetBingoState));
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

/* 알파벳 위치 랜덤 섞기 (관리자 전용) */
function shuffleResetBingoLetters() {
    if (!window.state.isAdmin) return alert('관리자 로그인 후 알파벳을 섞을 수 있습니다.');
    const arr = [...RESET_ALPHABETS];
    for (let i = arr.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    resetBingoState.letters = arr;
    resetBingoState.checked = Array(25).fill(false);
    addResetBingoLog('reset', '알파벳 위치 랜덤 재배치');
    saveResetBingo();
    renderResetBingo();
}

/* 칸 뒤집기 (시청자도 함께 클릭 가능 / 이미 열린 칸을 다시 닫으면 1칸 리셋으로 집계) */
function toggleResetBingoCell(idx) {
    const letter = resetBingoState.letters[idx];
    const wasChecked = resetBingoState.checked[idx];

    resetBingoState.checked[idx] = !wasChecked;

    if (!wasChecked) {
        addResetBingoLog('open', `[${letter}] 칸 뒤집기 (오픈)`);
    } else {
        resetBingoState.cellResetCount += 1;
        addResetBingoLog('reset', `[${letter}] 1칸 리셋 적용`);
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
    addResetBingoLog('reset', `세로 ${colIdx + 1}줄 리셋 실행`);
    saveResetBingo();
    renderResetBingo();
}

/* 전체 리셋 (관리자 전용) */
function resetAllBingoBoard() {
    if (!window.state.isAdmin) return alert('관리자 로그인 후 전체 리셋을 실행할 수 있습니다.');
    if (!confirm('5×5 리셋 빙고판을 전체 리셋하시겠습니까?')) return;

    resetBingoState.checked = Array(25).fill(false);
    resetBingoState.allResetCount += 1;
    addResetBingoLog('reset', '전체 빙고판 리셋 실행');
    saveResetBingo();
    renderResetBingo();
}

/* 리셋 카운트 & 로그 초기화 (새 컨텐츠 시작용) */
function clearResetBingoStatsAndLogs() {
    if (!window.state.isAdmin) return;
    if (!confirm('누적 리셋 횟수와 로그 기록을 초기화하시겠습니까?')) return;

    resetBingoState.cellResetCount = 0;
    resetBingoState.lineResetCount = 0;
    resetBingoState.allResetCount = 0;
    resetBingoState.logs = [];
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

    // 6x6 그리드 생성 (1행: 세로줄 리셋 버튼 5개 / 2~6행: 가로줄 리셋 버튼 + 알파벳 카드 5개)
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

            gridHtml += `
                <div class="reset-card ${isFlipped ? 'flipped' : ''}" onclick="toggleResetBingoCell(${idx})">
                    <div class="reset-card-inner">
                        <div class="reset-card-front">${escapeHtml(letter)}</div>
                        <div class="reset-card-back">
                            <span class="back-letter">${escapeHtml(letter)}</span>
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
        <div class="reset-layout-3col">
            <!-- [좌측] 누적 리셋 상태창 + 스크롤 로그 -->
            <aside class="panel reset-side-panel">
                <div class="reset-stat-box">
                    <div class="reset-stat-title">TOTAL RESETS (누적 리셋)</div>
                    <div class="reset-stat-total">${totalResets}회</div>

                    <div class="reset-stat-breakdown">
                        <div class="reset-sub-stat">
                            <div class="reset-sub-label">1칸 리셋</div>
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
                        ${isAdmin ? `<button class="btn btn-xs" onclick="clearResetBingoStatsAndLogs()" title="횟수 및 로그 초기화">기록 초기화</button>` : ''}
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
                    <div style="display: flex; align-items: center; gap: 8px;">
                        <span class="bingo-percent">${percent}%</span>
                        ${isAdmin ? `
                            <button class="btn btn-sm topbar-hide-obs" onclick="shuffleResetBingoLetters()">🔀 알파벳 섞기</button>
                            <button class="btn btn-sm btn-rose topbar-hide-obs" onclick="resetAllBingoBoard()">🔄 전체 리셋</button>
                        ` : ''}
                    </div>
                </div>

                <div class="progress-track">
                    <div class="progress-fill" style="width: ${percent}%;"></div>
                </div>

                <div class="reset-board-wrap">
                    <div class="reset-grid-6x6">
                        ${gridHtml}
                    </div>
                </div>
            </section>

            <!-- [우측] 리셋 단가 안내판 -->
            <aside class="panel reset-side-panel">
                <div class="reset-price-header">
                    <span style="font-size: 0.92rem; font-weight: 900;">💸 리셋 단가</span>
                    <span style="font-size: 0.72rem; font-weight: 700; color: var(--text-muted);">후원 안내</span>
                </div>

                <div class="reset-price-list">
                    <div class="reset-price-card">
                        <div class="reset-price-label">1칸 리셋</div>
                        ${isAdmin
                            ? `<input type="text" class="reset-price-input" value="${escapeHtml(resetBingoState.prices.cell)}" oninput="updateResetPrice('cell', this.value)" placeholder="예: 1,000원">`
                            : `<div class="reset-price-display">${escapeHtml(resetBingoState.prices.cell)}</div>`
                        }
                    </div>

                    <div class="reset-price-card">
                        <div class="reset-price-label">1줄 리셋</div>
                        ${isAdmin
                            ? `<input type="text" class="reset-price-input" value="${escapeHtml(resetBingoState.prices.line)}" oninput="updateResetPrice('line', this.value)" placeholder="예: 5,000원">`
                            : `<div class="reset-price-display">${escapeHtml(resetBingoState.prices.line)}</div>`
                        }
                    </div>

                    <div class="reset-price-card highlight-all">
                        <div class="reset-price-label">전체 리셋</div>
                        ${isAdmin
                            ? `<input type="text" class="reset-price-input" value="${escapeHtml(resetBingoState.prices.all)}" oninput="updateResetPrice('all', this.value)" placeholder="예: 10,000원">`
                            : `<div class="reset-price-display" style="color: var(--rose-point);">${escapeHtml(resetBingoState.prices.all)}</div>`
                        }
                    </div>
                </div>

                <p style="font-size: 0.75rem; color: var(--text-muted); line-height: 1.45; margin-top: auto;">
                    ※ 단가는 상황별로 자유롭게 수정 가능하며, 방송 송출 화면에 실시간으로 표시됩니다.
                </p>
            </aside>
        </div>
    `;
}

initResetBingo();