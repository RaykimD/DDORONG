const BOMB_BINGO_KEY = "ttorong_bomb_bingo_v1";

let bombBingoState = {
    bombHistory: {}, // { [centerIndex]: [affectedIndices...] }
    logs: [],        // ["[14:20:05] 45번 설치", ...]
    themeColor: "#d64566"
};

function loadBombBingo() {
    try {
        const saved = JSON.parse(localStorage.getItem(BOMB_BINGO_KEY));
        if (saved && typeof saved.bombHistory === 'object') {
            bombBingoState = {
                bombHistory: saved.bombHistory || {},
                logs: Array.isArray(saved.logs) ? saved.logs : [],
                themeColor: saved.themeColor || "#d64566"
            };
        }
    } catch (e) {}
}

function saveBombBingo() {
    localStorage.setItem(BOMB_BINGO_KEY, JSON.stringify(bombBingoState));
}

function getBombActiveSet() {
    const activeSet = new Set();
    Object.values(bombBingoState.bombHistory).forEach(targets => {
        if (Array.isArray(targets)) {
            targets.forEach(idx => activeSet.add(idx));
        }
    });
    return activeSet;
}

function renderBombBingo() {
    const container = document.getElementById('mission-panel-bomb');
    if (!container) return;

    const activeSet = getBombActiveSet();
    const filledCount = activeSet.size;
    const remainCount = 100 - filledCount;
    const percent = filledCount; // 100칸 기준이므로 채운 칸 수 = 퍼센트
    const isAdmin = window.state.isAdmin;

    let cellsHtml = '';
    for (let i = 0; i < 100; i++) {
        const isActive = activeSet.has(i);
        const isOrigin = Boolean(bombBingoState.bombHistory[i]);
        const activeStyle = isActive ? `style="background: ${bombBingoState.themeColor}; border-color: ${bombBingoState.themeColor}; color: #fff;"` : '';

        cellsHtml += `
            <div class="bomb-cell ${isActive ? 'active' : ''}" ${activeStyle} onclick="handleBombCellClick(${i})">
                ${isOrigin ? `<span class="bomb-origin-icon">💣</span>` : ''}
                <span>${i + 1}</span>
            </div>
        `;
    }

    const logsHtml = bombBingoState.logs.length > 0
        ? bombBingoState.logs.slice().reverse().slice(0, 60).map(log => {
            const isInstall = log.includes('설치');
            return `<div class="bomb-log-item ${isInstall ? 'install' : 'remove'}">${escapeHtml(log)}</div>`;
        }).join('')
        : `<div class="bomb-log-empty">아직 폭탄 설치/해제 기록이 없습니다.</div>`;

    container.innerHTML = `
        <div class="bomb-layout">
            <!-- 좌측 대시보드 & 실시간 폭탄 로그 -->
            <aside class="panel bomb-sidebar">
                <div class="bomb-score-box">
                    <div class="bomb-score-label">MISSION PROGRESS</div>
                    <div class="bomb-score-num" style="color: ${bombBingoState.themeColor};">
                        ${filledCount} <span style="font-size:1.1rem; color:var(--text-muted);">/ ${remainCount}</span>
                    </div>
                    <div class="bomb-score-sub">채운 칸 / 남은 칸 (${percent}%)</div>
                </div>

                <div class="bomb-log-box">
                    <div class="bomb-log-header">BOMB LOGS (Recent)</div>
                    <div class="bomb-log-list">${logsHtml}</div>
                </div>

                ${isAdmin ? `
                    <button class="btn btn-danger" style="width:100%;" onclick="resetBombBingoAll()">
                        🧹 폭탄 빙고 초기화
                    </button>
                ` : ''}
            </aside>

            <!-- 우측 10x10 폭탄 빙고판 -->
            <section class="panel bomb-board-panel">
                <div class="bomb-topbar">
                    <div style="display:flex; align-items:center; gap:8px;">
                        <span class="bingo-badge">💣 10×10 폭탄빙고</span>
                        ${isAdmin ? `
                            <label style="font-size:0.8rem; font-weight:700; color:var(--text-secondary); display:flex; align-items:center; gap:5px; cursor:pointer;">
                                🎨 색상:
                                <input type="color" value="${bombBingoState.themeColor}" onchange="changeBombThemeColor(this.value)"
                                       style="width:24px; height:24px; border:none; background:none; cursor:pointer;">
                            </label>
                        ` : ''}
                    </div>
                    <span style="font-size:0.78rem; font-weight:700; color:var(--rose-point);">
                        💣 표시 칸 클릭 시 해당 십자(+) 폭발이 해제됩니다
                    </span>
                </div>

                <div class="progress-track" style="margin-bottom: 14px;">
                    <div class="progress-fill" style="width: ${percent}%; background: ${bombBingoState.themeColor};"></div>
                </div>

                <div class="bomb-grid-10x10">
                    ${cellsHtml}
                </div>
            </section>
        </div>
    `;
}

function handleBombCellClick(index) {
    if (!window.state.isAdmin) return;

    const cellNum = index + 1;
    const timeStr = new Date().toLocaleTimeString('ko-KR', {
        hour12: false,
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit'
    });

    if (bombBingoState.bombHistory[index]) {
        // 이미 폭탄이 설치된 중심 칸을 누르면 해제
        delete bombBingoState.bombHistory[index];
        bombBingoState.logs.push(`[${timeStr}] ${cellNum}번 해제`);
    } else {
        // 신규 폭탄 설치: 본인 + 상하좌우 십자(+) 범위 계산
        const row = Math.floor(index / 10);
        const col = index % 10;
        const targets = [index];

        if (row > 0) targets.push(index - 10);
        if (row < 9) targets.push(index + 10);
        if (col > 0) targets.push(index - 1);
        if (col < 9) targets.push(index + 1);

        bombBingoState.bombHistory[index] = targets;
        bombBingoState.logs.push(`[${timeStr}] ${cellNum}번 설치`);
    }

    if (bombBingoState.logs.length > 100) {
        bombBingoState.logs = bombBingoState.logs.slice(-100);
    }

    saveBombBingo();
    renderBombBingo();
}

function changeBombThemeColor(color) {
    if (!window.state.isAdmin) return;
    bombBingoState.themeColor = color;
    saveBombBingo();
    renderBombBingo();
}

function resetBombBingoAll() {
    if (!window.state.isAdmin) return;
    if (!confirm("폭탄 빙고 데이터를 모두 초기화할까요?")) return;
    bombBingoState.bombHistory = {};
    bombBingoState.logs = [];
    saveBombBingo();
    renderBombBingo();
}

loadBombBingo();