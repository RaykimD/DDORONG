const BINGO_STORAGE_KEY = "ttorong_bingo_state_v1";

let bingoState = {
    cols: 4,
    rows: 4,
    cells: [], // { text: string, flipped: boolean }
    imageUrl: ""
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
        // 용량이 큰 GIF 이미지의 경우 localStorage 한도를 넘으면 현재 세션 메모리에만 유지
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

/* 1 ~ 100 중복 없는 랜덤 숫자 배치 */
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

    saveBingoState();
    renderBingo();
}

/* A ~ Z 랜덤 알파벳 배치 (26칸 이하 중복 없음) */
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

    saveBingoState();
    renderBingo();
}

/* 커스텀 직접 입력용 초기화 */
function clearBingoTexts() {
    if (!window.state.isAdmin) return;
    const total = bingoState.cols * bingoState.rows;
    bingoState.cells = Array.from({ length: total }, () => ({
        text: "",
        flipped: false
    }));
    saveBingoState();
    renderBingo();
}

/* GIF, JPG, JPEG, PNG 등 이미지 파일 업로드 */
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

function toggleBingoCellFlip(index, event) {
    // 커스텀 텍스트 입력창 자체를 클릭했을 때는 뒤집히지 않고 글자 입력 가능하게 유지
    if (event && event.target.tagName === 'INPUT') return;
    if (!window.state.isAdmin) return;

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

    // 진행 상황 & 퍼센테이지 바 업데이트
    document.getElementById('bingo-count-text').textContent =
        `뒤집힌 칸 ${flippedCount} / ${total} (남은 칸 ${remainingCount})`;
    document.getElementById('bingo-percent-text').textContent = `${percent}%`;
    document.getElementById('bingo-progress-bar').style.width = `${percent}%`;

    // 배경 이미지 표시 처리
    if (bingoState.imageUrl) {
        bgImg.src = bingoState.imageUrl;
        bgImg.style.display = 'block';
        board.classList.remove('no-image');
    } else {
        bgImg.style.display = 'none';
        board.classList.add('no-image');
    }

    // 가로/세로 비율 및 칸 수에 따른 폰트 크기 자동 조절
    board.style.aspectRatio = `${bingoState.cols} / ${bingoState.rows}`;
    grid.style.gridTemplateColumns = `repeat(${bingoState.cols}, 1fr)`;
    grid.style.gridTemplateRows = `repeat(${bingoState.rows}, 1fr)`;
    grid.classList.toggle('all-cleared', flippedCount === total && total > 0);

    const maxDim = Math.max(bingoState.cols, bingoState.rows);
    const fontSize = maxDim >= 8 ? '0.75rem' : maxDim >= 6 ? '0.92rem' : '1.15rem';

    grid.innerHTML = bingoState.cells.map((cell, idx) => {
        const innerContent = window.state.isAdmin
            ? `<input type="text" class="cell-input" style="font-size:${fontSize}" value="${escapeHtml(cell.text)}"
                      placeholder="${idx + 1}" oninput="updateBingoCellText(${idx}, this.value)">`
            : `<span class="cell-text" style="font-size:${fontSize}">${escapeHtml(cell.text)}</span>`;

        return `
            <div class="bingo-cell ${cell.flipped ? 'flipped' : ''}" onclick="toggleBingoCellFlip(${idx}, event)">
                ${innerContent}
            </div>
        `;
    }).join('');
}

initBingo();