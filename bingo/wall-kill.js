const WALL_KILL_STORAGE_KEY = 'ttorong_wall_kill_v1';

const WK_MAPS = [
    { name: '에란겔', cls: 'wk-map-erangel' },
    { name: '미라마', cls: 'wk-map-miramar' },
    { name: '태이고', cls: 'wk-map-taego' },
    { name: '비켄디', cls: 'wk-map-vikendi' },
    { name: '론도', cls: 'wk-map-rondo' },
    { name: '데스턴', cls: 'wk-map-taego' },
    { name: '사녹', cls: 'wk-map-sanhok' },
    { name: '파라모', cls: 'wk-map-sanhok' },
    { name: '카라킨', cls: 'wk-map-miramar' }
];

const WK_MINI_MAPS = ['사녹', '파라모', '카라킨'];

function createDefaultWallKillState() {
    return {
        settings: {
            names: ['P1', 'P2', 'P3', 'P4'],
            colors: ['#ffadad', '#ffd6a5', '#caffbf', '#9bf6ff'],
            dies: [300, 200, 100, 0],
            target: 10000,
            winBig: 800,
            winSmall: 500
        },
        rowCount: 30,
        rounds: {}
    };
}

let wallKillState = createDefaultWallKillState();

function initWallKill() {
    const saved = localStorage.getItem(WALL_KILL_STORAGE_KEY);
    if (saved) {
        try {
            const parsed = JSON.parse(saved);
            wallKillState = {
                ...createDefaultWallKillState(),
                ...parsed,
                settings: {
                    ...createDefaultWallKillState().settings,
                    ...(parsed.settings || {})
                }
            };
        } catch (e) {}
    }
    renderWallKill();
}

function saveWallKill() {
    localStorage.setItem(WALL_KILL_STORAGE_KEY, JSON.stringify(wallKillState));
}

/* 전체 점수 및 플레이어별 통계 계산 */
function computeWallKillStats() {
    const { dies, target, winBig, winSmall } = wallKillState.settings;
    let grandTotal = 0;
    let winCount = 0;
    const pK = [0, 0, 0, 0];
    const pDmg = [0, 0, 0, 0];
    const pD = [0, 0, 0, 0];
    const pS = [0, 0, 0, 0];
    const rowTotals = {};

    for (let r = 1; r <= wallKillState.rowCount; r++) {
        const rd = wallKillState.rounds[`r${r}`];
        if (!rd || !rd.map) {
            rowTotals[r] = 0;
            continue;
        }

        let rowS = 0;
        for (let p = 0; p < 4; p++) {
            const stat = (rd.pStats && rd.pStats[p]) || { k: 0, dmg: 0, d: false };
            const k = Number(stat.k || 0);
            const dmg = Number(stat.dmg || 0);
            const d = Boolean(stat.d);

            const score = (k * 100) + dmg - (d ? Number(dies[p] || 0) : 0);
            rowS += score;
            pS[p] += score;
            pK[p] += k;
            pDmg[p] += dmg;
            if (d) pD[p] += 1;
        }

        if (rd.isWin) {
            winCount += 1;
            rowS += WK_MINI_MAPS.includes(rd.map) ? Number(winSmall || 0) : Number(winBig || 0);
        }

        rowTotals[r] = rowS;
        grandTotal += rowS;
    }

    return {
        grandTotal,
        winCount,
        pK,
        pDmg,
        pD,
        pS,
        rowTotals,
        target: Number(target || 10000)
    };
}

/* 대시보드 및 라운드 합계 DOM만 부분 갱신 (입력 중 포커스 유지) */
function refreshWallKillDashboardDOM(prevTotal = null) {
    const stats = computeWallKillStats();

    const totalEl = document.getElementById('wk-v-total');
    const targetEl = document.getElementById('wk-v-target');
    const pctEl = document.getElementById('wk-v-percent');
    const winsEl = document.getElementById('wk-v-wins');
    const remainEl = document.getElementById('wk-v-remain');

    if (totalEl) totalEl.textContent = stats.grandTotal.toLocaleString();
    if (targetEl) targetEl.textContent = stats.target.toLocaleString();

    const rawPct = stats.target > 0 ? Math.min(100, Math.max(0, (stats.grandTotal / stats.target) * 100)) : 0;
    if (pctEl) pctEl.textContent = (rawPct % 1 === 0 ? rawPct : rawPct.toFixed(1)) + '%';
    if (winsEl) winsEl.textContent = stats.winCount;
    if (remainEl) remainEl.textContent = Math.max(0, stats.target - stats.grandTotal).toLocaleString();

    for (let i = 0; i < 4; i++) {
        const barEl = document.getElementById(`wk-bar-${i + 1}`);
        if (barEl) {
            const segPct = (stats.grandTotal > 0 && stats.target > 0)
                ? Math.max(0, (stats.pS[i] / stats.target) * 100)
                : 0;
            barEl.style.width = `${segPct}%`;
            barEl.style.backgroundColor = wallKillState.settings.colors[i];
        }

        const sEl = document.getElementById(`wk-s-${i + 1}`);
        if (sEl) {
            const gross = (stats.pK[i] * 100) + stats.pDmg[i];
            const penalty = stats.pD[i] * Number(wallKillState.settings.dies[i] || 0);
            sEl.textContent = `${stats.pS[i].toLocaleString()} (${gross.toLocaleString()}-${penalty.toLocaleString()})`;
        }
    }

    for (let r = 1; r <= wallKillState.rowCount; r++) {
        const rTotalEl = document.getElementById(`wk-total-${r}`);
        if (rTotalEl) rTotalEl.textContent = (stats.rowTotals[r] || 0).toLocaleString();
    }

    // 목표 점수 100% 돌파 순간 폭죽 + CLEAR 배너
    if (prevTotal !== null && prevTotal < stats.target && stats.grandTotal >= stats.target) {
        triggerWallKillClearCelebration();
    }
}

function triggerWallKillClearCelebration() {
    const card = document.getElementById('wk-dashboard-card');
    if (card) {
        const oldBanner = card.querySelector('.bingo-clear-banner');
        if (oldBanner) oldBanner.remove();

        const banner = document.createElement('div');
        banner.className = 'bingo-clear-banner';
        banner.innerHTML = `
            <div class="bingo-clear-badge" style="font-size:1.45rem; padding:10px 20px;">🎉 CLEAR! 🎉</div>
            <div class="bingo-clear-sub">목표 점수 달성!</div>
        `;
        card.appendChild(banner);
        setTimeout(() => banner.remove(), 3700);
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

/* 설정 변경 핸들러 */
function updateWkName(pIdx, value) {
    if (!window.state.isAdmin) return;
    wallKillState.settings.names[pIdx] = value;
    document.querySelectorAll(`.wk-n-${pIdx + 1}`).forEach(el => {
        el.textContent = value || `P${pIdx + 1}`;
    });
    saveWallKill();
}

function updateWkColor(pIdx, hexColor) {
    if (!window.state.isAdmin) return;
    wallKillState.settings.colors[pIdx] = hexColor;
    saveWallKill();
    renderWallKill();
}

function updateWkSettingNum(field, idxOrNull, value) {
    if (!window.state.isAdmin) return;
    const prevTotal = computeWallKillStats().grandTotal;
    const num = Number(value || 0);
    if (field === 'dies') {
        wallKillState.settings.dies[idxOrNull] = num;
    } else {
        wallKillState.settings[field] = num;
    }
    saveWallKill();
    refreshWallKillDashboardDOM(prevTotal);
}

/* 라운드별 데이터 변경 핸들러 */
function ensureWkRound(r) {
    if (!wallKillState.rounds[`r${r}`]) {
        wallKillState.rounds[`r${r}`] = {
            map: '',
            isWin: false,
            pStats: [
                { k: 0, dmg: 0, d: false },
                { k: 0, dmg: 0, d: false },
                { k: 0, dmg: 0, d: false },
                { k: 0, dmg: 0, d: false }
            ]
        };
    }
    return wallKillState.rounds[`r${r}`];
}

function updateWkRoundMap(r, mapName) {
    const prevTotal = computeWallKillStats().grandTotal;
    const rd = ensureWkRound(r);
    rd.map = mapName;

    const td = document.getElementById(`wk-map-cell-${r}`);
    if (td) {
        const found = WK_MAPS.find(m => m.name === mapName);
        td.className = found ? found.cls : '';
    }

    saveWallKill();
    refreshWallKillDashboardDOM(prevTotal);
}

function updateWkRoundPlayer(r, pIdx, field, value) {
    const prevTotal = computeWallKillStats().grandTotal;
    const rd = ensureWkRound(r);
    if (field === 'd') {
        rd.pStats[pIdx].d = Boolean(value);
    } else {
        rd.pStats[pIdx][field] = Number(value || 0);
    }
    saveWallKill();
    refreshWallKillDashboardDOM(prevTotal);
}

function updateWkRoundWin(r, checked) {
    const prevTotal = computeWallKillStats().grandTotal;
    const rd = ensureWkRound(r);
    rd.isWin = Boolean(checked);
    saveWallKill();
    refreshWallKillDashboardDOM(prevTotal);
}

function addWallKillRound() {
    if (!window.state.isAdmin) return alert('관리자 로그인 후 라운드를 추가할 수 있습니다.');
    wallKillState.rowCount += 1;
    saveWallKill();
    renderWallKill();
}

function resetWallKillSheet() {
    if (!window.state.isAdmin) return alert('관리자 로그인 후 시트를 초기화할 수 있습니다.');
    if (!confirm('벽킬딜 시트지를 초기화하시겠습니까?')) return;
    wallKillState = createDefaultWallKillState();
    saveWallKill();
    renderWallKill();
}

function renderWallKill() {
    const container = document.getElementById('mission-panel-wallkill');
    if (!container) return;

    const isAdmin = window.state.isAdmin;
    const { names, colors, dies, target, winBig, winSmall } = wallKillState.settings;
    const stats = computeWallKillStats();

    const rawPct = stats.target > 0 ? Math.min(100, Math.max(0, (stats.grandTotal / stats.target) * 100)) : 0;
    const pctText = (rawPct % 1 === 0 ? rawPct : rawPct.toFixed(1)) + '%';

    // 라운드 행 HTML 생성
    let rowsHtml = '';
    for (let r = 1; r <= wallKillState.rowCount; r++) {
        const rd = wallKillState.rounds[`r${r}`] || {
            map: '',
            isWin: false,
            pStats: [{ k: 0, dmg: 0, d: false }, { k: 0, dmg: 0, d: false }, { k: 0, dmg: 0, d: false }, { k: 0, dmg: 0, d: false }]
        };
        const mapObj = WK_MAPS.find(m => m.name === rd.map);
        const mapCls = mapObj ? mapObj.cls : '';

        rowsHtml += `
            <tr>
                <td style="font-weight:900;">${r}</td>
                <td id="wk-map-cell-${r}" class="${mapCls}">
                    <select class="wk-map-select" onchange="updateWkRoundMap(${r}, this.value)">
                        <option value="">선택</option>
                        ${WK_MAPS.map(m => `<option value="${m.name}" ${rd.map === m.name ? 'selected' : ''}>${m.name}</option>`).join('')}
                    </select>
                </td>
                ${[0, 1, 2, 3].map(p => {
                    const st = rd.pStats[p] || { k: 0, dmg: 0, d: false };
                    return `
                        <td><input type="number" class="wk-cell-input" value="${st.k || ''}" placeholder="K" oninput="updateWkRoundPlayer(${r}, ${p}, 'k', this.value)"></td>
                        <td><input type="number" class="wk-cell-input" value="${st.dmg || ''}" placeholder="딜" oninput="updateWkRoundPlayer(${r}, ${p}, 'dmg', this.value)"></td>
                        <td><input type="checkbox" ${st.d ? 'checked' : ''} onchange="updateWkRoundPlayer(${r}, ${p}, 'd', this.checked)" style="transform:scale(1.2); cursor:pointer;"></td>
                    `;
                }).join('')}
                <td><input type="checkbox" ${rd.isWin ? 'checked' : ''} onchange="updateWkRoundWin(${r}, this.checked)" style="transform:scale(1.2); cursor:pointer;"></td>
                <td id="wk-total-${r}" style="font-weight:900; background:var(--bg-subtle); font-variant-numeric:tabular-nums;">${(stats.rowTotals[r] || 0).toLocaleString()}</td>
            </tr>
        `;
    }

    container.innerHTML = `
        <div class="wk-layout">
            <!-- [좌측] 고정 대시보드 -->
            <aside class="wk-sidebar">
                <div class="panel" id="wk-dashboard-card" style="padding: 18px; position: relative; overflow: hidden;">
                    <div style="font-size: 0.74rem; font-weight: 900; color: var(--text-muted); letter-spacing: 0.05em;">MISSION PROGRESS</div>
                    <div class="wk-main-score">
                        <span id="wk-v-total">${stats.grandTotal.toLocaleString()}</span>
                        <span style="font-size: 1.15rem; color: var(--text-muted); font-weight: 800;"> / <span id="wk-v-target">${stats.target.toLocaleString()}</span></span>
                    </div>

                    <div class="wk-bar-bg">
                        ${[0, 1, 2, 3].map(i => {
                            const segPct = (stats.grandTotal > 0 && stats.target > 0) ? Math.max(0, (stats.pS[i] / stats.target) * 100) : 0;
                            return `<div id="wk-bar-${i + 1}" class="wk-bar-seg" style="width:${segPct}%; background:${colors[i]};"></div>`;
                        }).join('')}
                        <div class="wk-bar-label" id="wk-v-percent">${pctText}</div>
                    </div>

                    <div>
                        ${[0, 1, 2, 3].map(i => {
                            const gross = (stats.pK[i] * 100) + stats.pDmg[i];
                            const penalty = stats.pD[i] * Number(dies[i] || 0);
                            return `
                                <div class="wk-player-row" style="background:${colors[i]};">
                                    <span class="wk-player-name wk-n-${i + 1}">${escapeHtml(names[i])}</span>
                                    <span id="wk-s-${i + 1}" class="wk-player-detail">${stats.pS[i].toLocaleString()} (${gross.toLocaleString()}-${penalty.toLocaleString()})</span>
                                </div>
                            `;
                        }).join('')}
                    </div>

                    <div style="margin-top: 12px; padding-top: 12px; border-top: 1px solid var(--border-color); display: flex; justify-content: space-between; font-weight: 900; font-size: 0.9rem;">
                        <span>🍗 치킨: <span id="wk-v-wins" style="color: var(--pubg-green);">${stats.winCount}</span>회</span>
                        <span style="color: var(--pubg-red);">남은: <span id="wk-v-remain">${Math.max(0, stats.target - stats.grandTotal).toLocaleString()}</span></span>
                    </div>
                </div>

                ${isAdmin ? `
                    <button class="btn btn-sm btn-rose topbar-hide-obs" style="width:100%; justify-content:center;" onclick="resetWallKillSheet()">
                        🧹 시트지 초기화
                    </button>
                ` : ''}
            </aside>

            <!-- [우측] 설정 테이블 + 라운드 기록 테이블 -->
            <div class="wk-content">
                <div class="wk-table-wrap">
                    <table class="wk-table">
                        <tr>
                            <th style="width:70px;">설정</th>
                            ${[0, 1, 2, 3].map(i => `
                                <th style="background:${colors[i]}; color:#111827;">
                                    ${isAdmin ? `
                                        <div style="display:flex; align-items:center; justify-content:center; gap:4px;">
                                            <input type="text" class="wk-input" style="width:72%; background:rgba(255,255,255,0.75); color:#111827;" value="${escapeHtml(names[i])}" oninput="updateWkName(${i}, this.value)">
                                            <input type="color" value="${colors[i]}" onchange="updateWkColor(${i}, this.value)" style="width:22px; height:22px; border:none; background:transparent; cursor:pointer; padding:0;" title="팀 색상 변경">
                                        </div>
                                    ` : `<span>${escapeHtml(names[i])}</span>`}
                                </th>
                            `).join('')}
                            <th style="width:220px;">목표 점수 & 치킨 점수</th>
                        </tr>
                        <tr>
                            <td style="font-weight:800;">데스 차감</td>
                            ${[0, 1, 2, 3].map(i => `
                                <td>
                                    ${isAdmin
                                        ? `<input type="number" class="wk-input" style="width:68px;" value="${dies[i]}" oninput="updateWkSettingNum('dies', ${i}, this.value)">`
                                        : `<strong>-${dies[i]}</strong>`
                                    }
                                </td>
                            `).join('')}
                            <td style="text-align:left; padding:8px 12px; line-height:1.9; font-weight:800; font-size:0.8rem;">
                                목표: ${isAdmin ? `<input type="number" class="wk-input" style="width:78px;" value="${target}" oninput="updateWkSettingNum('target', null, this.value)">` : `${target.toLocaleString()}`}<br>
                                배틀: ${isAdmin ? `<input type="number" class="wk-input" style="width:54px;" value="${winBig}" oninput="updateWkSettingNum('winBig', null, this.value)">` : winBig}
                                 미니: ${isAdmin ? `<input type="number" class="wk-input" style="width:54px;" value="${winSmall}" oninput="updateWkSettingNum('winSmall', null, this.value)">` : winSmall}
                            </td>
                        </tr>
                    </table>
                </div>

                <div class="wk-table-wrap">
                    <table class="wk-table">
                        <thead>
                            <tr>
                                <th rowspan="2" style="width:42px;">R</th>
                                <th rowspan="2" style="width:94px;">맵</th>
                                ${[0, 1, 2, 3].map(i => `
                                    <th colspan="3" class="wk-n-${i + 1}" style="background:${colors[i]}; color:#111827;">${escapeHtml(names[i])}</th>
                                `).join('')}
                                <th rowspan="2" style="width:42px;">🍗</th>
                                <th rowspan="2" style="width:68px;">합계</th>
                            </tr>
                            <tr>
                                ${[0, 1, 2, 3].map(() => `
                                    <th style="font-size:0.72rem; color:var(--text-muted);">킬</th>
                                    <th style="font-size:0.72rem; color:var(--text-muted);">딜</th>
                                    <th style="font-size:0.72rem; color:var(--text-muted);">데스</th>
                                `).join('')}
                            </tr>
                        </thead>
                        <tbody>
                            ${rowsHtml}
                        </tbody>
                    </table>
                </div>

                ${isAdmin ? `
                    <button class="btn btn-sm topbar-hide-obs" style="width:100%; justify-content:center; border-style:dashed; padding:10px;" onclick="addWallKillRound()">
                        + 다음 라운드 추가 (+ Add Round)
                    </button>
                ` : ''}
            </div>
        </div>
    `;
}

initWallKill();