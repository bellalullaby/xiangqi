/* ==========================================
   app.js — 主控制器
   职责：初始化、事件绑定、游戏流程控制、悔棋逻辑
   ========================================== */

// ---- 游戏状态 ----
let chess = null;               // Chess 实例
let selectedSquare = null;      // 当前选中的格子 (如 'e2')
let whitePlayerName = '';       // 白方名字
let blackPlayerName = '';       // 黑方名字
let lastMoveFrom = null;        // 上一步的起始格
let lastMoveTo = null;          // 上一步的目标格

// ---- 悔棋系统 ----
let undoCounts = { white: 0, black: 0 };  // 双方已用悔棋次数
const MAX_UNDO_NORMAL = 3;                  // 普通玩家每局限悔 3 次
let unlimitedUndoColor = null;              // 'white' 或 'black'（酱酱的颜色）

// ---- 暗黑模式 ----
const DARK_MODE_KEY = 'chess-dark-mode';

function loadDarkMode() {
    const saved = localStorage.getItem(DARK_MODE_KEY);
    if (saved === 'light') {
        document.body.classList.add('light-mode');
        document.getElementById('theme-toggle').textContent = '☀️';
    }
}

function toggleDarkMode() {
    const isLight = document.body.classList.toggle('light-mode');
    localStorage.setItem(DARK_MODE_KEY, isLight ? 'light' : 'dark');
    document.getElementById('theme-toggle').textContent = isLight ? '☀️' : '🌙';
}

// ---- 初始化 ----
document.addEventListener('DOMContentLoaded', () => {
    loadDarkMode();

    document.getElementById('start-btn').addEventListener('click', startGame);
    document.getElementById('undo-btn').addEventListener('click', handleUndo);
    document.getElementById('reset-btn').addEventListener('click', resetGame);
    document.getElementById('theme-toggle').addEventListener('click', toggleDarkMode);

    // 回车快速开始
    document.getElementById('black-name').addEventListener('keydown', (e) => {
        if (e.key === 'Enter') startGame();
    });

    // 检查是否有未完成的棋局
    const saved = loadSavedGame();
    if (saved) {
        document.getElementById('player-setup').style.display = 'none';
        document.getElementById('restore-banner').style.display = 'block';
        document.getElementById('restore-info').textContent =
            '🤍 ' + (saved.whiteName || '白方') + '  VS  🖤 ' + (saved.blackName || '黑方');

        document.getElementById('restore-btn').addEventListener('click', () => {
            restoreGame(saved);
        });
        document.getElementById('discard-btn').addEventListener('click', () => {
            clearSavedGame();
            document.getElementById('restore-banner').style.display = 'none';
            document.getElementById('player-setup').style.display = 'block';
        });
    }
});

/**
 * 开始游戏
 */
function startGame() {
    const whiteInput = document.getElementById('white-name');
    const blackInput = document.getElementById('black-name');

    whitePlayerName = whiteInput.value.trim() || '白方';
    blackPlayerName = blackInput.value.trim() || '黑方';

    // 检查谁是酱酱 → 无限悔棋特权！
    unlimitedUndoColor = null;
    if (whitePlayerName === '酱酱') unlimitedUndoColor = 'white';
    if (blackPlayerName === '酱酱') unlimitedUndoColor = 'black';

    // 初始化 Chess 实例
    chess = new Chess();
    setChessInstance(chess);

    // 重置状态
    selectedSquare = null;
    lastMoveFrom = null;
    lastMoveTo = null;
    undoCounts = { white: 0, black: 0 };

    // 切换界面
    document.getElementById('player-setup').style.display = 'none';
    document.getElementById('game-info').style.display = 'block';

    // 显示名字
    document.getElementById('white-name-display').textContent = whitePlayerName;
    document.getElementById('black-name-display').textContent = blackPlayerName;

    // 渲染棋盘
    document.getElementById('move-history').innerHTML = '';
    renderBoard(null, null, null);
    updateInfoPanel();
    updateUndoButton();

    // 绑定棋盘点击事件
    document.getElementById('board').addEventListener('click', handleSquareClick);
}

/**
 * 棋盘点击处理
 */
function handleSquareClick(event) {
    if (!chess || chess.game_over()) return;

    // 找到被点击的格子（事件可能在棋子或提示元素上触发）
    let squareEl = event.target;
    while (squareEl && !squareEl.classList.contains('square')) {
        squareEl = squareEl.parentElement;
    }
    if (!squareEl) return;

    const clickedSquare = squareEl.dataset.square;

    if (selectedSquare === null) {
        // 还没选中任何棋子 → 尝试选中
        selectPiece(clickedSquare);
    } else if (clickedSquare === selectedSquare) {
        // 再次点击同一格子 → 取消选中
        deselectPiece();
    } else {
        // 已选中，点击另一格 → 尝试走棋
        const moveResult = tryMove(selectedSquare, clickedSquare);

        if (moveResult === 'moved') {
            // 走棋成功，取消选中
            deselectPiece();
        } else if (moveResult === 'reselect') {
            // 点击的是己方另一棋子 → 重新选中
            deselectPiece();
            selectPiece(clickedSquare);
        }
        // moveResult === 'invalid' → 非法走法，保持选中状态
    }
}

/**
 * 选中一个棋子
 */
function selectPiece(square) {
    const piece = chess.get(square);
    if (!piece) return;  // 空格子

    // 检查是否是当前回合方的棋子
    const currentTurn = chess.turn();  // 'w' 或 'b'
    if (piece.color !== currentTurn) return;  // 不是你的回合

    selectedSquare = square;
    renderBoard(selectedSquare, lastMoveFrom, lastMoveTo);
    showMoveHints(chess, square);
}

/**
 * 取消选中
 */
function deselectPiece() {
    selectedSquare = null;
    renderBoard(null, lastMoveFrom, lastMoveTo);
    clearMoveHints();
}

/**
 * 尝试走棋
 * @returns {string} 'moved' | 'reselect' | 'invalid'
 */
function tryMove(from, to) {
    // 先检查目标格是否有己方棋子（重新选中）
    const targetPiece = chess.get(to);
    const currentTurn = chess.turn();
    if (targetPiece && targetPiece.color === currentTurn) {
        return 'reselect';
    }

    // 尝试执行走法
    // chess.move() 如果走法非法会返回 null
    const move = chess.move({
        from: from,
        to: to,
        promotion: 'q'  // 兵到底线自动升变为后
    });

    if (move === null) {
        return 'invalid';
    }

    // 走棋成功！
    lastMoveFrom = from;
    lastMoveTo = to;
    selectedSquare = null;

    // 更新 UI
    renderBoard(null, lastMoveFrom, lastMoveTo);
    clearMoveHints();
    updateInfoPanel();

    // 检查游戏结束
    checkGameEnd();

    // 自动保存！
    saveGame();

    return 'moved';
}

/**
 * 更新走棋记录面板
 */
function updateMoveHistory() {
    const historyEl = document.getElementById('move-history');
    if (!historyEl || !chess) return;

    const history = chess.history({ verbose: true });
    var html = '';
    var moveNum = 0;

    for (var i = 0; i < history.length; i++) {
        if (i % 2 === 0) {
            moveNum++;
            html += '<span><strong>' + moveNum + '.</strong> ' + history[i].san;
        } else {
            html += ' ' + history[i].san + '</span>';
        }
        // 如果最后一手是白方走的（奇数长度），用单独的 span 包住
        if (i === history.length - 1 && i % 2 === 0) {
            html += '</span>';
        }
    }

    historyEl.innerHTML = html || '<span style="color:var(--coord-color)">对局开始，白方先走！</span>';
    // 自动滚到底部
    historyEl.scrollTop = historyEl.scrollHeight;
}

/**
 * 更新信息面板：子力、被吃棋子、回合指示
 */
function updateInfoPanel() {
    const material = calculateMaterial(chess);
    const history = chess.history({ verbose: true });
    const captured = getCapturedPieces(history);
    const status = getGameStatus(chess);

    // 子力
    document.getElementById('white-material').textContent = material.white;
    document.getElementById('black-material').textContent = material.black;

    // 被吃棋子
    document.getElementById('white-captured').textContent = captured.white.join(' ');
    document.getElementById('black-captured').textContent = captured.black.join(' ');

    // 回合指示
    const turn = chess.turn();
    const turnDot = document.getElementById('turn-dot');
    const turnText = document.getElementById('turn-text');

    if (status === 'checkmate' || status === 'stalemate' || status === 'draw') {
        turnText.textContent = '游戏结束';
        turnDot.className = 'dot';
        turnDot.style.background = '#888';
    } else {
        const name = turn === 'w' ? whitePlayerName : blackPlayerName;
        turnText.textContent = `${name} 走棋`;
        turnDot.className = turn === 'w' ? 'dot white-dot' : 'dot black-dot';
    }

    // 状态消息
    const msgEl = document.getElementById('status-message');
    const msg = getStatusMessage(status, turn);
    msgEl.innerHTML = msg;

    // 清除旧 class
    msgEl.className = '';
    if (status === 'check') {
        msgEl.className = 'check-msg';
        msgEl.style.display = 'block';
    } else if (status === 'checkmate') {
        msgEl.className = 'checkmate-msg';
        msgEl.style.display = 'block';
    } else if (status === 'stalemate' || status === 'draw') {
        msgEl.className = 'stalemate-msg';
        msgEl.style.display = 'block';
    } else {
        msgEl.style.display = 'none';
    }

    // 更新走棋记录
    updateMoveHistory();

    // 更新悔棋按钮
    updateUndoButton();
}

/**
 * 检查游戏是否结束
 */
function checkGameEnd() {
    if (chess.game_over()) {
        // 禁用点击（通过 chess.game_over() 在 handleSquareClick 判断）
        updateInfoPanel();
    }
}

/**
 * 悔棋处理
 */
function handleUndo() {
    if (!chess) return;

    // 游戏已结束或刚开始（无步可悔）
    const history = chess.history({ verbose: true });
    if (history.length === 0) return;

    // 当前谁按悔棋 = 当前回合方 (chess.turn())
    // 悔掉的是对手刚走的那一步
    const undoRequester = chess.turn(); // 'w' 或 'b'，按悔棋的人

    // 检查悔棋限制（看按悔棋的人有没有特权）
    const isUnlimited = (undoRequester === 'w' && unlimitedUndoColor === 'white') ||
                        (undoRequester === 'b' && unlimitedUndoColor === 'black');

    if (!isUnlimited) {
        const currentCount = undoCounts[undoRequester] || 0;
        if (currentCount >= MAX_UNDO_NORMAL) {
            const name = undoRequester === 'w' ? whitePlayerName : blackPlayerName;
            showToast(`${name} 的悔棋次数已用完 😅 (最多${MAX_UNDO_NORMAL}次)`);
            return;
        }
        undoCounts[undoRequester] = currentCount + 1;
    }

    // 执行悔棋（一次撤销两步，退回到己方刚走完的状态）
    // chess.undo() 撤销最后一步
    chess.undo();

    // 更新最后走法记录
    const newHistory = chess.history({ verbose: true });
    if (newHistory.length > 0) {
        const prevMove = newHistory[newHistory.length - 1];
        lastMoveFrom = prevMove.from;
        lastMoveTo = prevMove.to;
    } else {
        lastMoveFrom = null;
        lastMoveTo = null;
    }

    // 清除选中状态
    selectedSquare = null;
    clearMoveHints();

    // 重新渲染
    renderBoard(null, lastMoveFrom, lastMoveTo);
    updateInfoPanel();
    updateUndoButton();

    // 自动保存！
    saveGame();
}

/**
 * 更新悔棋按钮显示
 */
function updateUndoButton() {
    const countEl = document.getElementById('undo-count');
    const turn = chess ? chess.turn() : 'w';
    const isUnlimited = (turn === 'w' && unlimitedUndoColor === 'white') ||
                        (turn === 'b' && unlimitedUndoColor === 'black');

    if (isUnlimited) {
        countEl.textContent = '∞';
    } else {
        const used = undoCounts[turn] || 0;
        countEl.textContent = MAX_UNDO_NORMAL - used;
    }
}

/**
 * 重新开始游戏
 */
function resetGame() {
    // 清除存档
    clearSavedGame();

    // 显示设置面板，隐藏游戏面板
    document.getElementById('player-setup').style.display = 'block';
    document.getElementById('restore-banner').style.display = 'none';
    document.getElementById('game-info').style.display = 'none';

    // 重置
    chess = null;
    setChessInstance(null);
    selectedSquare = null;
    lastMoveFrom = null;
    lastMoveTo = null;
    clearMoveHints();

    // 清空棋盘
    document.getElementById('board').innerHTML = '';
}

/**
 * 简易 Toast 提示（几秒后自动消失）
 */
function showToast(message) {
    // 移除旧 toast
    const old = document.querySelector('.toast');
    if (old) old.remove();

    const toast = document.createElement('div');
    toast.className = 'toast';
    toast.textContent = message;
    document.body.appendChild(toast);

    // 动画弹出
    requestAnimationFrame(() => {
        toast.style.opacity = '1';
        toast.style.transform = 'translateX(-50%) translateY(0)';
    });

    // 3 秒后消失
    setTimeout(() => {
        toast.style.opacity = '0';
        toast.style.transform = 'translateX(-50%) translateY(20px)';
        setTimeout(() => toast.remove(), 300);
    }, 2500);
}

/* ==========================================
   自动存档系统（localStorage）
   关窗口也不丢棋局！
   ========================================== */

const SAVE_KEY = 'chess-game-save';

function saveGame() {
    if (!chess) return;
    const state = {
        fen: chess.fen(),
        pgn: chess.pgn(),
        whiteName: whitePlayerName,
        blackName: blackPlayerName,
        undoCounts: { ...undoCounts },
        unlimitedUndoColor: unlimitedUndoColor,
        lastMoveFrom: lastMoveFrom,
        lastMoveTo: lastMoveTo
    };
    localStorage.setItem(SAVE_KEY, JSON.stringify(state));
}

function loadSavedGame() {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return null;
    try { return JSON.parse(raw); }
    catch (e) { return null; }
}

function clearSavedGame() {
    localStorage.removeItem(SAVE_KEY);
}

/** 恢复存档 */
function restoreGame(state) {
    try {
        whitePlayerName = state.whiteName;
        blackPlayerName = state.blackName;
        undoCounts = state.undoCounts || { white: 0, black: 0 };
        unlimitedUndoColor = state.unlimitedUndoColor;
        lastMoveFrom = state.lastMoveFrom;
        lastMoveTo = state.lastMoveTo;
        selectedSquare = null;

        // 用 PGN 重建棋局（保留走法历史）
        chess = new Chess();
        setChessInstance(chess);
        if (state.pgn && chess.load_pgn(state.pgn)) {
            // PGN 加载成功，包含了所有走法历史
        } else if (state.fen) {
            chess.load(state.fen);
        } else {
            throw new Error('存档数据无效');
        }

        // 切换界面
        document.getElementById('player-setup').style.display = 'none';
        document.getElementById('restore-banner').style.display = 'none';
        document.getElementById('game-info').style.display = 'block';

        document.getElementById('white-name-display').textContent = whitePlayerName;
        document.getElementById('black-name-display').textContent = blackPlayerName;

        renderBoard(null, lastMoveFrom, lastMoveTo);
        clearMoveHints();
        updateInfoPanel();
        updateUndoButton();

        document.getElementById('board').addEventListener('click', handleSquareClick);
    } catch (e) {
        clearSavedGame();
        showToast('存档损坏，已清除。请开启新局 😢');
        document.getElementById('restore-banner').style.display = 'none';
        document.getElementById('player-setup').style.display = 'block';
    }
}
