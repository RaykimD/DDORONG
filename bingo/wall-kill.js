function renderWallKill() {
    const container = document.getElementById('mission-panel-wallkill');
    if (!container) return;

    container.innerHTML = `
        <section class="panel" style="padding: 24px;">
            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px;">
                <span class="bingo-badge">🔫 벽킬딜 내기 시트</span>
                <span class="mode-pill">구조 연동 완료 · 세부 기능 커스텀 대기 중</span>
            </div>
            <p style="font-size: 0.88rem; color: var(--text-secondary); line-height: 1.5;">
                올려주신 벽킬딜내기 시트 구조(4인 킬·딜·데스 차감, 맵별 치킨 점수, 목표 점수 진행 바)가 준비되었습니다.<br>
                추가할 세부 기능과 또롱쓰님 전용 커스텀 버튼 규칙을 알려주시면 바로 구현해 드리겠습니다!
            </p>
        </section>
    `;
}