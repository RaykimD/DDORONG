const WALL_KILL_STORAGE_KEY = 'ttorong_wall_kill_v2';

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

// 룰렛 확률 테이블 (누적 확률: 18%, 55%, 82%, 95%, 100%)
const WK_ROULETTE_TABLE = [
    { pts: 3,  weight: 18 },
    { pts: 5,  weight: 37 },
    { pts: 7,  weight: 27 },
    { pts: 10, weight: 13 },
    { pts: 15, weight: 5 }
];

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
        rounds: {},
        rouletteLogs: []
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
    if (!Array.isArray(wallKillState.rouletteLogs)) {
        wallKillState.rouletteLogs = [];
    }
    renderWallKill();
}

function saveWallKill() {
    localStorage.setItem(WALL_KILL_STORAGE_KEY, JSON.stringify(wallKillState));
}

/* 룰렛 1회 추첨 */
function spinSingleWkRoulette() {
    const rand = Math.random() * 100;
    let acc = 0;
    for (const item of WK_ROULETTE_TABLE) {
        acc += item.weight;
        if (rand < acc) return item.pts;
    }
    return 3;
}

/* 후원 API 룰렛 실행 (45: +1회, 46: -1회, 450: +11회, 460: -11회) */
function triggerWallKillRoulette(balloonCount) {
    if (!window.state.isAdmin) return alert('관리자 로그인 후 룰렛을 실행할 수 있습니다.');

    const isPlus = (balloonCount === 45 || balloonCount === 450);
    const spins = (balloonCount === 450 || balloonCount === 460) ? 11 : 1;

    const results = [];
    let deltaSum = 0;
    for (let i = 0; i < spins; i++) {
        const val = spinSingleWkRoulette();
        results.push(val);
        deltaSum += val;
    }

    const signedDelta = isPlus ? deltaSum : -deltaSum;
    const prevTarget = Number(wallKillState.settings.target || 10000);
    const nextTarget = Math.max(0, prevTarget + signedDelta);
    wallKillState.settings.target = nextTarget;

    const d = new Date();
    const timeStr = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}:${String(d.getSeconds()).padStart(2, '0')}`;
    const signStr = isPlus ? `+${deltaSum}점` : `-${deltaSum}점`;
    const detailStr = spins > 1 ? ` [${results.join(', ')}]` : '';

    wallKillState.rouletteLogs.unshift({
        type: isPlus ? 'plus' : 'minus',
        text: `[${timeStr}] 🎈${balloonCount}개 (${spins}회) → ${signStr}${detailStr} | 목표: ${prevTarget.toLocaleString()} → ${nextTarget.toLocaleString()}`
    });
    if (wallKillState.rouletteLogs.length > 80) {
        wallKillState.rouletteLogs.length = 80;
    }

    saveWallKill();
    renderWallKill();
}

function clearWallKillRouletteLogs() {
    if (!window.state.isAdmin) return;
    if (!confirm('룰렛 기록 로그를 비우시겠습니까?')) return;
    wallKillState.rouletteLogs = [];
    saveWallKill();
    renderWallKill();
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
        target: Number(target || 0)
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

    const rawPct = stats.target > 0 ? Math.min(100, Math.max(0, (stats.grandTotal / stats.target) * 100)) : 100;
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
    if (!confirm('벽킬딜 시트지와 룰렛 기록을 모두 초기화하시겠습니까?')) return;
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

    const rawPct = stats.target > 0 ? Math.min(100, Math.max(0, (stats.grandTotal / stats.target) * 100)) : 100;
    const pctText = (rawPct % 1 === 0 ? rawPct : rawPct.toFixed(1)) + '%';

    // 라운드 행 HTML 생성 (킬·딜 입력칸 K, 딜 placeholder 제거)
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
                        <td><input type="number" class="wk-cell-input" value="${st.k || ''}" oninput="updateWkRoundPlayer(${r}, ${p}, 'k', this.value)"></td>
                        <td><input type="number" class="wk-cell-input" value="${st.dmg || ''}" oninput="updateWkRoundPlayer(${r}, ${p}, 'dmg', this.value)"></td>
                        <td><input type="checkbox" ${st.d ? 'checked' : ''} onchange="updateWkRoundPlayer(${r}, ${p}, 'd', this.checked)" style="transform:scale(1.2); cursor:pointer;"></td>
                    `;
                }).join('')}
                <td><input type="checkbox" ${rd.isWin ? 'checked' : ''} onchange="updateWkRoundWin(${r}, this.checked)" style="transform:scale(1.2); cursor:pointer;"></td>
                <td id="wk-total-${r}" style="font-weight:900; background:var(--bg-subtle); font-variant-numeric:tabular-nums;">${(stats.rowTotals[r] || 0).toLocaleString()}</td>
            </tr>
        `;
    }

    const logsHtml = wallKillState.rouletteLogs.length > 0
        ? wallKillState.rouletteLogs.map(l => `
            <div class="wk-log-item ${l.type}">${escapeHtml(l.text)}</div>
        `).join('')
        : `<div style="text-align:center; color:var(--text-muted); font-size:0.74rem; padding:18px 6px;">후원 룰렛 기록이 여기에 표시됩니다.</div>`;

    container.innerHTML = `
        <div class="wk-layout">
            <!-- [좌측] 고정 대시보드 + 후원 룰렛 로그 -->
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

                <!-- 룰렛 증감 로그 -->
                <div class="wk-log-box">
                    <div class="wk-log-header">
                        <span>🎰 목표점수 룰렛 로그</span>
                        ${isAdmin ? `<button class="btn btn-xs" onclick="clearWallKillRouletteLogs()">로그 비우기</button>` : ''}
                    </div>
                    <div class="wk-log-list">
                        ${logsHtml}
                    </div>
                </div>

                ${isAdmin ? `
                    <button class="btn btn-sm btn-rose topbar-hide-obs" style="width:100%; justify-content:center;" onclick="resetWallKillSheet()">
                        🧹 시트지 초기화
                    </button>
                ` : ''}
            </aside>

            <!-- [우측] 설정 테이블 + 후원 API 룰렛 + 라운드 기록 테이블 -->
            <div class="wk-content">
                <div class="wk-table-wrap">
                    <table class="wk-table">
                        <tr>
                            <th style="width:70px;">설정</th>
                            ${[0, 1, 2, 3].map(i => `
                                <th style="background:${colors[i]}; color:#111827;">
                                    ${isAdmin ? `
                                        <div style="display:flex; align-items:center; justify-content:center; gap:5px;">
                                            <input type="text" class="wk-input" style="width:68%; background:rgba(255,255,255,0.78); color:#111827;" value="${escapeHtml(names[i])}" oninput="updateWkName(${i}, this.value)">
                                            <label class="wk-color-btn" title="팀 색상 변경">
                                                🎨
                                                <input type="color" value="${colors[i]}" onchange="updateWkColor(${i}, this.value)">
                                            </label>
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

                <!-- 후원 API 목표점수 룰렛 (관리자 전용) -->
                ${isAdmin ? `
                    <div class="panel wk-roulette-panel topbar-hide-obs">
                        <div class="wk-roulette-header">
                            <span style="font-size:0.86rem; font-weight:900;">🎰 후원 API 목표점수 룰렛</span>
                            <span style="font-size:0.74rem; color:var(--text-muted); font-weight:700;">
                                확률: 3점(18%) · 5점(37%) · 7점(27%) · 10점(13%) · 15점(5%)
                            </span>
                        </div>
                        <div class="wk-roulette-btns">
                            <button type="button" class="wk-roul-btn plus" onclick="triggerWallKillRoulette(45)">
                                <span>🎈 45개 (+1회)</span>
                                <span class="wk-roul-sub">목표점수 증가</span>
                            </button>
                            <button type="button" class="wk-roul-btn minus" onclick="triggerWallKillRoulette(46)">
                                <span>🎈 46개 (-1회)</span>
                                <span class="wk-roul-sub">목표점수 감소</span>
                            </button>
                            <button type="button" class="wk-roul-btn plus" onclick="triggerWallKillRoulette(450)">
                                <span>🔥 450개 (+11회)</span>
                                <span class="wk-roul-sub">목표점수 11연속 증가</span>
                            </button>
                            <button type="button" class="wk-roul-btn minus" onclick="triggerWallKillRoulette(460)">
                                <span>❄️ 460개 (-11회)</span>
                                <span class="wk-roul-sub">목표점수 11연속 감소</span>
                            </button>
                        </div>
                    </div>
                ` : ''}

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