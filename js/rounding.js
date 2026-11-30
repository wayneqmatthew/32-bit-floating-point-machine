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

    roundOutChop.textContent = numberText;
    roundOutUp.textContent   = numberText;
    roundOutDown.textContent = numberText;
    roundOutEven.textContent = numberText;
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

