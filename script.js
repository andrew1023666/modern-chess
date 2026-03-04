const boardElement = document.getElementById('chess-board');
const statusElement = document.getElementById('status');
const skillButtons = document.getElementById('skill-buttons');

let boardState = [];
let history = []; 
let selectedSquare = null;
let currentTurn = 'r';
let portalPositions = []; 
let sacrificeMode = null; 
let piecesToSacrifice = [];
let controlMode = 'piece';

const initialLayout = [
    ['b_c', 'b_m', 'b_x', 'b_s', 'b_j', 'b_s', 'b_x', 'b_m', 'b_c'],
    [null, null, null, null, null, null, null, null, null],
    [null, 'b_p', null, null, null, null, null, 'b_p', null],
    ['b_z', null, 'b_z', null, 'b_z', null, 'b_z', null, 'b_z'],
    [null, null, null, null, null, null, null, null, null],
    [null, null, null, null, null, null, null, null, null],
    ['r_z', null, 'r_z', null, 'r_z', null, 'r_z', null, 'r_z'],
    [null, 'r_p', null, null, null, null, null, 'r_p', null],
    [null, null, null, null, null, null, null, null, null],
    ['r_c', 'r_m', 'r_x', 'r_s', 'r_j', 'r_s', 'r_x', 'r_m', 'r_c']
];

function initGame() {
    boardState = initialLayout.map(row => row.map(cell => {
        if (!cell) return null;
        return { color: cell[0], type: cell[2], invincible: 0, carrying: null, timer: 0, originalType: null };
    }));
    history = []; portalPositions = []; sacrificeMode = null; piecesToSacrifice = [];
    currentTurn = 'r'; resetSelection();
}

function renderBoard() {
    boardElement.innerHTML = '';
    const checkStatus = isCheck(currentTurn, boardState, portalPositions);
    statusElement.innerHTML = `<span style="color:${currentTurn==='r'?'#ff4757':'#fff'}">${currentTurn === 'r' ? '紅方' : '黑方'}回合</span> ${checkStatus ? '<b style="color:yellow">! 被將軍</b>' : ''}`;

    for (let r = 0; r < 10; r++) {
        for (let c = 0; c < 9; c++) {
            const cell = document.createElement('div');
            cell.className = 'cell';
            
            const portal = portalPositions.find(p => p.r === r && p.c === c);
            if (portal) cell.classList.add(portal.color === 'r' ? 'portal-r' : 'portal-b');

            const p = boardState[r][c];
            if (p) {
                const pieceDiv = document.createElement('div');
                pieceDiv.className = 'piece' + (p.invincible > 0 || p.carrying?.invincible > 0 ? ' invincible' : '');
                pieceDiv.style.backgroundImage = `url('images/${p.color}_${p.type}.png')`;
                if (selectedSquare?.r === r && selectedSquare?.c === c) pieceDiv.classList.add('selected');

                if (p.carrying) {
                    const psgDiv = document.createElement('div');
                    psgDiv.className = 'passenger' + (controlMode === 'passenger' && selectedSquare?.r === r && selectedSquare?.c === c ? ' active-control' : '');
                    psgDiv.style.backgroundImage = `url('images/${p.carrying.color}_${p.carrying.type}.png')`;
                    pieceDiv.appendChild(psgDiv);
                }
                if (piecesToSacrifice.some(s => s.r === r && s.c === c)) pieceDiv.style.opacity = "0.4";
                cell.appendChild(pieceDiv);
            }
            cell.onclick = () => handleSquareClick(r, c);
            boardElement.appendChild(cell);
        }
    }
}

function isValidMove(fR, fC, tR, tC, board, p, portals, color) {
    if (fR === tR && fC === tC) return false;
    const target = board[tR][tC];

    const myPortalAtTarget = portals.find(pos => pos.r === tR && pos.c === tC && pos.color === color);
    if (myPortalAtTarget && p.type !== 'm') return false;

    const canUsePortal = portals.some(pt => pt.color === color && checkPureLogic(pt.r, pt.c, tR, tC, board, p, target));

    if (target && target.color === color) {
        const canMount = (target.type === 'm' && !target.carrying && p.type !== 'm') || (p.type === 'm' && !p.carrying && target.type !== 'm');
        if (!canMount) return false;
    }
    if (target && target.color !== color && (target.invincible > 0 || target.carrying?.invincible > 0)) return false;

    return checkPureLogic(fR, fC, tR, tC, board, p, target) || canUsePortal;
}

function checkPureLogic(fR, fC, tR, tC, board, p, target) {
    const dr = tR - fR, dc = tC - fC, absDr = Math.abs(dr), absDc = Math.abs(dc);
    switch (p.type) {
        case 'c': return (dr === 0 || dc === 0) && countBetween(fR, fC, tR, tC, board) === 0;
        case 'm':
            if (!((absDr === 2 && absDc === 1) || (absDr === 1 && absDc === 2))) return false;
            return !board[fR + (absDr === 2 ? dr / 2 : 0)][fC + (absDc === 2 ? dc / 2 : 0)];
        case 'p':
            const isCap = target && target.color !== p.color;
            return (dr === 0 || dc === 0) && countBetween(fR, fC, tR, tC, board) === (isCap ? 1 : 0);
        case 'x': 
            const crossed = (p.color === 'r' ? fR <= 4 : fR >= 5);
            if (!crossed) return absDr === absDc && (absDr === 1 || absDr === 2) && (absDr === 2 ? !board[fR + dr/2][fC + dc/2] : true);
            return (absDr === absDc || dr === 0 || dc === 0) && Math.max(absDr, absDc) <= 2 && (Math.max(absDr, absDc) === 2 ? !board[fR + dr/2][fC + dc/2] : true);
        case 's': return absDr === 1 && absDc === 1 && tC >= 3 && tC <= 5 && (p.color === 'r' ? tR >= 7 : tR <= 2);
        case 'j': return (target?.type === 'j' && dc === 0 && countBetween(fR, fC, tR, tC, board) === 0) || (absDr + absDc === 1 && tC >= 3 && tC <= 5 && (p.color === 'r' ? tR >= 7 : tR <= 2));
        case 'z': return (dc === 0 && dr === (p.color === 'r' ? -1 : 1)) || ((p.color === 'r' ? fR <= 4 : fR >= 5) && dr === 0 && absDc === 1);
    }
    return false;
}

function handleSquareClick(r, c) {
    const p = boardState[r][c];
    if (sacrificeMode) {
        const targetType = sacrificeMode.type === 'invincible' ? 's' : 'z';
        if (p && p.color === currentTurn && p.type === targetType) {
            if (!piecesToSacrifice.some(s => s.r === r && s.c === c)) {
                piecesToSacrifice.push({r, c});
                if (piecesToSacrifice.length === sacrificeMode.count) executeSacrifice();
                renderBoard(); return;
            }
        }
        sacrificeMode = null; piecesToSacrifice = []; renderBoard(); return;
    }

    if (selectedSquare) {
        const sr = selectedSquare.r, sc = selectedSquare.c, sp = boardState[sr][sc];
        const activePiece = (controlMode === 'passenger') ? sp.carrying : sp;

        if (isValidMove(sr, sc, r, c, boardState, activePiece, portalPositions, currentTurn)) {
            if (!isMoveSafe(sr, sc, r, c, boardState, activePiece, portalPositions, currentTurn)) { alert("不能送將！"); resetSelection(); return; }
            saveHistory();

            const myPortal = portalPositions.find(pt => pt.r === r && pt.c === c && pt.color === currentTurn);
            if (activePiece.type === 'm' && myPortal) {
                boardState[r][c] = JSON.parse(JSON.stringify(sp)); boardState[sr][sc] = null;
                selectedSquare = {r, c}; renderBoard(); return; 
            }

            portalPositions = portalPositions.filter(pos => pos.r !== r || pos.c !== c);

            if (p && p.color === currentTurn) {
                if (activePiece.type === 'm') { activePiece.carrying = JSON.parse(JSON.stringify(p)); boardState[r][c] = JSON.parse(JSON.stringify(activePiece)); boardState[sr][sc] = null; }
                else { p.carrying = JSON.parse(JSON.stringify(activePiece)); if (controlMode === 'passenger') sp.carrying = null; else boardState[sr][sc] = null; }
            } else {
                if (controlMode === 'passenger') { boardState[r][c] = JSON.parse(JSON.stringify(sp.carrying)); sp.carrying = null; }
                else { boardState[r][c] = JSON.parse(JSON.stringify(sp)); boardState[sr][sc] = null; }
            }
            finishTurn();
        } else resetSelection();
    } else if (p && p.color === currentTurn) {
        selectedSquare = {r, c}; controlMode = 'piece'; showSkillMenu(r, c); renderBoard();
    }
}

function showSkillMenu(r, c) {
    skillButtons.innerHTML = ''; const p = boardState[r][c];
    if (p.type === 'm' && p.carrying) addSkillBtn("切換(座騎/乘客)", () => { controlMode = (controlMode === 'piece' ? 'passenger' : 'piece'); renderBoard(); showSkillMenu(r, c); });
    
    if (p.type === 'z') {
        addSkillBtn("變傳送門(消耗回合)", () => { 
            saveHistory(); portalPositions.push({r, c, color: currentTurn}); boardState[r][c] = null; finishTurn();
        });
    }
    const gs = findPieces(currentTurn, 's');
    const cost = p.type === 'j' ? 2 : 1;
    if (gs.length >= cost && p.invincible === 0) addSkillBtn(`犧牲士:無敵(瞬發)`, () => { sacrificeMode = { type: 'invincible', count: cost, target: {r, c} }; renderBoard(); });
    
    const zs = findPieces(currentTurn, 'z');
    if (p.type === 'p' && zs.length >= 2 && p.timer === 0) {
        addSkillBtn("犧牲兩兵:變馬(瞬發)", () => { sacrificeMode = { type: 'evolve', count: 2, target: {r, c} }; renderBoard(); });
    }
}

function executeSacrifice() {
    saveHistory();
    const tP = sacrificeMode.target;
    piecesToSacrifice.forEach(s => boardState[s.r][s.c] = null);
    const target = boardState[tP.r][tP.c];
    if (sacrificeMode.type === 'invincible') { target.invincible = 1; } 
    else { target.originalType = 'p'; target.type = 'm'; target.timer = 2; }
    sacrificeMode = null; piecesToSacrifice = []; renderBoard(); showSkillMenu(tP.r, tP.c);
}

function finishTurn() {
    const nt = currentTurn === 'r' ? 'b' : 'r';
    boardState.flat().forEach(p => { 
        if (p && p.color === nt) { 
            if (p.invincible > 0) p.invincible--;
            if (p.timer > 0) { p.timer--; if (p.timer === 0 && p.originalType) { p.type = p.originalType; p.originalType = null; } }
        } 
    });
    currentTurn = nt;
    if (isCheckmate(currentTurn, boardState, portalPositions)) { renderBoard(); setTimeout(() => { alert("將死！遊戲結束"); initGame(); }, 100); }
    resetSelection();
}

function countBetween(r1, c1, r2, c2, board) { let cnt = 0; if (r1 === r2) for (let i = Math.min(c1, c2) + 1; i < Math.max(c1, c2); i++) if (board[r1][i]) cnt++; if (c1 === c2) for (let i = Math.min(r1, r2) + 1; i < Math.max(r1, r2); i++) if (board[i][c1]) cnt++; return cnt; }
function findPieces(color, type) { let res = []; for(let r=0; r<10; r++) for(let c=0; c<9; c++) if (boardState[r][c]?.color === color && boardState[r][c]?.type === type) res.push({r, c}); return res; }
function saveHistory() { history.push(JSON.stringify({ boardState, currentTurn, portalPositions: [...portalPositions] })); }
function undoMove() { if (history.length > 0) { const last = JSON.parse(history.pop()); boardState = last.boardState; currentTurn = last.currentTurn; portalPositions = last.portalPositions; resetSelection(); } }
function resetSelection() { selectedSquare = null; controlMode = 'piece'; skillButtons.innerHTML = ''; renderBoard(); }
function addSkillBtn(text, fn) { const btn = document.createElement('button'); btn.className = 'skill-btn'; btn.innerText = text; btn.onclick = (e) => { e.stopPropagation(); fn(); }; skillButtons.appendChild(btn); }

const modal = document.getElementById("rule-modal");
document.getElementById("rule-btn").onclick = () => modal.style.display = "block";
document.querySelector(".close-btn").onclick = () => modal.style.display = "none";
document.getElementById('reset-btn').onclick = initGame;
document.getElementById('undo-btn').onclick = undoMove;
initGame();