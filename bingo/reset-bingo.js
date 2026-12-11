const RESET_BINGO_STORAGE_KEY = 'ttorong_reset_bingo_v3';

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
    cellResetCount: 0,
    lineResetCount: 0,
    allResetCount: 0,
    prices: {
        cell: '100개',
        line: '500개',
        all: '1,000개'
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

    // 항상 26자(U/V 통합, Z 포함) 고정 순서 유지
    resetBingoState.letters = [...RESET_ALPHABETS];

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

/* 칸 뒤집기 (시청자도 함께 클릭 가능 / 이미 열린 칸을 다시 닫으면 1개 리셋으로 집계) */
function toggleResetBingoCell(idx) {
    const letter = resetBingoState.letters[idx];
    const wasChecked = resetBingoState.checked[idx];

    resetBingoState.checked[idx] = !wasChecked;

    if (!wasChecked) {
        addResetBingoLog('open', `[${letter}] 칸 뒤집기 (오픈)`);
    } else {
        resetBingoState.cellResetCount += 1;
        addResetBingoLog('reset', `[${letter}] 1개 리셋 적용`);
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

/* 전체 리셋 (진행 중 후원 미션으로 전체 빙고판을 덮을 때 - 누적 횟수 증가) */
function resetAllBingoBoard() {
    if (!window.state.isAdmin) return alert('관리자 로그인 후 전체 리셋을 실행할 수 있습니다.');
    if (!confirm('전체 리셋 후원을 적용해 빙고판을 모두 덮으시겠습니까?')) return;

    resetBingoState.checked = Array(25).fill(false);
    resetBingoState.allResetCount += 1;
    addResetBingoLog('reset', '💥 전체 리셋 후원 발동!');
    saveResetBingo();
    renderResetBingo();
}

/* 기록 초기화 및 재시작 (컨텐츠를 처음부터 새로 시작할 때 판·카운트·로그 전부 리셋) */
function restartResetBingoFresh() {
    if (!window.state.isAdmin) return;
    if (!confirm('누적 리셋 횟수, 로그, 빙고판을 모두 초기화하고 새로 시작하시겠습니까?')) return;

    resetBingoState.checked = Array(25).fill(false);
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
        <div class="reset-layout-3col">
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
                        ${isAdmin ? `<button class="btn btn-xs" onclick="restartResetBingoFresh()" title="횟수·로그·빙고판 전체 초기화">🔄 기록 초기화 및 재시작</button>` : ''}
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
                            <button class="btn btn-sm btn-rose topbar-hide-obs" onclick="resetAllBingoBoard()">💥 전체 리셋</button>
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

            <!-- [우측] 방송용 리셋 단가 메뉴판 -->
            <aside class="panel reset-side-panel">
                <div class="reset-price-header">
                    <span style="font-size: 0.95rem; font-weight: 900;">🎈 리셋 후원 메뉴판</span>
                    <span style="font-size: 0.72rem; font-weight: 800; color: var(--rose-point);">LIVE 단가</span>
                </div>

                <div class="reset-price-list">
                    <!-- 1개 리셋 -->
                    <div class="reset-menu-card tier-cell">
                        <div class="reset-menu-top">
                            <div class="reset-menu-icon">🎯</div>
                            <div class="reset-menu-title-wrap">
                                <div class="reset-menu-tier-tag">SINGLE RESET</div>
                                <div class="reset-menu-name">1개 리셋</div>
                            </div>
                        </div>
                        <div class="reset-menu-price-row">
                            <span class="reset-menu-balloon">🎈</span>
                            ${isAdmin
                                ? `<input type="text" class="reset-menu-input" value="${escapeHtml(resetBingoState.prices.cell)}" oninput="updateResetPrice('cell', this.value)" placeholder="100개">`
                                : `<span class="reset-menu-price-text">${escapeHtml(resetBingoState.prices.cell)}</span>`
                            }
                        </div>
                        <div class="reset-menu-desc">└ 원하는 알파벳 1칸 즉시 다시 덮기!</div>
                    </div>

                    <!-- 1줄 리셋 -->
                    <div class="reset-menu-card tier-line">
                        <div class="reset-menu-top">
                            <div class="reset-menu-icon">⚡</div>
                            <div class="reset-menu-title-wrap">
                                <div class="reset-menu-tier-tag">LINE RESET</div>
                                <div class="reset-menu-name">1줄 리셋</div>
                            </div>
                        </div>
                        <div class="reset-menu-price-row">
                            <span class="reset-menu-balloon">🎈</span>
                            ${isAdmin
                                ? `<input type="text" class="reset-menu-input" value="${escapeHtml(resetBingoState.prices.line)}" oninput="updateResetPrice('line', this.value)" placeholder="500개">`
                                : `<span class="reset-menu-price-text">${escapeHtml(resetBingoState.prices.line)}</span>`
                            }
                        </div>
                        <div class="reset-menu-desc">└ 가로 또는 세로 1줄 통째로 초기화!</div>
                    </div>

                    <!-- 전체 리셋 -->
                    <div class="reset-menu-card tier-all">
                        <div class="reset-menu-top">
                            <div class="reset-menu-icon">💣</div>
                            <div class="reset-menu-title-wrap">
                                <div class="reset-menu-tier-tag">ALL CLEAR RESET</div>
                                <div class="reset-menu-name">전체 리셋</div>
                            </div>
                        </div>
                        <div class="reset-menu-price-row">
                            <span class="reset-menu-balloon">🎈</span>
                            ${isAdmin
                                ? `<input type="text" class="reset-menu-input" value="${escapeHtml(resetBingoState.prices.all)}" oninput="updateResetPrice('all', this.value)" placeholder="1,000개">`
                                : `<span class="reset-menu-price-text">${escapeHtml(resetBingoState.prices.all)}</span>`
                            }
                        </div>
                        <div class="reset-menu-desc">└ 판 전체 태초마을행! 처음부터 다시!</div>
                    </div>
                </div>
            </aside>
        </div>
    `;
}

initResetBingo();