/**
 * Snake and Ladders - Complete Game Engine
 * FIXED: AI turn loop, dice button, correct board numbering
 * UPDATED: Snake/Ladder positions per requirements
 */

// ==================== Configuration ====================
const CONFIG = {
    API_BASE: '/api',
    ANIMATION_DELAY: {
        DICE_ROLL: 800,
        TOKEN_MOVE: 400,
        AI_TURN_DELAY: 1200,
        TOAST: 3000
    },
    // Player colors - distinct and visible
    PLAYER_COLORS: ['#00c8ff', '#ff6b35', '#ff2d95', '#00ff88'],
    
    // Snake and Ladder positions - EXACTLY as specified
    // Snakes: head -> tail (player slides DOWN from head to tail)
    SNAKES: {
        17: 7,
        54: 34,
        62: 19,
        87: 24,
        99: 78
    },
    // Ladders: bottom -> top (player climbs UP from bottom to top)
    LADDERS: {
        4: 14,
        9: 31,
        28: 84
    }
};

// ==================== Game State ====================
const GameState = {
    gameMode: 'hvh',
    playerCount: 2,
    aiCount: 1,
    aiDifficulty: 'medium',
    players: [],
    currentPlayer: null,
    currentPlayerIndex: 0,
    gameStarted: false,
    gameOver: false,
    moveHistory: [],
    diceHistory: [],
    isProcessing: false,
    turnCount: 0
};

// ==================== DOM Elements ====================
let DOM = {};
let canvas = null;
let ctx = null;
let cellSize = 0;
let boardOffset = { x: 0, y: 0 };
let boardSize = 0;

// ==================== Initialize DOM References ====================
function initDOMReferences() {
    DOM = {
        setupScreen: document.getElementById('setup-screen'),
        gameScreen: document.getElementById('game-screen'),
        
        modeButtons: document.querySelectorAll('.mode-btn'),
        countButtons: document.querySelectorAll('.count-btn'),
        aiButtons: document.querySelectorAll('.ai-btn'),
        difficultyButtons: document.querySelectorAll('.difficulty-btn'),
        playersConfig: document.getElementById('players-config'),
        playerCountSection: document.getElementById('player-count-section'),
        aiCountSection: document.getElementById('ai-count-section'),
        difficultySection: document.getElementById('difficulty-section'),
        countHint: document.getElementById('count-hint'),
        startGameBtn: document.getElementById('start-game-btn'),
        
        boardCanvas: document.getElementById('board-canvas'),
        tokensLayer: document.getElementById('tokens-layer'),
        dice: document.getElementById('dice'),
        rollDiceBtn: document.getElementById('roll-dice-btn'),
        currentTurnDisplay: document.getElementById('current-turn-display'),
        playersList: document.getElementById('players-list'),
        gameMessages: document.getElementById('game-messages'),
        diceHistory: document.getElementById('dice-history'),
        statusText: document.getElementById('status-text'),
        roundNumber: document.getElementById('round-number'),
        lastEvent: document.getElementById('last-event'),
        restartBtn: document.getElementById('restart-btn'),
        newGameBtn: document.getElementById('new-game-btn'),
        
        winnerModal: document.getElementById('winner-modal'),
        winnerName: document.getElementById('winner-name'),
        winnerStats: document.getElementById('winner-stats'),
        playAgainBtn: document.getElementById('play-again-btn'),
        newGameModalBtn: document.getElementById('new-game-modal-btn'),
        confettiContainer: document.getElementById('confetti-container'),
        
        toast: document.getElementById('toast')
    };
    
    canvas = DOM.boardCanvas;
    ctx = canvas.getContext('2d');
}

// ==================== Utility Functions ====================

function showToast(message, icon = 'ℹ️', type = 'info') {
    const toastIcon = DOM.toast.querySelector('.toast-icon');
    const toastMessage = DOM.toast.querySelector('.toast-message');
    
    DOM.toast.classList.remove('toast-success', 'toast-error', 'toast-warning', 'toast-info');
    DOM.toast.classList.add(`toast-${type}`);
    
    toastIcon.textContent = icon;
    toastMessage.textContent = message;
    DOM.toast.classList.add('show');
    
    setTimeout(() => {
        DOM.toast.classList.remove('show');
    }, CONFIG.ANIMATION_DELAY.TOAST);
}

async function apiRequest(endpoint, method = 'GET', data = null) {
    const options = {
        method,
        headers: { 'Content-Type': 'application/json' }
    };
    
    if (data) {
        options.body = JSON.stringify(data);
    }
    
    try {
        const response = await fetch(`${CONFIG.API_BASE}${endpoint}`, options);
        const result = await response.json();
        
        if (!response.ok) {
            throw new Error(result.error || 'An error occurred');
        }
        
        return result;
    } catch (error) {
        console.error('API Error:', error);
        showToast(error.message, '❌', 'error');
        throw error;
    }
}

function sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
}

function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

// ==================== Setup Functions ====================

function initSetup() {
    DOM.modeButtons.forEach(btn => {
        btn.addEventListener('click', () => {
            DOM.modeButtons.forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            GameState.gameMode = btn.dataset.mode;
            updateSetupUI();
        });
    });
    
    DOM.countButtons.forEach(btn => {
        btn.addEventListener('click', () => {
            DOM.countButtons.forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            GameState.playerCount = parseInt(btn.dataset.count);
            updateSetupUI();
        });
    });
    
    DOM.aiButtons.forEach(btn => {
        btn.addEventListener('click', () => {
            DOM.aiButtons.forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            GameState.aiCount = parseInt(btn.dataset.ai);
            updateAICountHint();
            updatePlayerConfigs();
        });
    });
    
    DOM.difficultyButtons.forEach(btn => {
        btn.addEventListener('click', () => {
            DOM.difficultyButtons.forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            GameState.aiDifficulty = btn.dataset.difficulty;
            updateDifficultyBadges();
        });
    });
    
    DOM.startGameBtn.addEventListener('click', startGame);
    
    updateSetupUI();
}

function updateSetupUI() {
    const mode = GameState.gameMode;
    
    if (mode === 'hvh') {
        DOM.playerCountSection.style.display = 'block';
        DOM.aiCountSection.style.display = 'none';
        DOM.difficultySection.style.display = 'none';
        updateCountHint();
    } else {
        DOM.playerCountSection.style.display = 'none';
        DOM.aiCountSection.style.display = 'block';
        DOM.difficultySection.style.display = 'block';
        updateAICountHint();
    }
    
    updatePlayerConfigs();
}

function updateCountHint() {
    const count = GameState.playerCount;
    DOM.countHint.textContent = `${count} human player${count > 1 ? 's' : ''}`;
}

function updateAICountHint() {
    const aiCount = GameState.aiCount;
    const hint = DOM.aiCountSection.querySelector('.ai-hint');
    hint.textContent = `You vs ${aiCount} AI opponent${aiCount > 1 ? 's' : ''}`;
}

function updateDifficultyBadges() {
    document.querySelectorAll('.ai-difficulty-badge').forEach(badge => {
        badge.textContent = GameState.aiDifficulty.toUpperCase();
    });
}

function updatePlayerConfigs() {
    DOM.playersConfig.innerHTML = '';
    
    const mode = GameState.gameMode;
    let configs = [];
    
    if (mode === 'hvh') {
        for (let i = 0; i < GameState.playerCount; i++) {
            configs.push({ index: i, isAI: false });
        }
    } else {
        configs.push({ index: 0, isAI: false });
        for (let i = 0; i < GameState.aiCount; i++) {
            configs.push({ index: i + 1, isAI: true });
        }
    }
    
    configs.forEach(config => {
        const item = createPlayerConfigItem(config.index, config.isAI);
        DOM.playersConfig.appendChild(item);
    });
}

function createPlayerConfigItem(index, isAI) {
    const item = document.createElement('div');
    item.className = 'player-config-item';
    
    const defaultName = isAI ? `AI Bot ${index}` : `Player ${index + 1}`;
    const color = CONFIG.PLAYER_COLORS[index % 4];
    
    item.innerHTML = `
        <div class="player-color-indicator" style="background: ${color}; box-shadow: 0 0 12px ${color}50;">
            ${index + 1}
        </div>
        <div class="player-input-group">
            <input type="text" 
                   id="player-name-${index}" 
                   placeholder="Enter name" 
                   value="${defaultName}"
                   maxlength="12">
            ${isAI ? `<span class="ai-difficulty-badge">${GameState.aiDifficulty.toUpperCase()}</span>` : ''}
        </div>
    `;
    
    return item;
}

// ==================== Game Start ====================

async function startGame() {
    const playerConfigs = [];
    const mode = GameState.gameMode;
    
    if (mode === 'hvh') {
        for (let i = 0; i < GameState.playerCount; i++) {
            const nameInput = document.getElementById(`player-name-${i}`);
            playerConfigs.push({
                name: nameInput.value.trim() || `Player ${i + 1}`,
                type: 'human',
                difficulty: null
            });
        }
    } else {
        const nameInput = document.getElementById('player-name-0');
        playerConfigs.push({
            name: nameInput.value.trim() || 'Player 1',
            type: 'human',
            difficulty: null
        });
        
        for (let i = 0; i < GameState.aiCount; i++) {
            const nameInput = document.getElementById(`player-name-${i + 1}`);
            playerConfigs.push({
                name: nameInput.value.trim() || `AI Bot ${i + 1}`,
                type: 'ai',
                difficulty: GameState.aiDifficulty
            });
        }
    }
    
    try {
        DOM.startGameBtn.disabled = true;
        DOM.startGameBtn.innerHTML = '<span class="btn-icon">⏳</span> Starting...';
        
        await apiRequest('/validate_setup', 'POST', { players: playerConfigs });
        const result = await apiRequest('/new_game', 'POST', { players: playerConfigs });
        
        if (result.success) {
            // Reset ALL state
            GameState.isProcessing = false;
            GameState.gameOver = false;
            GameState.diceHistory = [];
            updateGameState(result.game_state);
            showGameScreen();
            showToast('Game started! Roll the dice!', '🎮', 'success');
            
            // Check if first player is AI - trigger after delay
            if (GameState.currentPlayer && GameState.currentPlayer.player_type === 'ai') {
                await sleep(CONFIG.ANIMATION_DELAY.AI_TURN_DELAY);
                executeAITurn();
            } else {
                // Human first - enable button
                updateDiceButton();
            }
        }
    } catch (error) {
        console.error('Failed to start game:', error);
    } finally {
        DOM.startGameBtn.disabled = false;
        DOM.startGameBtn.innerHTML = '<span class="btn-icon">▶</span> Start Game';
    }
}

function showGameScreen() {
    DOM.setupScreen.classList.remove('active');
    DOM.gameScreen.classList.add('active');
    
    setTimeout(() => {
        initBoard();
    }, 100);
}

function showSetupScreen() {
    DOM.gameScreen.classList.remove('active');
    DOM.setupScreen.classList.add('active');
}

// ==================== Board Drawing ====================

function initBoard() {
    resizeCanvas();
    drawBoard();
    placeAllTokens();
    
    window.addEventListener('resize', () => {
        resizeCanvas();
        drawBoard();
        placeAllTokens();
    });
}

function resizeCanvas() {
    const container = canvas.parentElement;
    boardSize = Math.min(container.clientWidth, container.clientHeight, 600);
    canvas.width = boardSize;
    canvas.height = boardSize;
    cellSize = (boardSize - 20) / 10;
    boardOffset = { x: 10, y: 10 };
}

function drawBoard() {
    // Clear canvas
    ctx.fillStyle = '#080818';
    ctx.fillRect(0, 0, boardSize, boardSize);
    
    // Draw all cells first
    for (let row = 0; row < 10; row++) {
        for (let col = 0; col < 10; col++) {
            const cellNum = getCellNumber(row, col);
            drawCell(row, col, cellNum);
        }
    }
    
    // Draw ladders FIRST (behind snakes)
    drawLadders();
    
    // Draw snakes ON TOP
    drawSnakes();
}

/**
 * CORRECT Zig-Zag Board Numbering
 * 
 * Layout:
 * 100 99 98 97 96 95 94 93 92 91  (row 0: left-to-right)
 * 81 82 83 84 85 86 87 88 89 90  (row 1: right-to-left)
 * 80 79 78 77 76 75 74 73 72 71  (row 2: left-to-right)
 * ...and so on alternating
 * 1  2  3  4  5  6  7  8  9  10  (row 9: left-to-right for 1-10)
 */
function getCellNumber(row, col) {
    // Row 0 contains 100-91 (left to right)
    // Row 1 contains 81-90 (left to right, but 81 is on right)
    // Row 2 contains 80-71 (left to right)
    // etc.
    
    const startNum = 100 - (row * 10);
    
    if (row % 2 === 0) {
        // Even rows: numbers go LEFT to RIGHT (100, 99, 98... or 80, 79, 78...)
        return startNum - col;
    } else {
        // Odd rows: numbers go RIGHT to LEFT (81, 82, 83... with 81 at rightmost)
        return startNum - (9 - col);
    }
}

function getCellCoords(cellNum) {
    // Convert cell number (1-100) to row, col coordinates
    // Row 9 contains cells 1-10
    // Row 0 contains cells 91-100
    
    const row = 9 - Math.floor((cellNum - 1) / 10);
    const colInRow = (cellNum - 1) % 10;
    
    let col;
    if (row % 2 === 0) {
        // Even rows: numbers decrease left-to-right
        // So cell 100 is at col 0, cell 91 is at col 9
        col = 9 - colInRow;
    } else {
        // Odd rows: numbers increase left-to-right
        // So cell 81 is at col 9, cell 90 is at col 0
        col = colInRow;
    }
    
    return { row, col };
}

function drawCell(row, col, cellNum) {
    const x = boardOffset.x + col * cellSize;
    const y = boardOffset.y + row * cellSize;
    
    // Cell gradient - alternating colors
    const gradient = ctx.createLinearGradient(x, y, x + cellSize, y + cellSize);
    
    if ((row + col) % 2 === 0) {
        gradient.addColorStop(0, '#1a1a35');
        gradient.addColorStop(1, '#12122a');
    } else {
        gradient.addColorStop(0, '#1e1e40');
        gradient.addColorStop(1, '#161630');
    }
    
    ctx.fillStyle = gradient;
    ctx.fillRect(x, y, cellSize - 2, cellSize - 2);
    
    // Special cells highlighting
    if (cellNum === 1) {
        // Start position - purple glow
        ctx.fillStyle = 'rgba(122, 92, 255, 0.35)';
        ctx.fillRect(x, y, cellSize - 2, cellSize - 2);
    } else if (cellNum === 100) {
        // Win position - gold glow
        ctx.fillStyle = 'rgba(255, 184, 0, 0.35)';
        ctx.fillRect(x, y, cellSize - 2, cellSize - 2);
    } else if (CONFIG.SNAKES[cellNum]) {
        // Snake head - red tint
        ctx.fillStyle = 'rgba(255, 51, 102, 0.3)';
        ctx.fillRect(x, y, cellSize - 2, cellSize - 2);
    } else if (CONFIG.LADDERS[cellNum]) {
        // Ladder bottom - green tint
        ctx.fillStyle = 'rgba(0, 255, 136, 0.25)';
        ctx.fillRect(x, y, cellSize - 2, cellSize - 2);
    }
    
    // Cell border
    ctx.strokeStyle = 'rgba(122, 92, 255, 0.2)';
    ctx.lineWidth = 1;
    ctx.strokeRect(x, y, cellSize - 2, cellSize - 2);
    
    // Cell number
    ctx.fillStyle = 'rgba(180, 180, 200, 0.7)';
    ctx.font = `bold ${cellSize * 0.26}px Orbitron, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(cellNum.toString(), x + cellSize / 2 - 1, y + cellSize / 2);
}

function drawSnakes() {
    Object.entries(CONFIG.SNAKES).forEach(([start, end]) => {
        drawSnake(parseInt(start), parseInt(end));
    });
}

function drawSnake(start, end) {
    const startCoords = getCellCoords(start);
    const endCoords = getCellCoords(end);
    
    const startX = boardOffset.x + startCoords.col * cellSize + cellSize / 2;
    const startY = boardOffset.y + startCoords.row * cellSize + cellSize / 2;
    const endX = boardOffset.x + endCoords.col * cellSize + cellSize / 2;
    const endY = boardOffset.y + endCoords.row * cellSize + cellSize / 2;
    
    // Snake body - curved path
    ctx.beginPath();
    ctx.moveTo(startX, startY);
    
    const dx = endX - startX;
    const dy = endY - startY;
    const perpX = -dy * 0.35;
    const perpY = dx * 0.35;
    
    ctx.bezierCurveTo(
        startX + perpX * 0.6, startY + perpY * 0.6,
        endX + perpX * 0.6, endY + perpY * 0.6,
        endX, endY
    );
    
    // Body gradient
    const gradient = ctx.createLinearGradient(startX, startY, endX, endY);
    gradient.addColorStop(0, '#ff3366');
    gradient.addColorStop(0.5, '#ff6699');
    gradient.addColorStop(1, '#cc2952');
    
    ctx.strokeStyle = gradient;
    ctx.lineWidth = Math.max(8, cellSize * 0.12);
    ctx.lineCap = 'round';
    ctx.stroke();
    
    // Snake head (at START position - where player lands)
    const headRadius = Math.max(12, cellSize * 0.18);
    
    // Glow effect
    ctx.shadowColor = '#ff3366';
    ctx.shadowBlur = 15;
    
    ctx.beginPath();
    ctx.arc(startX, startY, headRadius, 0, Math.PI * 2);
    ctx.fillStyle = '#ff3366';
    ctx.fill();
    ctx.strokeStyle = '#ff6699';
    ctx.lineWidth = 2;
    ctx.stroke();
    
    // Reset shadow
    ctx.shadowBlur = 0;
    
    // Eyes
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(startX - 4, startY - 3, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(startX + 4, startY - 3, 3, 0, Math.PI * 2);
    ctx.fill();
    
    // Pupils
    ctx.fillStyle = '#000000';
    ctx.beginPath();
    ctx.arc(startX - 4, startY - 3, 1.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(startX + 4, startY - 3, 1.5, 0, Math.PI * 2);
    ctx.fill();
    
    // Tongue
    ctx.strokeStyle = '#ff3366';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(startX, startY - headRadius + 2);
    ctx.lineTo(startX, startY - headRadius - 6);
    ctx.lineTo(startX - 3, startY - headRadius - 10);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(startX, startY - headRadius - 6);
    ctx.lineTo(startX + 3, startY - headRadius - 10);
    ctx.stroke();
    
    // Snake tail (at END position - where player ends up)
    const tailRadius = Math.max(6, cellSize * 0.1);
    ctx.beginPath();
    ctx.arc(endX, endY, tailRadius, 0, Math.PI * 2);
    ctx.fillStyle = '#cc2952';
    ctx.fill();
}

function drawLadders() {
    Object.entries(CONFIG.LADDERS).forEach(([start, end]) => {
        drawLadder(parseInt(start), parseInt(end));
    });
}

function drawLadder(start, end) {
    const startCoords = getCellCoords(start);
    const endCoords = getCellCoords(end);
    
    const startX = boardOffset.x + startCoords.col * cellSize + cellSize / 2;
    const startY = boardOffset.y + startCoords.row * cellSize + cellSize / 2;
    const endX = boardOffset.x + endCoords.col * cellSize + cellSize / 2;
    const endY = boardOffset.y + endCoords.row * cellSize + cellSize / 2;
    
    const angle = Math.atan2(endY - startY, endX - startX);
    const ladderWidth = Math.max(18, cellSize * 0.28);
    
    // Glow effect
    ctx.shadowColor = '#00ff88';
    ctx.shadowBlur = 12;
    
    // Rails
    const rail1StartX = startX + Math.cos(angle + Math.PI / 2) * (ladderWidth / 2);
    const rail1StartY = startY + Math.sin(angle + Math.PI / 2) * (ladderWidth / 2);
    const rail1EndX = endX + Math.cos(angle + Math.PI / 2) * (ladderWidth / 2);
    const rail1EndY = endY + Math.sin(angle + Math.PI / 2) * (ladderWidth / 2);
    
    const rail2StartX = startX + Math.cos(angle - Math.PI / 2) * (ladderWidth / 2);
    const rail2StartY = startY + Math.sin(angle - Math.PI / 2) * (ladderWidth / 2);
    const rail2EndX = endX + Math.cos(angle - Math.PI / 2) * (ladderWidth / 2);
    const rail2EndY = endY + Math.sin(angle - Math.PI / 2) * (ladderWidth / 2);
    
    // Draw rails
    ctx.beginPath();
    ctx.moveTo(rail1StartX, rail1StartY);
    ctx.lineTo(rail1EndX, rail1EndY);
    ctx.strokeStyle = '#00ff88';
    ctx.lineWidth = Math.max(4, cellSize * 0.06);
    ctx.stroke();
    
    ctx.beginPath();
    ctx.moveTo(rail2StartX, rail2StartY);
    ctx.lineTo(rail2EndX, rail2EndY);
    ctx.strokeStyle = '#00cc6a';
    ctx.stroke();
    
    // Reset shadow
    ctx.shadowColor = 'transparent';
    ctx.shadowBlur = 0;
    
    // Rungs
    const length = Math.sqrt(Math.pow(endX - startX, 2) + Math.pow(endY - startY, 2));
    const rungCount = Math.max(3, Math.floor(length / (cellSize * 0.4)));
    
    for (let i = 1; i < rungCount; i++) {
        const t = i / rungCount;
        const rungX = startX + (endX - startX) * t;
        const rungY = startY + (endY - startY) * t;
        
        const rx1 = rungX + Math.cos(angle + Math.PI / 2) * (ladderWidth / 2);
        const ry1 = rungY + Math.sin(angle + Math.PI / 2) * (ladderWidth / 2);
        const rx2 = rungX + Math.cos(angle - Math.PI / 2) * (ladderWidth / 2);
        const ry2 = rungY + Math.sin(angle - Math.PI / 2) * (ladderWidth / 2);
        
        ctx.beginPath();
        ctx.moveTo(rx1, ry1);
        ctx.lineTo(rx2, ry2);
        ctx.strokeStyle = '#00ff88';
        ctx.lineWidth = Math.max(2, cellSize * 0.03);
        ctx.stroke();
    }
}

// ==================== Token Management ====================

function placeAllTokens() {
    DOM.tokensLayer.innerHTML = '';
    
    // Group players by position
    const positionGroups = {};
    GameState.players.forEach(player => {
        const pos = player.position || 0;
        if (!positionGroups[pos]) {
            positionGroups[pos] = [];
        }
        positionGroups[pos].push(player);
    });
    
    // Create tokens for each position group
    Object.entries(positionGroups).forEach(([position, players]) => {
        players.forEach((player, idx) => {
            const token = createToken(player, players.length, idx);
            positionToken(token, parseInt(position), players.length, idx);
            DOM.tokensLayer.appendChild(token);
        });
    });
}

function createToken(player, totalAtPos, index) {
    const token = document.createElement('div');
    token.className = 'player-token';
    token.id = `token-${player.id}`;
    token.style.background = player.color;
    token.style.color = 'white';
    token.textContent = player.id + 1;
    
    if (GameState.currentPlayer && player.id === GameState.currentPlayer.id) {
        token.classList.add('active');
    }
    
    token.style.boxShadow = `0 0 15px ${player.color}`;
    
    return token;
}

function positionToken(token, position, totalAtPos, index) {
    // Position 0 means "off board" (start) - show at cell 1 area
    const displayPos = position === 0 ? 0 : position;
    const coords = getCellCoords(displayPos);
    
    const cellX = boardOffset.x + coords.col * cellSize;
    const cellY = boardOffset.y + coords.row * cellSize;
    
    let centerX = cellX + cellSize / 2;
    let centerY = cellY + cellSize / 2;
    
    // Offset for multiple tokens on same cell
    if (totalAtPos > 1) {
        const offset = Math.max(10, cellSize * 0.18);
        const angle = (index / totalAtPos) * Math.PI * 2;
        centerX += Math.cos(angle) * offset;
        centerY += Math.sin(angle) * offset;
    }
    
    const tokenSize = Math.max(26, cellSize * 0.4);
    token.style.width = `${tokenSize}px`;
    token.style.height = `${tokenSize}px`;
    token.style.left = `${centerX - tokenSize / 2}px`;
    token.style.top = `${centerY - tokenSize / 2}px`;
    token.style.fontSize = `${tokenSize * 0.4}px`;
}

async function animateTokenMove(playerId, fromPos, toPos) {
    const token = document.getElementById(`token-${playerId}`);
    if (!token) return;
    
    const player = GameState.players.find(p => p.id === playerId);
    if (!player) return;
    
    token.classList.remove('active');
    token.classList.add('token-moving');
    
    const coords = getCellCoords(toPos);
    const cellX = boardOffset.x + coords.col * cellSize;
    const cellY = boardOffset.y + coords.row * cellSize;
    
    let targetX = cellX + cellSize / 2;
    let targetY = cellY + cellSize / 2;
    
    // Check for other tokens at destination
    const playersAtPos = GameState.players.filter(p => (p.position || 0) === toPos && p.id !== playerId);
    if (playersAtPos.length > 0) {
        const offset = Math.max(10, cellSize * 0.18);
        const index = playersAtPos.length;
        const angle = (index / (playersAtPos.length + 1)) * Math.PI * 2;
        targetX += Math.cos(angle) * offset;
        targetY += Math.sin(angle) * offset;
    }
    
    const tokenSize = Math.max(26, cellSize * 0.4);
    token.style.left = `${targetX - tokenSize / 2}px`;
    token.style.top = `${targetY - tokenSize / 2}px`;
    
    await sleep(CONFIG.ANIMATION_DELAY.TOKEN_MOVE);
    
    token.classList.remove('token-moving');
    player.position = toPos;
    
    placeAllTokens();
}

// ==================== Game State Update ====================

function updateGameState(state) {
    GameState.players = state.players;
    GameState.currentPlayer = state.current_player;
    GameState.currentPlayerIndex = state.current_player_index;
    GameState.gameStarted = state.game_started;
    GameState.gameOver = state.game_over;
    GameState.moveHistory = state.move_history || [];
    GameState.turnCount = state.turn_count || 0;
    
    renderPlayersList();
    renderCurrentTurn();
    renderMessages();
    updateStatusDisplay();
    placeAllTokens();
    
    if (state.winner) {
        showWinnerModal(state.winner);
    }
}

function renderPlayersList() {
    DOM.playersList.innerHTML = '';
    
    GameState.players.forEach(player => {
        const item = document.createElement('div');
        item.className = 'player-item';
        item.dataset.playerId = player.id;
        
        if (GameState.currentPlayer && player.id === GameState.currentPlayer.id) {
            item.classList.add('active');
        }
        
        item.innerHTML = `
            <div class="player-avatar" style="background: ${player.color}; box-shadow: 0 0 12px ${player.color};">
                ${player.id + 1}
            </div>
            <div class="player-info">
                <div class="player-name-display">${escapeHtml(player.name)}</div>
                <div class="player-position">Pos: ${player.position || 'Start'}</div>
            </div>
            ${player.player_type === 'ai' ? 
                `<span class="player-badge ai-badge">${player.difficulty?.toUpperCase() || 'AI'}</span>` : 
                `<span class="player-badge human-badge">YOU</span>`}
        `;
        
        DOM.playersList.appendChild(item);
    });
}

function renderCurrentTurn() {
    if (!GameState.currentPlayer) return;
    
    const player = GameState.currentPlayer;
    
    DOM.currentTurnDisplay.innerHTML = `
        <div class="player-indicator">
            <span class="player-dot" style="background: ${player.color}; box-shadow: 0 0 12px ${player.color};"></span>
            <span class="player-name-turn">${escapeHtml(player.name)}</span>
        </div>
        <span class="player-type-badge ${player.player_type === 'ai' ? 'ai-turn' : 'human-turn'}">
            ${player.player_type === 'ai' ? '🤖 AI' : '👤 Human'}
        </span>
    `;
    
    updateDiceButton();
}

function updateDiceButton() {
    const player = GameState.currentPlayer;
    if (!player) {
        DOM.rollDiceBtn.disabled = true;
        return;
    }
    
    const isHuman = player.player_type === 'human';
    const canRoll = isHuman && !GameState.gameOver && !GameState.isProcessing;
    
    DOM.rollDiceBtn.disabled = !canRoll;
    
    if (GameState.gameOver) {
        DOM.rollDiceBtn.innerHTML = '<span class="roll-icon">🏆</span> Game Over';
    } else if (!isHuman) {
        DOM.rollDiceBtn.innerHTML = '<span class="roll-icon">🤖</span> AI Turn...';
    } else if (GameState.isProcessing) {
        DOM.rollDiceBtn.innerHTML = '<span class="roll-icon">⏳</span> Wait...';
    } else {
        DOM.rollDiceBtn.innerHTML = '<span class="roll-icon">🎲</span> Roll Dice';
    }
}

function renderMessages() {
    if (GameState.moveHistory.length === 0) {
        DOM.gameMessages.innerHTML = '<p class="no-moves">Game started - roll the dice!</p>';
        return;
    }
    
    DOM.gameMessages.innerHTML = '';
    
    const recent = GameState.moveHistory.slice(-10).reverse();
    
    recent.forEach(move => {
        const item = document.createElement('div');
        item.className = 'message-item';
        if (move.snake_hit) item.classList.add('snake');
        if (move.ladder_hit) item.classList.add('ladder');
        
        let text;
        if (move.snake_hit) {
            text = `🐍 ${move.player_name} rolled ${move.dice_roll} → snake at ${move.to_position}! Slid to ${move.final_position}`;
        } else if (move.ladder_hit) {
            text = `🪜 ${move.player_name} rolled ${move.dice_roll} → ladder at ${move.to_position}! Climbed to ${move.final_position}`;
        } else {
            text = `🎲 ${move.player_name} rolled ${move.dice_roll} → moved to ${move.final_position}`;
        }
        
        item.textContent = text;
        DOM.gameMessages.appendChild(item);
    });
}

function updateStatusDisplay() {
    if (GameState.gameOver) {
        DOM.statusText.textContent = 'Game Over!';
        const winner = GameState.players.find(p => p.position === 100);
        DOM.lastEvent.textContent = winner ? `${winner.name} wins!` : 'Game ended';
    } else if (GameState.isProcessing) {
        DOM.statusText.textContent = 'Processing...';
    } else if (GameState.currentPlayer) {
        DOM.statusText.textContent = `${GameState.currentPlayer.name}'s turn`;
    }
    
    DOM.roundNumber.textContent = GameState.turnCount || 1;
}

function addDiceToHistory(value) {
    GameState.diceHistory.push(value);
    
    if (GameState.diceHistory.length === 1) {
        DOM.diceHistory.innerHTML = '';
    }
    
    const item = document.createElement('div');
    item.className = 'dice-roll-item';
    item.textContent = value;
    DOM.diceHistory.appendChild(item);
}

// ==================== Dice Functions ====================

async function rollDice() {
    // GUARD: Don't allow roll if processing or game over
    if (GameState.isProcessing || GameState.gameOver) {
        console.log('Blocked roll: processing or game over');
        return;
    }
    
    // GUARD: Only human can roll
    if (GameState.currentPlayer?.player_type !== 'human') {
        console.log('Blocked roll: not human turn');
        return;
    }
    
    // Set processing flag
    GameState.isProcessing = true;
    DOM.rollDiceBtn.disabled = true;
    
    try {
        // Animate dice rolling
        animateDice();
        
        // Call API to roll
        const result = await apiRequest('/roll_dice', 'POST');
        const diceValue = result.dice_value;
        
        await sleep(CONFIG.ANIMATION_DELAY.DICE_ROLL);
        
        // Update display
        updateDiceDisplay(diceValue);
        addDiceToHistory(diceValue);
        
        showToast(`${GameState.currentPlayer.name} rolled ${diceValue}`, '🎲', 'info');
        DOM.lastEvent.textContent = `Rolled ${diceValue}`;
        
        // Move the player
        await movePlayer(diceValue);
        
    } catch (error) {
        console.error('Roll error:', error);
        GameState.isProcessing = false;
        updateDiceButton();
    }
}

function animateDice() {
    DOM.dice.classList.add('rolling');
    
    let count = 0;
    const interval = setInterval(() => {
        const face = DOM.dice.querySelector('.dice-face');
        face.textContent = Math.floor(Math.random() * 6) + 1;
        count++;
        if (count >= 12) clearInterval(interval);
    }, 50);
}

function updateDiceDisplay(value) {
    DOM.dice.classList.remove('rolling');
    const face = DOM.dice.querySelector('.dice-face');
    face.textContent = value;
    
    // Flash effect
    DOM.dice.style.boxShadow = '0 0 30px rgba(122, 92, 255, 0.8)';
    setTimeout(() => {
        DOM.dice.style.boxShadow = '';
    }, 500);
}

async function movePlayer(diceValue) {
    try {
        const result = await apiRequest('/move_player', 'POST', { dice_value: diceValue });
        
        if (result.success) {
            const move = result.move_result;
            
            if (move.position_changed) {
                // Animate token movement
                await animateTokenMove(
                    GameState.currentPlayer.id,
                    move.old_position,
                    move.final_position
                );
                
                if (move.snake_hit) {
                    showToast(`🐍 Slid down to ${move.final_position}!`, '🐍', 'warning');
                    DOM.lastEvent.textContent = `Snake! → ${move.final_position}`;
                } else if (move.ladder_hit) {
                    showToast(`🪜 Climbed to ${move.final_position}!`, '🪜', 'success');
                    DOM.lastEvent.textContent = `Ladder! → ${move.final_position}`;
                }
            } else {
                showToast(move.message, '⚠️', 'warning');
                DOM.lastEvent.textContent = 'Need exact roll';
            }
            
            // Check for game over
            if (move.game_over) {
                GameState.gameOver = true;
                GameState.isProcessing = false;
                await sleep(500);
                showWinnerModal(move.winner);
                return;
            }
            
            // IMPORTANT: Reset processing BEFORE next turn
            GameState.isProcessing = false;
            
            // Advance to next turn
            await sleep(300);
            await nextTurn();
        }
    } catch (error) {
        console.error('Move error:', error);
        GameState.isProcessing = false;
        updateDiceButton();
    }
}

// ==================== Turn Management ====================

async function nextTurn() {
    try {
        // Call server to advance turn by ONE
        const result = await apiRequest('/next_turn', 'POST');
        
        if (result.success) {
            const newPlayer = result.game_state.current_player;
            
            // Update local state
            GameState.currentPlayer = newPlayer;
            GameState.currentPlayerIndex = result.game_state.current_player_index;
            GameState.players = result.game_state.players;
            GameState.turnCount = result.game_state.turn_count || GameState.turnCount + 1;
            
            // Update UI
            renderPlayersList();
            renderCurrentTurn();
            renderMessages();
            updateStatusDisplay();
            
            // Check if next player is AI
            if (newPlayer && newPlayer.player_type === 'ai' && !GameState.gameOver) {
                // Delay then execute AI turn
                await sleep(CONFIG.ANIMATION_DELAY.AI_TURN_DELAY);
                executeAITurn();
            } else {
                // Human turn - enable button
                GameState.isProcessing = false;
                updateDiceButton();
            }
        }
    } catch (error) {
        console.error('Next turn error:', error);
        GameState.isProcessing = false;
        updateDiceButton();
    }
}

// ==================== AI Turn - FIXED TO TAKE ONLY ONE TURN ====================

async function executeAITurn() {
    // GUARD: Don't run if processing or game over
    if (GameState.isProcessing || GameState.gameOver) {
        console.log('AI turn blocked: processing or game over');
        return;
    }
    
    // GUARD: Current player must be AI
    const currentPlayer = GameState.currentPlayer;
    if (!currentPlayer || currentPlayer.player_type !== 'ai') {
        console.log('AI turn blocked: not AI turn');
        GameState.isProcessing = false;
        updateDiceButton();
        return;
    }
    
    // Set processing flag
    GameState.isProcessing = true;
    updateDiceButton();
    DOM.statusText.textContent = `${currentPlayer.name} thinking...`;
    
    try {
        // Animate dice
        animateDice();
        
        // Call AI turn API - this rolls AND moves in ONE call
        const result = await apiRequest('/ai_turn', 'POST');
        
        if (result.success) {
            const diceValue = result.dice_value;
            const move = result.move_result;
            
            await sleep(CONFIG.ANIMATION_DELAY.DICE_ROLL);
            
            // Update dice display
            updateDiceDisplay(diceValue);
            addDiceToHistory(diceValue);
            
            showToast(`${currentPlayer.name} rolled ${diceValue}`, '🎲', 'info');
            DOM.lastEvent.textContent = `${currentPlayer.name}: ${diceValue}`;
            
            // Animate token if position changed
            if (move.position_changed) {
                await animateTokenMove(
                    currentPlayer.id,
                    move.old_position,
                    move.final_position
                );
                
                if (move.snake_hit) {
                    showToast(`🐍 ${currentPlayer.name} slid down!`, '🐍', 'warning');
                    DOM.lastEvent.textContent = `Snake! → ${move.final_position}`;
                } else if (move.ladder_hit) {
                    showToast(`🪜 ${currentPlayer.name} climbed up!`, '🪜', 'success');
                    DOM.lastEvent.textContent = `Ladder! → ${move.final_position}`;
                }
            }
            
            // Check for game over
            if (move.game_over) {
                GameState.gameOver = true;
                GameState.isProcessing = false;
                await sleep(500);
                showWinnerModal(move.winner);
                return;
            }
            
            // Update local state from response
            if (result.game_state) {
                GameState.players = result.game_state.players;
            }
            
            renderPlayersList();
            renderMessages();
            updateStatusDisplay();
            
            // IMPORTANT: Reset processing flag before next turn
            GameState.isProcessing = false;
            
            // Now advance to next turn - this will handle the next player
            await sleep(800);
            await nextTurn();
        }
    } catch (error) {
        console.error('AI turn error:', error);
        GameState.isProcessing = false;
        updateDiceButton();
    }
}

// ==================== Winner Modal ====================

function showWinnerModal(winner) {
    DOM.winnerName.textContent = winner.name;
    DOM.winnerName.style.color = winner.color;
    DOM.winnerName.style.textShadow = `0 0 25px ${winner.color}`;
    
    const moves = GameState.moveHistory.filter(m => m.player_id === winner.id).length;
    DOM.winnerStats.innerHTML = `Won in ${moves} moves • ${GameState.turnCount} rounds`;
    
    DOM.winnerModal.classList.add('show');
    createConfetti();
    
    showToast(`🎉 ${winner.name} wins!`, '🏆', 'success');
}

function createConfetti() {
    DOM.confettiContainer.innerHTML = '';
    const colors = ['#00c8ff', '#ff6b35', '#ff2d95', '#00ff88', '#ffb800'];
    
    for (let i = 0; i < 60; i++) {
        const confetti = document.createElement('div');
        confetti.className = 'confetti-piece';
        confetti.style.left = Math.random() * 100 + '%';
        confetti.style.backgroundColor = colors[Math.floor(Math.random() * colors.length)];
        confetti.style.animationDelay = Math.random() * 2 + 's';
        confetti.style.animationDuration = (Math.random() * 2 + 2) + 's';
        DOM.confettiContainer.appendChild(confetti);
    }
}

function hideWinnerModal() {
    DOM.winnerModal.classList.remove('show');
}

// ==================== Game Actions ====================

async function restartGame() {
    try {
        GameState.isProcessing = false;
        GameState.gameOver = false;
        GameState.diceHistory = [];
        
        const result = await apiRequest('/restart', 'POST');
        
        if (result.success) {
            updateGameState(result.game_state);
            hideWinnerModal();
            DOM.diceHistory.innerHTML = '<p class="no-history">No rolls yet</p>';
            showToast('Game restarted!', '🔄', 'info');
            
            // Check if first player is AI
            if (GameState.currentPlayer?.player_type === 'ai') {
                await sleep(CONFIG.ANIMATION_DELAY.AI_TURN_DELAY);
                executeAITurn();
            } else {
                updateDiceButton();
            }
        }
    } catch (error) {
        console.error('Restart error:', error);
    }
}

function newGame() {
    hideWinnerModal();
    showSetupScreen();
    GameState.isProcessing = false;
    GameState.gameOver = false;
    GameState.diceHistory = [];
}

// ==================== Event Listeners ====================

function initEventListeners() {
    DOM.rollDiceBtn.addEventListener('click', rollDice);
    DOM.restartBtn.addEventListener('click', restartGame);
    DOM.newGameBtn.addEventListener('click', newGame);
    DOM.playAgainBtn.addEventListener('click', restartGame);
    DOM.newGameModalBtn.addEventListener('click', newGame);
    
    // Keyboard support
    document.addEventListener('keydown', (e) => {
        if (e.code === 'Space' && !DOM.rollDiceBtn.disabled) {
            e.preventDefault();
            rollDice();
        }
    });
}

// ==================== Initialize Application ====================

document.addEventListener('DOMContentLoaded', () => {
    initDOMReferences();
    initSetup();
    initEventListeners();
    
    console.log('🐍 Snake and Ladders initialized');
    console.log('Board numbering: Zig-zag pattern (100 at top-left, 1 at bottom-left)');
    console.log('Snakes:', CONFIG.SNAKES);
    console.log('Ladders:', CONFIG.LADDERS);
});