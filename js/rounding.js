const roundNumberInput = document.getElementById("rounding-number");
const roundBaseSelect  = document.getElementById("rounding-base");
const roundDigitsInput = document.getElementById("rounding-digits");
const roundBtn         = document.getElementById("rounding-round-btn");
const roundClearBtn    = document.getElementById("rounding-clear-btn");
const roundError       = document.getElementById("rounding-error");

const roundOutChop = document.getElementById("rounding-chop");
const roundOutUp   = document.getElementById("rounding-up");
const roundOutDown = document.getElementById("rounding-down");
const roundOutEven = document.getElementById("rounding-even");

const DECIMAL_PATTERN = /^[+-]?(\d+\.?\d*|\.\d+)$/;
const BINARY_PATTERN  = /^[+-]?([01]+\.?[01]*|\.[01]+)$/;
const DIGITS_PATTERN  = /^\d+$/;   

//formatting and error handling
function clearRoundOutputs() {
    roundOutChop.textContent = "";
    roundOutUp.textContent   = "";
    roundOutDown.textContent = "";
    roundOutEven.textContent = "";
}

function showRoundError(message) {
    roundError.textContent = "ERROR: " + message;
    roundError.hidden = false;
    clearRoundOutputs();         
}

function hideRoundError() {
    roundError.hidden = true;
    roundError.textContent = "";
}

roundBtn.addEventListener("click", () => {
    const numberText = roundNumberInput.value.trim();
    const digitsText = roundDigitsInput.value.trim();
    const base       = Number(roundBaseSelect.value);   

    if (numberText === "") {
        showRoundError("Please enter a number.");
        return;
    }

    if (base === 10 && !DECIMAL_PATTERN.test(numberText)) {
        showRoundError("The input is not a valid decimal number.");
        return;
    }
    if (base === 2 && !BINARY_PATTERN.test(numberText)) {
        showRoundError("A binary number can only contain 0, 1, one point, and a sign.");
        return;
    }

    if (!DIGITS_PATTERN.test(digitsText)) {
        showRoundError("Digits to keep must be a whole number (0 or more).");
        return;
    }
    const digits = Number(digitsText);

    hideRoundError();
    console.log("VALID -> number:", numberText, "base:", base, "digits:", digits);

    const parsed = parseNumber(numberText);
    const split = splitFraction(parsed.fracPart, digits);
    const position = compareToHalf(split.discarded, base);

    const chopped = {intPart: parsed.intPart, fracPart: split.kept};
    const bumped = addOneToLastDigit(parsed.intPart, split.kept, base);

    let up = chopped;
    if (!parsed.isNegative && position !== "zero"){
        up = bumped;
    }

    let down = chopped;
    if (parsed.isNegative && position !== "zero") {
        down = bumped;
    }

    let even = chopped;
    if (position === "above"){
        even = bumped;
    } else if (position === "half"){
        const allKept = parsed.intPart + split.kept;
        const lastDigit = Number(allKept[allKept.length - 1]);
        if (lastDigit % 2 === 1){
            even = bumped;
        }
    }

    roundOutChop.textContent = formatNumber(parsed.isNegative, chopped.intPart, chopped.fracPart);
    roundOutUp.textContent = formatNumber(parsed.isNegative, up.intPart, up.fracPart);
    roundOutDown.textContent = formatNumber(parsed.isNegative, down.intPart, down.fracPart);
    roundOutEven.textContent = formatNumber(parsed.isNegative, even.intPart, even.fracPart);
});

roundClearBtn.addEventListener("click", () => {
    roundNumberInput.value = "";
    roundDigitsInput.value = "";
    roundBaseSelect.value  = "10";
    hideRoundError();
    clearRoundOutputs();
});

//rounding logic
function parseNumber(text){
    const isNegative = text[0] === "-";
    const body = text.replace(/^[+-]/, "");
    let [intPart, fracPart = ""] = body.split(".");
    if (intPart === "") intPart = "0";
    intPart = intPart.replace(/^0+(?=\d)/, "");
    return { isNegative, intPart, fracPart };
}

function splitFraction(fracPart, digits) {
    return {
        kept: fracPart.slice(0, digits).padEnd(digits, "0"),
        discarded: fracPart.slice(digits)
    };
}

function compareToHalf(discarded, base){
    if (/^0*$/.test(discarded)) return "zero";
    
    let halfDigit;
    if (base === 10) {
        halfDigit = 5;
    } else {
        halfDigit = 1;
    }

    const first = Number(discarded[0]);

    if (first < halfDigit) {
        return "below";
    } else if (first > halfDigit) {
        return "above";
    } else {
        const rest = discarded.slice(1);
        if (/^0*$/.test(rest)){
            return "half";
        } else {
            return "above";
        }
    }
}

function addOneToLastDigit(intPart, keptFrac, base){
    const allDigits = (intPart + keptFrac).split("").map(Number);
    let i = allDigits.length - 1;
    while (i >= 0){
        allDigits[i] = allDigits[i] + 1;
        if (allDigits[i] < base) {
            break;
        }
        allDigits[i] = 0;
        i--;
    }

    if (i < 0){
        allDigits.unshift(1);
    }

    const joined = allDigits.join("");
    const cut = joined.length - keptFrac.length;

    return{
        intPart: joined.slice(0, cut),
        fracPart: joined.slice(cut)
    };
}

function formatNumber(isNegative, intPart, fracPart){
    let text = intPart;
    if (fracPart.length > 0) {
        text = text + "." + fracPart;
    }
    if (isNegative) {
        text = "-" + text;
    }
    return text;
}