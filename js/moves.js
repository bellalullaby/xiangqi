/* ==========================================
   moves.js — 走法提示
   点击棋子后，在合法目标格显示灰色圆点（Duolingo 风格）
   吃子走法显示红色圆环
   ========================================== */

/**
 * 在棋盘上显示走法提示
 * @param {Chess} chess - Chess 实例
 * @param {string} square - 选中的格子，如 'e2'
 */
function showMoveHints(chess, square) {
    // 先清除旧提示
    clearMoveHints();

    // chess.moves({square, verbose: true}) 返回所有合法走法
    // 每项格式: {from, to, piece, captured, san, ...}
    const moves = chess.moves({ square: square, verbose: true });

    for (const move of moves) {
        const targetSquare = document.querySelector(`.square[data-square="${move.to}"]`);
        if (!targetSquare) continue;

        const hint = document.createElement('div');
        hint.classList.add('move-hint');

        // 吃子走法：红色圆环
        if (move.captured) {
            hint.classList.add('capture');
        }

        targetSquare.appendChild(hint);
    }
}

/**
 * 清除所有走法提示
 */
function clearMoveHints() {
    const hints = document.querySelectorAll('.move-hint');
    hints.forEach(hint => hint.remove());
}
