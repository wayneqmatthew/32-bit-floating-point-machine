const convertBtn = document.querySelector(".conversion-card-input-buttons-convert");
const clearBtn = document.querySelector(".conversion-card-input-buttons-clear");
const conversionInput = document.getElementById("conversion-card-input-field-id");
const conversionError = document.querySelector(".conversion-card-input-text");
const conversionSign = document.getElementById("conversion-card-output-result-bits-sign_answer");
const conversionExponent = document.getElementById("conversion-card-output-result-bits-exponent_answer");
const conversionMantissa = document.getElementById("conversion-card-output-result-bits-mantissa_answer");
const conversionHex = document.getElementById("conversion-card-output-result-hex-answer");

const BINARY32_FRACTION_BITS = 23n;
const BINARY32_HIDDEN_BIT = 1n << BINARY32_FRACTION_BITS;
const BINARY32_SIGN_MASK = 0x80000000n;
const BINARY32_INFINITY = 0x7F800000n;

convertBtn.addEventListener("click", () => {
    const bits = decimalToBinary32(conversionInput.value.trim());
    conversionError.hidden = bits !== null;
    renderConversion(bits);
});

clearBtn.addEventListener("click", () => {
    conversionInput.value = "";
    conversionError.hidden = true;
    renderConversion(null);
});

function renderConversion(bits) {
    const binary = bits === null ? "" : bits.toString(2).padStart(32, "0");

    conversionSign.textContent = binary.slice(0, 1);
    conversionExponent.textContent = binary.slice(1, 9);
    conversionMantissa.textContent = binary.slice(9);
    conversionHex.textContent = bits === null
        ? ""
        : "0x" + bits.toString(16).toUpperCase().padStart(8, "0");
}

function decimalToBinary32(text) {
    const sign = text.startsWith("-") ? BINARY32_SIGN_MASK : 0n;
    const special = text.toLowerCase();

    if (special === "nan" || special === "qnan") return 0x7FC00000n;
    if (special === "snan") return 0x7FA00000n;
    if (/^[+-]?inf(?:inity)?$/i.test(text)) return sign | BINARY32_INFINITY;

    const match = /^[+-]?(?:(\d+)(?:\.(\d*))?|\.(\d+))(?:e([+-]?\d+))?$/i.exec(text);
    if (!match) return null;

    const [, integer = "", integerFraction, leadingPointFraction, exponentText = "0"] = match;
    const fraction = integerFraction ?? leadingPointFraction ?? "";
    const digits = (integer + fraction).replace(/^0+/, "");
    if (digits === "") return sign;

    const decimalScale = BigInt(exponentText) - BigInt(fraction.length);
    const decimalOrder = decimalScale + BigInt(digits.length - 1);

    // These orders are outside the range that can round to a finite nonzero binary32.
    if (decimalOrder > 38n) return sign | BINARY32_INFINITY;
    if (decimalOrder < -46n) return sign;

    // Keep the decimal as an exact ratio to avoid rounding through binary64.
    const coefficient = digits.replace(/0+$/, "");
    const scale = decimalScale + BigInt(digits.length - coefficient.length);
    const significand = BigInt(coefficient);
    const numerator = scale >= 0n ? significand * 10n ** scale : significand;
    const denominator = scale < 0n ? 10n ** -scale : 1n;

    let exponent = floorBinaryExponent(numerator, denominator);
    if (exponent > 127n) return sign | BINARY32_INFINITY;

    // Subnormal values share the minimum normal exponent but have no hidden bit.
    if (exponent < -126n) exponent = -126n;
    const shift = BINARY32_FRACTION_BITS - exponent;
    const scaledNumerator = shift >= 0n ? numerator << shift : numerator;
    const scaledDenominator = shift < 0n ? denominator << -shift : denominator;
    let rounded = roundRatioToEven(scaledNumerator, scaledDenominator);

    if (rounded === BINARY32_HIDDEN_BIT << 1n) {
        rounded >>= 1n;
        exponent += 1n;
    }
    if (exponent > 127n) return sign | BINARY32_INFINITY;
    if (rounded < BINARY32_HIDDEN_BIT) return sign | rounded;

    const biasedExponent = exponent + 127n;
    return sign | (biasedExponent << BINARY32_FRACTION_BITS) | (rounded - BINARY32_HIDDEN_BIT);
}

function floorBinaryExponent(numerator, denominator) {
    // The bit lengths give an upper estimate for floor(log2(numerator / denominator)).
    const estimate = BigInt(numerator.toString(2).length - denominator.toString(2).length);
    const belowEstimate = estimate >= 0n
        ? numerator < (denominator << estimate)
        : (numerator << -estimate) < denominator;

    return belowEstimate ? estimate - 1n : estimate;
}

function roundRatioToEven(numerator, denominator) {
    const quotient = numerator / denominator;
    const twiceRemainder = (numerator % denominator) * 2n;
    const tieWithOddQuotient = twiceRemainder === denominator && quotient % 2n === 1n;

    return twiceRemainder > denominator || tieWithOddQuotient ? quotient + 1n : quotient;
}
