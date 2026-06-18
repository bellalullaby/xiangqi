/* ==========================================
   game.js — 游戏逻辑层
   封装 chess.js，提供：
   - 棋子分值计算 (兵1 马3 象3 车5 后9)
   - 被吃棋子列表
   - 游戏状态（将军/将杀/逼和）
   - 悔棋计数管理
   ========================================== */

/**
 * 棋子基础分值
 * 兵=1, 马=3, 象=3, 车=5, 后=9, 王=0（王不能被吃）
 */
const PIECE_VALUE = {
    'p': 1,
    'n': 3,
    'b': 3,
    'r': 5,
    'q': 9,
    'k': 0
};

/** Unicode 棋子符号 */
const PIECE_SYMBOLS = {
    'p': '♟', 'n': '♞', 'b': '♝', 'r': '♜', 'q': '♛', 'k': '♚',
    'P': '♙', 'N': '♘', 'B': '♗', 'R': '♖', 'Q': '♕', 'K': '♔'
};

/**
 * 计算双方当前子力分值
 * 遍历所有 64 格用 chess.get() 查询（chess.js 0.10.2 兼容）
 * @returns {{ white: number, black: number }}
 */
function calculateMaterial(chess) {
    var white = 0, black = 0;
    var files = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];

    for (var row = 0; row < 8; row++) {
        for (var col = 0; col < 8; col++) {
            var squareId = files[col] + (8 - row);
            var piece = chess.get(squareId);
            if (piece) {
                var value = PIECE_VALUE[piece.type] || 0;
                if (piece.color === 'w') {
                    white += value;
                } else {
                    black += value;
                }
            }
        }
    }

    return { white: white, black: black };
}

/**
 * 从走棋历史中提取被吃棋子
 * @param {Array} history - chess.history({verbose: true})
 * @returns {{ white: string[], black: string[] }}
 *   white: 白方被吃掉的棋子（即被黑方吃掉的）
 *   black: 黑方被吃掉的棋子（即被白方吃掉的）
 */
function getCapturedPieces(history) {
    const whiteLost = [];  // 白方损失的棋子
    const blackLost = [];  // 黑方损失的棋子

    for (const move of history) {
        if (move.captured) {
            const symbol = PIECE_SYMBOLS[move.captured] || move.captured;
            if (move.color === 'w') {
                // 白方走棋 → 白方吃了黑方的棋子
                blackLost.push(symbol);
            } else {
                // 黑方走棋 → 黑方吃了白方的棋子
                whiteLost.push(symbol);
            }
        }
    }

    return { white: whiteLost, black: blackLost };
}

/**
 * 判断游戏状态
 * @param {Chess} chess - Chess 实例
 * @returns {string} 'playing' | 'check' | 'checkmate' | 'stalemate' | 'draw'
 */
function getGameStatus(chess) {
    if (chess.in_checkmate()) return 'checkmate';
    if (chess.in_stalemate()) return 'stalemate';
    if (chess.in_draw()) return 'draw';
    if (chess.in_check()) return 'check';
    return 'playing';
}

/**
 * 获取状态消息文本
 */
function getStatusMessage(status, turn) {
    const winner = turn === 'w' ? '黑方' : '白方'; // checkmate 时 turn 是被将杀方
    switch (status) {
        case 'checkmate':
            return `🏆 <strong>将杀！${winner}获胜！</strong>`;
        case 'stalemate':
            return '🤝 逼和！无人可走，平局！';
        case 'draw':
            return '🤝 和棋！';
        case 'check':
            return '⚠️ <strong>将军！</strong>快保护你的王！';
        default:
            return '';
    }
}
