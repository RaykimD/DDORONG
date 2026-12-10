const RESET_BINGO_KEY = "ttorong_reset_bingo_v1";

// 25칸 고정: U/V 통합, A~Z 순서대로 배치
const RESET_ALPHABETS = [
    "A", "B", "C", "D", "E",
    "F", "G", "H", "I", "J",
    "K", "L", "M", "N", "O",
    "P", "Q", "R", "S", "T",
    "U/V", "W", "X", "Y", "Z"
];

let resetBingoState = {
    checked: Array(25).fill(false),
    resetCount: 0
};

function loadResetBingo() {
    try {
        const saved = JSON.parse(localStorage.getItem(RESET_BINGO_KEY));
        if (saved && Array.isArray(saved.checked) && saved.checked.length === 25) {
            resetBingoState = saved;
        }
    } catch (e) {}
}

function saveResetBingo() {
    localStorage.setItem(RESET_BINGO_KEY, JSON.stringify(resetBingoState));
}

function renderResetBingo() {
    const container = document.getElementById('mission-panel-reset');
    if (!container) return;

    const checkedCount = resetBingoState.checked.filter(Boolean).length;
    const remainCount = 25 - checkedCount;
    const percent = Math.round((checkedCount / 25) * 100);
    const isAdmin = window.state.isAdmin;

    // 6x6 레이아웃 (상단 세로줄 리셋 버튼 5개 + 좌측 가로줄 리셋 버튼 5개 + 5x5 알파벳 카드)
    let gridHtml = `<div class="reset-corner-badge">5×5</div>`;

    // 상단 세로줄(1~5열) 리셋 버튼
    for (let col = 0; col < 5; col++) {
        gridHtml += `
            <button class="reset-line-btn ${isAdmin ? '' : 'readonly'}" 
                    onclick="resetBingoCol(${col})" title="${col + 1}열 세로줄 리셋">
                ↓ ${col + 1}열 리셋
            </button>
        `;
    }

    // 5행 반복: [가로줄 리셋 버튼] + [해당 행의 5개 알파벳 카드]
    for (let row = 0; row < 5; row++) {
        gridHtml += `
            <button class="reset-line-btn ${isAdmin ? '' : 'readonly'}" 
                    onclick="resetBingoRow(${row})" title="${row + 1}행 가로줄 리셋">
                → ${row + 1}행 리셋
            </button>
        `;

        for (let col = 0; col < 5; col++) {
            const idx = row * 5 + col;
            const isChecked = resetBingoState.checked[idx];
            const label = RESET_ALPHABETS[idx];

            gridHtml += `
                <div class="reset-card ${isChecked ? 'flipped' : ''}" onclick="toggleResetBingoCell(${idx})">
                    <div class="reset-card-inner">
                        <div class="reset-card-front">${label}</div>
                        <div class="reset-card-back">
                            <span class="back-letter">${label}</span>
                            <span class="back-check">✔ 완료</span>
                        </div>
                    </div>
                </div>
            `;
        }
    }

    container.innerHTML = `
        <section class="panel bingo-stage">
            <div class="bingo-progress-header">
                <div class="bingo-progress-info">
                    <span class="bingo-badge">🔄 5×5 알파벳 리셋빙고</span>
                    <span class="mode-pill">누적 리셋 ${resetBingoState.resetCount}회</span>
                    <span class="bingo-counts">달성 ${checkedCount} / 25 (남은 칸 ${remainCount})</span>
                </div>
                <div style="display: flex; align-items: center; gap: 10px;">
                    <span class="bingo-percent">${percent}%</span>
                    ${isAdmin ? `
                        <button class="btn btn-sm btn-danger" onclick="resetAllResetBingo()">💥 전체 리셋</button>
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
    `;
}

function toggleResetBingoCell(idx) {
    if (!window.state.isAdmin) return;
    resetBingoState.checked[idx] = !resetBingoState.checked[idx];
    saveResetBingo();
    renderResetBingo();
}

function resetBingoRow(row) {
    if (!window.state.isAdmin) return;
    for (let col = 0; col < 5; col++) {
        resetBingoState.checked[row * 5 + col] = false;
    }
    resetBingoState.resetCount += 1;
    saveResetBingo();
    renderResetBingo();
}

function resetBingoCol(col) {
    if (!window.state.isAdmin) return;
    for (let row = 0; row < 5; row++) {
        resetBingoState.checked[row * 5 + col] = false;
    }
    resetBingoState.resetCount += 1;
    saveResetBingo();
    renderResetBingo();
}

function resetAllResetBingo() {
    if (!window.state.isAdmin) return;
    if (!confirm("빙고판 전체를 리셋할까요?")) return;
    resetBingoState.checked = Array(25).fill(false);
    resetBingoState.resetCount += 1;
    saveResetBingo();
    renderResetBingo();
}

loadResetBingo();