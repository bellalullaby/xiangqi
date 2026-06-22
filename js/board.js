/* ==========================================
   board.js — 棋盘渲染引擎
   负责：绘制棋盘、放置棋子、高亮格子
   ========================================== */

// Unicode 棋子映射表
const PIECE_UNICODE = {
    'wK': '♔', 'wQ': '♕', 'wR': '♖', 'wB': '♗', 'wN': '♘', 'wP': '♙',
    'bK': '♚', 'bQ': '♛', 'bR': '♜', 'bB': '♝', 'bN': '♞', 'bP': '♟'
};

// Chess 实例引用
var _chessInstance = null;

function setChessInstance(chess) {
    _chessInstance = chess;
}

function getChessInstance() {
    return _chessInstance;
}

/**
 * 渲染整个棋盘
 */
function renderBoard(selectedSquare, lastMoveFrom, lastMoveTo) {
    var boardEl = document.getElementById('board');
    if (!boardEl) return;

    // 清空棋盘
    boardEl.innerHTML = '';

    var chess = getChessInstance();
    if (!chess) {
        boardEl.innerHTML = '<div style="color:red;padding:20px;">错误：Chess 实例未初始化</div>';
        return;
    }

    for (var row = 0; row < 8; row++) {
        for (var col = 0; col < 8; col++) {
            var rank = 8 - row;
            var file = String.fromCharCode(97 + col); // 'a' = 97
            var squareId = file + rank;

            var squareEl = document.createElement('div');
            squareEl.className = 'square';
            squareEl.setAttribute('data-square', squareId);

            // 棋盘格配色
            var isLight = (row + col) % 2 === 0;
            squareEl.classList.add(isLight ? 'light' : 'dark');

            // 选中高亮
            if (squareId === selectedSquare) {
                squareEl.classList.add('selected');
            }

            // 上次走法高亮
            if (squareId === lastMoveFrom || squareId === lastMoveTo) {
                squareEl.classList.add('last-move');
            }

            // 放置棋子（chess.js 0.10.2 没有 board() 方法，用 get() 代替）
            var piece = chess.get(squareId);
            if (piece) {
                var pieceEl = document.createElement('span');
                pieceEl.className = 'piece';
                pieceEl.classList.add(piece.color === 'w' ? 'white-piece' : 'black-piece');

                // 棋子动画：到达目标格时弹一下
                if (squareId === lastMoveTo) {
                    pieceEl.classList.add('just-moved');
                }

                var key = piece.color + piece.type.toUpperCase();
                pieceEl.textContent = PIECE_UNICODE[key] || '?';
                squareEl.appendChild(pieceEl);
            }

            boardEl.appendChild(squareEl);
        }
    }

    // 坐标标签（只在首次渲染时创建）
    var rankLabels = document.getElementById('rank-labels');
    var fileLabels = document.getElementById('file-labels');
    if (rankLabels && rankLabels.children.length === 0) {
        // 左边：8 → 1（从上到下）
        for (var r = 8; r >= 1; r--) {
            var span = document.createElement('span');
            span.textContent = r;
            rankLabels.appendChild(span);
        }
        // 底部：a → h（从左到右）
        for (var f = 0; f < 8; f++) {
            var span2 = document.createElement('span');
            span2.textContent = String.fromCharCode(97 + f);
            fileLabels.appendChild(span2);
        }
    }

    // 将军/将杀动画
    applyCheckAnimation(chess);
}

function applyCheckAnimation(chess) {
    if (chess.in_checkmate()) {
        highlightKing(chess, 'in-checkmate');
    } else if (chess.in_check()) {
        highlightKing(chess, 'in-check');
    }
}

function highlightKing(chess, className) {
    var turn = chess.turn();
    // 遍历所有格子找王（chess.js 0.10.2 没有 board() 方法）
    var files = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
    for (var row = 0; row < 8; row++) {
        for (var col = 0; col < 8; col++) {
            var squareId = files[col] + (8 - row);
            var piece = chess.get(squareId);
            if (piece && piece.type === 'k' && piece.color === turn) {
                var squareEl = document.querySelector('.square[data-square="' + squareId + '"]');
                if (squareEl) {
                    squareEl.classList.add(className);
                }
                return;
            }
        }
    }
}
