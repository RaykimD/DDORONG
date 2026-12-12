const BINGO_STORAGE_KEY = 'ttorong_bingo_v2';

let bingoState = {
    rows: 4,
    cols: 4,
    isPlaying: false,
    tileColor: '#ffe4ec', // 기본 색상: 옅은 분홍색
    imageDataUrl: null,
    imageName: '',
    cells: []
};

function initBingo() {
    const saved = localStorage.getItem(BINGO_STORAGE_KEY);
    if (saved) {
        try {
            const parsed = JSON.parse(saved);
            bingoState = { ...bingoState, ...parsed };
        } catch (e) {}
    }

    const total = bingoState.rows * bingoState.cols;
    if (!Array.isArray(bingoState.cells) || bingoState.cells.length !== total) {
        bingoState.cells = Array.from({ length: total }, (_, idx) => ({
            text: String(idx + 1),
            flipped: false
        }));
    }

    populateBingoSizeSelects();
    renderBingo();
}

function populateBingoSizeSelects() {
    const colsSel = document.getElementById('bingo-cols');
    const rowsSel = document.getElementById('bingo-rows');
    if (!colsSel || !rowsSel) return;

    const optionsHtml = Array.from({ length: 10 }, (_, i) => {
        const n = i + 1;
        return `<option value="${n}">${n}칸</option>`;
    }).join('');

    colsSel.innerHTML = optionsHtml;
    rowsSel.innerHTML = optionsHtml;
    colsSel.value = String(bingoState.cols);
    rowsSel.value = String(bingoState.rows);
}

function saveBingoState() {
    try {
        localStorage.setItem(BINGO_STORAGE_KEY, JSON.stringify(bingoState));
    } catch (e) {
        // 용량이 큰 GIF는 현재 세션 메모리에 유지하고 텍스트/상태만 저장
        try {
            const lightState = { ...bingoState, imageDataUrl: null };
            localStorage.setItem(BINGO_STORAGE_KEY, JSON.stringify(lightState));
        } catch (err) {}
    }
}

/* 타일 색상 팔레트 변경 */
function setBingoTileColor(hexColor) {
    if (!window.state.isAdmin) return;
    bingoState.tileColor = hexColor;
    const picker = document.getElementById('bingo-tile-color-picker');
    if (picker) picker.value = hexColor;
    saveBingoState();
    renderBingo();
}

function resizeBingoGrid() {
    if (!window.state.isAdmin) return;
    const cols = parseInt(document.getElementById('bingo-cols').value) || 4;
    const rows = parseInt(document.getElementById('bingo-rows').value) || 4;
    const total = cols * rows;

    bingoState.cols = cols;
    bingoState.rows = rows;
    bingoState.isPlaying = false;
    bingoState.cells = Array.from({ length: total }, (_, idx) => ({
        text: String(idx + 1),
        flipped: false
    }));

    saveBingoState();
    renderBingo();
}

/* 1~100 중복 없는 숫자 랜덤 (시작 버튼 누르기 전까지는 편집 상태 유지) */
function fillBingoRandomNumbers() {
    if (!window.state.isAdmin) return;
    const total = bingoState.rows * bingoState.cols;
    const pool = Array.from({ length: 100 }, (_, i) => i + 1);

    for (let i = pool.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [pool[i], pool[j]] = [pool[j], pool[i]];
    }

    bingoState.cells = Array.from({ length: total }, (_, idx) => ({
        text: String(pool[idx]),
        flipped: false
    }));

    saveBingoState();
    renderBingo();
}

/* 1번부터 순서대로 자동 채우기 (시작 버튼 누르기 전까지는 편집 상태 유지) */
function fillBingoSequentialNumbers() {
    if (!window.state.isAdmin) return;
    const total = bingoState.rows * bingoState.cols;

    bingoState.cells = Array.from({ length: total }, (_, idx) => ({
        text: String(idx + 1),
        flipped: false
    }));

    saveBingoState();
    renderBingo();
}

/* 알파벳 랜덤 (시작 버튼 누르기 전까지는 편집 상태 유지) */
function fillBingoRandomLetters() {
    if (!window.state.isAdmin) return;
    const total = bingoState.rows * bingoState.cols;
    const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');
    let pool = [];

    while (pool.length < total) {
        const copy = [...alphabet];
        for (let i = copy.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [copy[i], copy[j]] = [copy[j], copy[i]];
        }
        pool = pool.concat(copy);
    }

    bingoState.cells = Array.from({ length: total }, (_, idx) => ({
        text: pool[idx],
        flipped: false
    }));

    saveBingoState();
    renderBingo();
}

/* 커스텀 초기화: 입력값 비우고 1, 2, 3... placeholder 표시 (시작 시 비어있으면 숫자 그대로 적용) */
function clearBingoTexts() {
    if (!window.state.isAdmin) return;
    const total = bingoState.rows * bingoState.cols;
    bingoState.isPlaying = false;
    bingoState.cells = Array.from({ length: total }, () => ({
        text: '',
        flipped: false
    }));
    saveBingoState();
    renderBingo();
}

/* 이미지 업로드 (JPG, PNG, GIF, WEBP 모두 지원) */
function handleBingoImageUpload(event) {
    if (!window.state.isAdmin) return;
    const file = event.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (e) => {
        bingoState.imageDataUrl = e.target.result;
        bingoState.imageName = file.name;
        saveBingoState();
        renderBingo();
    };
    reader.readAsDataURL(file);
    event.target.value = '';
}

/* 시작 <-> 편집 전환 (빈 칸이 있으면 자동으로 칸 번호 1, 2, 3... 채워서 시작) */
function toggleBingoPlayMode() {
    if (!window.state.isAdmin) return;

    if (!bingoState.isPlaying) {
        bingoState.cells.forEach((cell, idx) => {
            if (!String(cell.text || '').trim()) {
                cell.text = String(idx + 1);
            }
        });
    }

    bingoState.isPlaying = !bingoState.isPlaying;
    saveBingoState();
    renderBingo();
}

/* 전체 초기화: 모든 칸 뒤집기 해제 + 배경 이미지 제거 + 기본 번호 초기화 */
function resetBingoAll() {
    if (!window.state.isAdmin) return;
    if (!confirm('빙고판의 모든 칸과 업로드된 이미지를 전체 초기화하시겠습니까?')) return;

    const total = bingoState.rows * bingoState.cols;
    bingoState.isPlaying = false;
    bingoState.imageDataUrl = null;
    bingoState.imageName = '';
    bingoState.cells = Array.from({ length: total }, (_, idx) => ({
        text: String(idx + 1),
        flipped: false
    }));

    saveBingoState();
    renderBingo();
}

function updateBingoCellText(idx, value) {
    if (!bingoState.cells[idx]) return;
    bingoState.cells[idx].text = value;
    saveBingoState();
}

/* 폭죽 컨페티 입자 생성 & CLEAR 배너 연출 */
function triggerBingoClearCelebration() {
    const board = document.getElementById('bingo-board');
    if (board) {
        const oldBanner = board.querySelector('.bingo-clear-banner');
        if (oldBanner) oldBanner.remove();

        const banner = document.createElement('div');
        banner.className = 'bingo-clear-banner';
        banner.innerHTML = `
            <div class="bingo-clear-badge">🎉 CLEAR! 🎉</div>
            <div class="bingo-clear-sub">100% 빙고 완성!</div>
        `;
        board.appendChild(banner);
        setTimeout(() => banner.remove(), 3700);
    }

    const colors = ['#ff4d79', '#ffbe0b', '#3a86ff', '#06d6a0', '#8338ec', '#fb5607', '#ff85a1'];
    const count = 95;

    for (let i = 0; i < count; i++) {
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

/* 칸 클릭 (관리자는 '빙고 시작' 상태에서 뒤집기 가능, 비로그인 시청자는 언제든 뒤집기 가능) */
function handleBingoCellClick(idx) {
    if (window.state.isAdmin && !bingoState.isPlaying) return;

    const wasAllFlipped = bingoState.cells.every(c => c.flipped);
    bingoState.cells[idx].flipped = !bingoState.cells[idx].flipped;
    const isNowAllFlipped = bingoState.cells.length > 0 && bingoState.cells.every(c => c.flipped);

    saveBingoState();
    renderBingo();

    // 방금 마지막 칸을 뒤집어 100%가 된 순간 폭죽 + CLEAR 연출 실행
    if (!wasAllFlipped && isNowAllFlipped) {
        triggerBingoClearCelebration();
    }
}

function renderBingo() {
    const grid = document.getElementById('bingo-grid');
    const board = document.getElementById('bingo-board');
    const bgImg = document.getElementById('bingo-bg-image');
    if (!grid || !board || !bgImg) return;

    const total = bingoState.rows * bingoState.cols;
    const flippedCount = bingoState.cells.filter(c => c.flipped).length;
    const remainCount = total - flippedCount;
    const percent = total > 0 ? Math.round((flippedCount / total) * 100) : 0;

    // 칸 수 & 퍼센테이지 업데이트
    const countEl = document.getElementById('bingo-count-text');
    const pctEl = document.getElementById('bingo-percent-text');
    const barEl = document.getElementById('bingo-progress-bar');
    if (countEl) countEl.textContent = `뒤집힌 칸 ${flippedCount} / ${total} (남은 칸 ${remainCount})`;
    if (pctEl) pctEl.textContent = `${percent}%`;
    if (barEl) barEl.style.width = `${percent}%`;

    // 시작 버튼 상태 업데이트
    const modeBtn = document.getElementById('bingo-mode-btn');
    if (modeBtn) {
        if (bingoState.isPlaying) {
            modeBtn.textContent = '✏️ 칸 편집하기';
            modeBtn.classList.remove('btn-rose');
        } else {
            modeBtn.textContent = '▶ 빙고 시작';
            modeBtn.classList.add('btn-rose');
        }
    }

    // 팔레트 선택 표시 업데이트
    const currentColor = bingoState.tileColor || '#ffe4ec';
    board.style.setProperty('--bingo-tile-bg', currentColor);
    document.querySelectorAll('.palette-swatch').forEach(btn => {
        const bg = btn.getAttribute('style') || '';
        btn.classList.toggle('active', bg.toLowerCase().includes(currentColor.toLowerCase()));
    });

    // 이미지 업로드 버튼 상태 업데이트
    const uploadLabel = document.getElementById('bingo-upload-label');
    const uploadText = document.getElementById('bingo-upload-text');
    if (uploadLabel && uploadText) {
        if (bingoState.imageDataUrl) {
            uploadLabel.classList.remove('btn-gold');
            uploadLabel.classList.add('btn-uploaded');
            uploadText.textContent = '✅ 이미지 적용됨';
        } else {
            uploadLabel.classList.remove('btn-uploaded');
            uploadLabel.classList.add('btn-gold');
            uploadText.textContent = '🖼️ 이미지 파일 선택';
        }
    }

    // 배경 이미지 표시 여부
    if (bingoState.imageDataUrl) {
        bgImg.src = bingoState.imageDataUrl;
        bgImg.style.display = 'block';
        board.classList.add('has-image');
        board.classList.remove('no-image');
    } else {
        bgImg.removeAttribute('src');
        bgImg.style.display = 'none';
        board.classList.remove('has-image');
        board.classList.add('no-image');
    }

    const maxDim = Math.max(bingoState.rows, bingoState.cols);
    const fontSize = maxDim >= 8 ? '0.78rem' : maxDim >= 6 ? '0.95rem' : '1.2rem';

    grid.style.gridTemplateColumns = `repeat(${bingoState.cols}, 1fr)`;
    grid.style.gridTemplateRows = `repeat(${bingoState.rows}, 1fr)`;
    grid.classList.toggle('all-cleared', flippedCount === total && total > 0 && Boolean(bingoState.imageDataUrl));

    const canEdit = !bingoState.isPlaying && window.state.isAdmin;

    grid.innerHTML = bingoState.cells.map((cell, idx) => {
        if (canEdit) {
            return `
                <div class="bingo-cell">
                    <input type="text"
                           class="cell-input"
                           style="font-size: ${fontSize};"
                           value="${escapeHtml(cell.text)}"
                           placeholder="${idx + 1}"
                           oninput="updateBingoCellText(${idx}, this.value)">
                </div>
            `;
        }

        return `
            <div class="bingo-cell ${cell.flipped ? 'flipped' : ''}"
                 onclick="handleBingoCellClick(${idx})">
                <span class="cell-text" style="font-size: ${fontSize};">${escapeHtml(cell.text)}</span>
            </div>
        `;
    }).join('');
}

initBingo();