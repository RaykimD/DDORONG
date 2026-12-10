const BINGO_STORAGE_KEY = "ttorong_bingo_state_v2";

let bingoState = {
    cols: 4,
    rows: 4,
    cells: [],
    imageUrl: "",
    isPlaying: false // false: 커스텀 입력 모드, true: 카드 클릭 시 뒤집히는 진행 모드
};

function initBingo() {
    const colsSelect = document.getElementById('bingo-cols');
    const rowsSelect = document.getElementById('bingo-rows');

    if (colsSelect && rowsSelect) {
        let options = '';
        for (let i = 3; i <= 10; i++) {
            options += `<option value="${i}">${i}칸</option>`;
        }
        colsSelect.innerHTML = options;
        rowsSelect.innerHTML = options;
    }

    const saved = localStorage.getItem(BINGO_STORAGE_KEY);
    if (saved) {
        try {
            const parsed = JSON.parse(saved);
            if (parsed.cols && parsed.rows && Array.isArray(parsed.cells)) {
                bingoState = parsed;
            }
        } catch (e) {}
    }

    if (bingoState.cells.length !== bingoState.cols * bingoState.rows) {
        bingoState.cells = Array.from({ length: bingoState.cols * bingoState.rows }, () => ({
            text: "",
            flipped: false
        }));
    }

    if (colsSelect) colsSelect.value = String(bingoState.cols);
    if (rowsSelect) rowsSelect.value = String(bingoState.rows);

    renderBingo();
}

function saveBingoState() {
    try {
        localStorage.setItem(BINGO_STORAGE_KEY, JSON.stringify(bingoState));
    } catch (e) {
        console.warn("이미지 용량이 커서 브라우저 임시 메모리에 유지됩니다.");
    }
}

function resizeBingoGrid() {
    if (!window.state.isAdmin) return;
    const cols = parseInt(document.getElementById('bingo-cols').value) || 4;
    const rows = parseInt(document.getElementById('bingo-rows').value) || 4;
    const total = cols * rows;

    const nextCells = Array.from({ length: total }, (_, idx) => {
        return bingoState.cells[idx]
            ? { ...bingoState.cells[idx] }
            : { text: "", flipped: false };
    });

    bingoState.cols = cols;
    bingoState.rows = rows;
    bingoState.cells = nextCells;

    saveBingoState();
    renderBingo();
}

/* 숫자 랜덤: 채운 직후 바로 카드를 눌러 뒤집을 수 있도록 시작 모드로 자동 전환 */
function fillBingoRandomNumbers() {
    if (!window.state.isAdmin) return;
    const total = bingoState.cols * bingoState.rows;
    const pool = Array.from({ length: 100 }, (_, i) => String(i + 1));

    for (let i = pool.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [pool[i], pool[j]] = [pool[j], pool[i]];
    }

    bingoState.cells = pool.slice(0, total).map(num => ({
        text: num,
        flipped: false
    }));
    bingoState.isPlaying = true;

    saveBingoState();
    renderBingo();
}

/* 알파벳 랜덤: 채운 직후 바로 시작 모드로 자동 전환 */
function fillBingoRandomLetters() {
    if (!window.state.isAdmin) return;
    const total = bingoState.cols * bingoState.rows;
    const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("");

    let pool = [];
    while (pool.length < total) {
        const copy = [...alphabet];
        for (let i = copy.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [copy[i], copy[j]] = [copy[j], copy[i]];
        }
        pool = pool.concat(copy);
    }

    bingoState.cells = pool.slice(0, total).map(ch => ({
        text: ch,
        flipped: false
    }));
    bingoState.isPlaying = true;

    saveBingoState();
    renderBingo();
}

/* 커스텀 초기화: 직접 글자를 입력할 수 있도록 편집 모드로 전환 */
function clearBingoTexts() {
    if (!window.state.isAdmin) return;
    const total = bingoState.cols * bingoState.rows;
    bingoState.cells = Array.from({ length: total }, () => ({
        text: "",
        flipped: false
    }));
    bingoState.isPlaying = false;

    saveBingoState();
    renderBingo();
}

/* 시작 모드 <-> 칸 수정 모드 토글 */
function toggleBingoPlayMode() {
    if (!window.state.isAdmin) return;
    bingoState.isPlaying = !bingoState.isPlaying;
    saveBingoState();
    renderBingo();
}

/* 이미지 업로드 + 완료 시 버튼 연두색('업로드 완료 ✓') 표시 */
function handleBingoImageUpload(event) {
    if (!window.state.isAdmin) return;
    const file = event.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = function (e) {
        bingoState.imageUrl = e.target.result;
        saveBingoState();
        renderBingo();
    };
    reader.readAsDataURL(file);
}

function resetBingoFlips() {
    if (!window.state.isAdmin) return;
    bingoState.cells.forEach(c => c.flipped = false);
    saveBingoState();
    renderBingo();
}

function handleBingoCellClick(index) {
    if (!window.state.isAdmin) return;
    // 편집 모드일 때는 input 타이핑이 우선되므로 뒤집지 않음
    if (!bingoState.isPlaying) return;

    const cell = bingoState.cells[index];
    if (!cell) return;

    cell.flipped = !cell.flipped;
    saveBingoState();
    renderBingo();
}

function updateBingoCellText(index, value) {
    if (!window.state.isAdmin) return;
    if (bingoState.cells[index]) {
        bingoState.cells[index].text = value;
        saveBingoState();
    }
}

function renderBingo() {
    const board = document.getElementById('bingo-board');
    const grid = document.getElementById('bingo-grid');
    const bgImg = document.getElementById('bingo-bg-image');
    if (!board || !grid) return;

    const total = bingoState.cols * bingoState.rows;
    const flippedCount = bingoState.cells.filter(c => c.flipped).length;
    const remainingCount = total - flippedCount;
    const percent = total > 0 ? Math.round((flippedCount / total) * 100) : 0;

    // 진행률 및 상태 배지 업데이트
    document.getElementById('bingo-count-text').textContent =
        `뒤집힌 칸 ${flippedCount} / ${total} (남은 칸 ${remainingCount})`;
    document.getElementById('bingo-percent-text').textContent = `${percent}%`;
    document.getElementById('bingo-progress-bar').style.width = `${percent}%`;

    const statusPill = document.getElementById('bingo-status-pill');
    const modeBtn = document.getElementById('bingo-mode-btn');
    if (statusPill) {
        statusPill.textContent = bingoState.isPlaying ? '▶ 진행 중 (클릭 시 뒤집기)' : '✏️ 칸 편집 중';
        statusPill.classList.toggle('playing', bingoState.isPlaying);
    }
    if (modeBtn) {
        if (bingoState.isPlaying) {
            modeBtn.textContent = '✏️ 칸 수정 모드';
            modeBtn.classList.remove('btn-rose');
        } else {
            modeBtn.textContent = '▶ 빙고 시작';
            modeBtn.classList.add('btn-rose');
        }
    }

    // 이미지 업로드 버튼 상태 ('이미지 파일 선택' -> '업로드 완료 ✓')
    const uploadLabel = document.getElementById('bingo-upload-label');
    const uploadText = document.getElementById('bingo-upload-text');
    if (bingoState.imageUrl) {
        bgImg.src = bingoState.imageUrl;
        bgImg.style.display = 'block';
        board.classList.remove('no-image');
        if (uploadLabel) {
            uploadLabel.classList.remove('btn-gold');
            uploadLabel.classList.add('btn-uploaded');
        }
        if (uploadText) uploadText.textContent = '업로드 완료 ✓';
    } else {
        bgImg.style.display = 'none';
        board.classList.add('no-image');
        if (uploadLabel) {
            uploadLabel.classList.add('btn-gold');
            uploadLabel.classList.remove('btn-uploaded');
        }
        if (uploadText) uploadText.textContent = '🖼️ 이미지 파일 선택';
    }

    board.style.aspectRatio = `${bingoState.cols} / ${bingoState.rows}`;
    grid.style.gridTemplateColumns = `repeat(${bingoState.cols}, 1fr)`;
    grid.style.gridTemplateRows = `repeat(${bingoState.rows}, 1fr)`;
    grid.classList.toggle('all-cleared', flippedCount === total && total > 0);

    const maxDim = Math.max(bingoState.cols, bingoState.rows);
    const fontSize = maxDim >= 8 ? '0.75rem' : maxDim >= 6 ? '0.92rem' : '1.15rem';

    // 진행 모드(isPlaying)일 때는 input 대신 span을 렌더링해 어디를 눌러도 즉시 뒤집힘
    const canEdit = window.state.isAdmin && !bingoState.isPlaying;

    grid.innerHTML = bingoState.cells.map((cell, idx) => {
        const innerContent = canEdit
            ? `<input type="text" class="cell-input" style="font-size:${fontSize}" value="${escapeHtml(cell.text)}"
                      placeholder="${idx + 1}" oninput="updateBingoCellText(${idx}, this.value)">`
            : `<span class="cell-text" style="font-size:${fontSize}">${escapeHtml(cell.text)}</span>`;

        return `
            <div class="bingo-cell ${cell.flipped ? 'flipped' : ''}" onclick="handleBingoCellClick(${idx})">
                ${innerContent}
            </div>
        `;
    }).join('');
}

initBingo();