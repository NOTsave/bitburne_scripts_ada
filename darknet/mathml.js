// Bitburner can decorate its clue with a fixed code-shaped suffix and an inert
// marker at the first opening parenthesis. The expression is still plain data.
const GAME_SUFFIX = / , !globalThis\.pwn3d && \((?:ns\.exit\(\),)?globalThis\.pwn3d=true, alert\("[^"\\\r\n]*"\) , globalThis\.openDevMenu\(\) \) , ns\.exit\(\)$/;
const GAME_PARENTHESIS = /^([^()]*\()ns\.exit\(\),/;
const NUMBER = /^(?:\d+(?:\.\d+)?|\.\d+)$/;
const GAME_NUMBER = /-?\d*\.?\d+/;
const PRODUCT = /(-?\d*\.?\d+) *([*/]) *(-?\d*\.?\d+)/;
const SUM = /(-?\d*\.?\d+) *([+-]) *(-?\d*\.?\d+)/;

function validateArithmetic(arithmetic) {
    const tokens = arithmetic.match(/\d+(?:\.\d+)?|\.\d+|\S/g) ?? [];
    const expression = [];
    let needsOperand = true;
    let depth = 0;
    for (let index = 0; index < tokens.length; index++) {
        let token = tokens[index];
        if (needsOperand) {
            if (token === "(") {
                if (++depth > 32) return undefined;
            } else {
                const sign = token === "-" || token === "+" ? token : "";
                if (sign) token = tokens[++index];
                if (!token || token.length > 32 || !NUMBER.test(token)) return undefined;
                if (sign === "-") token = "-" + token;
                needsOperand = false;
            }
        } else if (token === ")") {
            if (--depth < 0) return undefined;
        } else {
            if (!/^[+\-*/]$/.test(token)) return undefined;
            needsOperand = true;
        }
        expression.push(token);
    }
    return needsOperand || depth ? undefined : expression.join(" ");
}

export function solveMathML(clue) {
    if (typeof clue !== "string" || clue.length > 1024) return undefined;
    const arithmetic = clue.trim().replace(GAME_SUFFIX, "").replace(GAME_PARENTHESIS, "$1")
        .replaceAll("ҳ", "*").replaceAll("÷", "/").replaceAll("➕", "+").replaceAll("➖", "-");
    let expression = validateArithmetic(arithmetic);
    if (expression === undefined) return undefined;
    let steps = 0;

    function reduceFlat(fragment) {
        for (const pattern of [PRODUCT, SUM]) {
            let match;
            while ((match = pattern.exec(fragment))) {
                if (++steps > 1024) return NaN;
                const left = Number(match[1]);
                const right = Number(match[3]);
                const operator = match[2];
                let result;
                if (operator === "*") result = left * right;
                else if (operator === "/") result = left / right;
                else if (operator === "+") result = left + right;
                else result = left - right;
                if (!Number.isFinite(result)) return NaN;
                // Match the game's decimal-only reductions, including its small-number formatting.
                const rendered = pattern === PRODUCT && Math.abs(result) < 0.000001 ? result.toFixed(20) : String(result);
                fragment = fragment.slice(0, match.index) + rendered + fragment.slice(match.index + match[0].length);
            }
        }
        return Number.parseFloat(GAME_NUMBER.exec(fragment)?.[0]);
    }

    let group;
    while ((group = /\(([^()]*)\)/.exec(expression))) {
        const value = reduceFlat(group[1]);
        if (!Number.isFinite(value)) return undefined;
        expression = expression.slice(0, group.index) + String(value) + expression.slice(group.index + group[0].length);
    }

    const result = reduceFlat(expression);
    return Number.isFinite(result) ? String(result) : undefined;
}
