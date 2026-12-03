"use strict";

const ROWS = 6;
const COLS = 7;
const WIN_SCORE = 100000;

let board = createBoard();
let currentPlayer = "X";
let mode = null;
let gameOver = false;
let aiThinking = false;
let history = [];

const boardElement = document.getElementById("board");
const statusElement = document.getElementById("status");
const nodesElement = document.getElementById("nodes");
const prunesElement = document.getElementById("prunes");
const elapsedElement = document.getElementById("elapsed");
const difficultyElement = document.getElementById("difficulty");
const algorithmElement = document.getElementById("algorithm");

function createBoard() {
    return Array.from({ length: ROWS }, () => Array(COLS).fill(""));
}

function createBoardView() {
    boardElement.innerHTML = "";
    for (let row = 0; row < ROWS; row++) {
        for (let col = 0; col < COLS; col++) {
            const cell = document.createElement("button");
            cell.type = "button";
            cell.className = "cell";
            cell.dataset.col = col;
            cell.setAttribute("aria-label", `Columna ${col + 1}, fila ${row + 1}`);
            boardElement.appendChild(cell);
        }
    }
}

function renderBoard() {
    const cells = boardElement.querySelectorAll(".cell");
    board.forEach((row, rowIndex) => {
        row.forEach((value, colIndex) => {
            const cell = cells[rowIndex * COLS + colIndex];
            cell.className = `cell ${value}`;
        });
    });
}

function getValidColumns(position = board) {
    const preferred = [3, 2, 4, 1, 5, 0, 6];
    return preferred.filter(col => position[0][col] === "");
}

function dropPiece(position, col, player) {
    for (let row = ROWS - 1; row >= 0; row--) {
        if (position[row][col] === "") {
            position[row][col] = player;
            return row;
        }
    }
    return -1;
}

function undoDrop(position, row, col) {
    position[row][col] = "";
}

function isFull(position) {
    return position[0].every(cell => cell !== "");
}

function getWinner(position) {
    const directions = [[0, 1], [1, 0], [1, 1], [1, -1]];
    for (let row = 0; row < ROWS; row++) {
        for (let col = 0; col < COLS; col++) {
            const player = position[row][col];
            if (!player) continue;
            for (const [dr, dc] of directions) {
                let count = 1;
                for (let step = 1; step < 4; step++) {
                    const r = row + dr * step;
                    const c = col + dc * step;
                    if (r < 0 || r >= ROWS || c < 0 || c >= COLS || position[r][c] !== player) break;
                    count++;
                }
                if (count === 4) return player;
            }
        }
    }
    return null;
}

function evaluateWindow(window, player) {
    const opponent = player === "O" ? "X" : "O";
    const own = window.filter(cell => cell === player).length;
    const rival = window.filter(cell => cell === opponent).length;
    if (rival > 0) return 0;
    if (own === 4) return WIN_SCORE;
    if (own === 3) return 120;
    if (own === 2) return 12;
    if (own === 1) return 2;
    return 0;
}

function evaluateBothSides(window, player) {
    const opponent = player === "O" ? "X" : "O";
    return evaluateWindow(window, player) - evaluateWindow(window, opponent);
}

function heuristic(position, player) {
    let score = 0;
    for (let row = 0; row < ROWS; row++) {
        for (let col = 0; col < COLS - 3; col++) {
            const window = position[row].slice(col, col + 4);
            score += evaluateBothSides(window, player);
        }
    }
    for (let col = 0; col < COLS; col++) {
        for (let row = 0; row < ROWS - 3; row++) {
            const window = [position[row][col], position[row + 1][col], position[row + 2][col], position[row + 3][col]];
            score += evaluateBothSides(window, player);
        }
    }
    for (let row = 0; row < ROWS - 3; row++) {
        for (let col = 0; col < COLS - 3; col++) {
            score += evaluateBothSides([position[row][col], position[row + 1][col + 1], position[row + 2][col + 2], position[row + 3][col + 3]], player);
            score += evaluateBothSides([position[row + 3][col], position[row + 2][col + 1], position[row + 1][col + 2], position[row][col + 3]], player);
        }
    }
    for (let row = 0; row < ROWS; row++) {
        if (position[row][3] === player) score += 6;
        if (position[row][3] === "X") score -= 4;
    }
    return score;
}

let searchNodes = 0;
let searchPrunes = 0;

function minimax(position, depth, alpha, beta, maximizing) {
    searchNodes++;
    const winner = getWinner(position);
    if (winner === "O") return { score: WIN_SCORE + depth, column: -1 };
    if (winner === "X") return { score: -WIN_SCORE - depth, column: -1 };
    if (isFull(position)) return { score: 0, column: -1 };
    if (depth === 0) return { score: heuristic(position, "O"), column: -1 };

    let bestColumn = -1;
    if (maximizing) {
        let value = -Infinity;
        for (const col of getValidColumns(position)) {
            const row = dropPiece(position, col, "O");
            const result = minimax(position, depth - 1, alpha, beta, false);
            undoDrop(position, row, col);
            if (result.score > value) {
                value = result.score;
                bestColumn = col;
            }
            alpha = Math.max(alpha, value);
            if (alpha >= beta) {
                searchPrunes++;
                break;
            }
        }
        return { score: value, column: bestColumn };
    }

    let value = Infinity;
    for (const col of getValidColumns(position)) {
        const row = dropPiece(position, col, "X");
        const result = minimax(position, depth - 1, alpha, beta, true);
        undoDrop(position, row, col);
        if (result.score < value) {
            value = result.score;
            bestColumn = col;
        }
        beta = Math.min(beta, value);
        if (alpha >= beta) {
            searchPrunes++;
            break;
        }
    }
    return { score: value, column: bestColumn };
}

function minimaxWithoutPruning(position, depth, maximizing) {
    searchNodes++;
    const winner = getWinner(position);
    if (winner === "O") return { score: WIN_SCORE + depth, column: -1 };
    if (winner === "X") return { score: -WIN_SCORE - depth, column: -1 };
    if (isFull(position)) return { score: 0, column: -1 };
    if (depth === 0) return { score: heuristic(position, "O"), column: -1 };

    let bestColumn = -1;
    if (maximizing) {
        let value = -Infinity;
        for (const col of getValidColumns(position)) {
            const row = dropPiece(position, col, "O");
            const result = minimaxWithoutPruning(position, depth - 1, false);
            undoDrop(position, row, col);
            if (result.score > value) {
                value = result.score;
                bestColumn = col;
            }
        }
        return { score: value, column: bestColumn };
    }

    let value = Infinity;
    for (const col of getValidColumns(position)) {
        const row = dropPiece(position, col, "X");
        const result = minimaxWithoutPruning(position, depth - 1, true);
        undoDrop(position, row, col);
        if (result.score < value) {
            value = result.score;
            bestColumn = col;
        }
    }
    return { score: value, column: bestColumn };
}

function findBestMove(depth) {
    searchNodes = 0;
    searchPrunes = 0;
    const start = performance.now();
    const useAlphaBeta = algorithmElement.value === "alphabeta";
    const result = useAlphaBeta
        ? minimax(board, depth, -Infinity, Infinity, true)
        : minimaxWithoutPruning(board, depth, true);
    const elapsed = Math.round(performance.now() - start);
    nodesElement.textContent = searchNodes.toLocaleString();
    prunesElement.textContent = searchPrunes.toLocaleString();
    elapsedElement.textContent = `${elapsed} ms`;
    return result.column;
}

function setStatus(text) {
    statusElement.textContent = text;
}

function finishIfNeeded() {
    const winner = getWinner(board);
    if (winner) {
        gameOver = true;
        aiThinking = false;
        setStatus(winner === "O" ? "Gana la inteligencia artificial (O)" : "Gana el jugador X");
        return true;
    }
    if (isFull(board)) {
        gameOver = true;
        aiThinking = false;
        setStatus("Empate");
        return true;
    }
    return false;
}

function playHumanMove(col) {
    if (gameOver || aiThinking || col < 0 || col >= COLS) return;
    if (board[0][col] !== "") return;

    history.push(board.map(row => [...row]));
    dropPiece(board, col, currentPlayer);
    renderBoard();
    if (finishIfNeeded()) return;

    if (mode === "ai") {
        currentPlayer = "O";
        aiThinking = true;
        setStatus("La IA está calculando...");
        window.setTimeout(playAiMove, 350);
    } else {
        currentPlayer = currentPlayer === "X" ? "O" : "X";
        setStatus(`Turno del jugador ${currentPlayer}`);
    }
}

function playAiMove() {
    if (gameOver || mode !== "ai") return;
    const depth = Number(difficultyElement.value);
    const col = findBestMove(depth);
    if (col >= 0) {
        history.push(board.map(row => [...row]));
        dropPiece(board, col, "O");
        renderBoard();
    }
    aiThinking = false;
    if (!finishIfNeeded()) {
        currentPlayer = "X";
        setStatus("Tu turno: coloca una ficha amarilla");
    }
}

function startGame(selectedMode) {
    mode = selectedMode;
    board = createBoard();
    history = [];
    currentPlayer = "X";
    gameOver = false;
    aiThinking = false;
    nodesElement.textContent = "0";
    prunesElement.textContent = "0";
    elapsedElement.textContent = "0 ms";
    renderBoard();
    setStatus(mode === "ai"
        ? "Tu turno: coloca una ficha amarilla"
        : "Turno del jugador X");
}

function undoMove() {
    if (gameOver) {
        gameOver = false;
        aiThinking = false;
    }
    if (!history.length) return;

    if (mode === "ai") {
        if (history.length >= 2) {
            board = history[history.length - 2];
            history.splice(-2, 2);
        } else {
            board = history.pop();
        }
        currentPlayer = "X";
        aiThinking = false;
    } else {
        board = history.pop();
        currentPlayer = currentPlayer === "X" ? "O" : "X";
    }
    renderBoard();
    setStatus(mode === "ai"
        ? "Tu turno: coloca una ficha amarilla"
        : `Turno del jugador ${currentPlayer}`);
}

createBoardView();
boardElement.addEventListener("click", event => {
    const cell = event.target.closest(".cell");
    if (cell) playHumanMove(Number(cell.dataset.col));
});

document.getElementById("new-ai").addEventListener("click", () => startGame("ai"));
document.getElementById("new-pvp").addEventListener("click", () => startGame("pvp"));
document.getElementById("undo").addEventListener("click", undoMove);
document.getElementById("print").addEventListener("click", () => window.print());
