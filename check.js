// 檢查某色將領是否被將軍
function isCheck(color, board, portals) {
    let kingPos = null;
    for (let r = 0; r < 10; r++) {
        for (let c = 0; c < 9; c++) {
            if (board[r][c]?.type === 'j' && board[r][c]?.color === color) {
                kingPos = { r, c }; break;
            }
        }
        if (kingPos) break;
    }
    if (!kingPos) return false;

    const opponent = color === 'r' ? 'b' : 'r';
    for (let r = 0; r < 10; r++) {
        for (let c = 0; c < 9; c++) {
            const p = board[r][c];
            if (p && p.color === opponent) {
                if (isValidMove(r, c, kingPos.r, kingPos.c, board, p, portals, opponent)) return true;
                if (p.carrying && isValidMove(r, c, kingPos.r, kingPos.c, board, p.carrying, portals, opponent)) return true;
            }
        }
    }
    return false;
}

// 模擬移動以確認是否安全（禁止送將）
function isMoveSafe(fR, fC, tR, tC, board, p, portals, color) {
    const tempBoard = JSON.parse(JSON.stringify(board));
    const target = tempBoard[tR][tC];

    if (target && target.color === color) { // 上馬模擬
        if (target.type === 'm') target.carrying = p;
        else { target.carrying = target; tempBoard[tR][tC] = p; }
        tempBoard[fR][fC] = null;
    } else { // 移動或吃子模擬
        tempBoard[tR][tC] = p;
        tempBoard[fR][fC] = null;
    }
    return !isCheck(color, tempBoard, portals);
}

// 判定將死
function isCheckmate(color, board, portals) {
    if (!isCheck(color, board, portals)) return false;
    for (let r = 0; r < 10; r++) {
        for (let c = 0; c < 9; c++) {
            const p = board[r][c];
            if (p && p.color === color) {
                for (let tr = 0; tr < 10; tr++) {
                    for (let tc = 0; tc < 9; tc++) {
                        if (isValidMove(r, c, tr, tc, board, p, portals, color)) {
                            if (isMoveSafe(r, c, tr, tc, board, p, portals, color)) return false;
                        }
                    }
                }
            }
        }
    }
    return true;
}