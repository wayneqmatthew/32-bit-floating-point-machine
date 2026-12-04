(function () {
    // Get references to the arithmetic form and every input element used by this feature.
    const arithmeticForm = document.getElementById("arithmetic-form");
    const operationSelect = document.getElementById("arithmetic-operation");
    const firstInput = document.getElementById("arithmetic-first-operand");
    const secondInput = document.getElementById("arithmetic-second-operand");
    const status = document.getElementById("arithmetic-input-status");
    const stepInstruction = document.getElementById("arithmetic-step-instruction");
    const stepsOutput = document.getElementById("arithmetic-steps");
    const resultSignOutput = document.getElementById("arithmetic-result-sign");
    const resultExponentOutput = document.getElementById("arithmetic-result-exponent");
    const resultMantissaOutput = document.getElementById("arithmetic-result-mantissa");
    const resultHexOutput = document.getElementById("arithmetic-result-hex");
    const resultDecimalOutput = document.getElementById("arithmetic-result-decimal");
    const resultUnnormalizedDecimalOutput = document.getElementById("arithmetic-result-decimal-unnormalized");

    // Stop safely if this script is loaded on a page without the arithmetic controls.
    if (!arithmeticForm || !operationSelect || !firstInput || !secondInput || !status || !stepInstruction || !stepsOutput || !resultSignOutput || !resultExponentOutput || !resultMantissaOutput || !resultHexOutput || !resultDecimalOutput || !resultUnnormalizedDecimalOutput) {
        return;
    }

    // Accept signed decimal integers, fractions, and scientific notation.
    const DECIMAL_PATTERN = /^[+-]?(?:(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?)$/i;
    // Accept an optional 0x prefix and between one and eight hexadecimal digits.
    const HEX_PATTERN = /^(?:0x)?[0-9a-f]{1,8}$/i;
    // Accept the special decimal names that IEEE 754 can represent.
    const SPECIAL_VALUES = new Set(["nan", "infinity", "+infinity", "-infinity", "inf", "+inf", "-inf"]);

    // This state is intentionally kept separate from the displayed text so the
    // multiplication implementation can use exact 32-bit values later.
    window.arithmeticInputState = {
        first: null,
        second: null,
        valid: false
    };

    // Convert a 32-bit unsigned bit pattern into the standard eight-digit hex form.
    function bitsToHex(bits) {
        return "0x" + bits.toString(16).toUpperCase().padStart(8, "0");
    }

    // Format the 32 bits as sign, exponent, and fraction groups for display.
    function bitsToBinary(bits) {
        const binary = bits.toString(2).padStart(32, "0");
        return binary.slice(0, 1) + " " + binary.slice(1, 9) + " " + binary.slice(9);
    }

    // Convert a JavaScript number to its exact single-precision IEEE 754 bit pattern.
    function decimalToBits(value) {
        // Allocate four bytes because single precision occupies exactly 32 bits.
        const buffer = new ArrayBuffer(4);
        // DataView lets us control the floating-point and integer interpretation.
        const view = new DataView(buffer);
        // Store the value as a 32-bit float using big-endian byte order.
        view.setFloat32(0, value, false);
        // Read the same four bytes as an unsigned integer to preserve all raw bits.
        return view.getUint32(0, false);
    }

    // Convert a 32-bit IEEE 754 bit pattern back into its single-precision value.
    function bitsToDecimal(bits) {
        // Allocate the four-byte storage used by a single-precision value.
        const buffer = new ArrayBuffer(4);
        // Create a view that can interpret the same bytes in different formats.
        const view = new DataView(buffer);
        // Store the raw bits without allowing JavaScript to treat them as signed.
        view.setUint32(0, bits, false);
        // Read those bits as a 32-bit floating-point value.
        return view.getFloat32(0, false);
    }

    // Display a finite decimal result in normalized scientific notation.
    function formatNormalizedDecimal(bits) {
        // Decode the final IEEE bits before formatting the decimal result.
        const value = bitsToDecimal(bits);

        // Special values do not have a normalized scientific-notation form.
        if (Number.isNaN(value)) {
            return "NaN";
        }
        if (value === Infinity) {
            return "+Infinity";
        }
        if (value === -Infinity) {
            return "-Infinity";
        }
        if (Object.is(value, -0)) {
            return "-0";
        }
        if (value === 0) {
            return "0";
        }

        // Seven significant decimal digits reflect the useful precision of Float32.
        const parts = value.toExponential(6).split("e");
        let coefficient = parts[0];
        const exponent = Number(parts[1]);

        // Remove display-only trailing zeroes while keeping one decimal digit visible.
        coefficient = coefficient.replace(/(\.\d*?[1-9])0+$/, "$1");
        coefficient = coefficient.replace(/\.0+$/, "");
        if (!coefficient.includes(".")) {
            coefficient += ".0";
        }

        return coefficient + " × 10^" + exponent;
    }

    // Display the same Float32 result in ordinary decimal notation.
    function formatUnnormalizedDecimal(bits) {
        // Decode the final bits before converting them to ordinary decimal text.
        const value = bitsToDecimal(bits);

        // Preserve the readable names for values without a finite decimal form.
        if (Number.isNaN(value)) {
            return "NaN";
        }
        if (value === Infinity) {
            return "+Infinity";
        }
        if (value === -Infinity) {
            return "-Infinity";
        }
        if (Object.is(value, -0)) {
            return "-0";
        }
        if (value === 0) {
            return "0";
        }

        // Separate the sign so decimal-point placement only operates on positive digits.
        const sign = value < 0 ? "-" : "";
        const absoluteValue = Math.abs(value);
        // Use the same seven significant digits as the normalized display.
        const parts = absoluteValue.toExponential(6).split("e");
        const coefficient = parts[0].replace(".", "");
        const exponent = Number(parts[1]);
        const decimalPosition = exponent + 1;
        let ordinary;

        // Place the decimal point before or after the available significant digits.
        if (decimalPosition <= 0) {
            ordinary = "0." + "0".repeat(-decimalPosition) + coefficient;
        } else if (decimalPosition >= coefficient.length) {
            ordinary = coefficient + "0".repeat(decimalPosition - coefficient.length);
        } else {
            ordinary = coefficient.slice(0, decimalPosition) + "." + coefficient.slice(decimalPosition);
        }

        // Remove unnecessary fractional zeroes without changing the numeric value.
        ordinary = ordinary.replace(/(\.\d*?[1-9])0+$/, "$1").replace(/\.0+$/, "");
        return sign + ordinary;
    }

    // Decode the sign, exponent, and fraction fields from one stored IEEE operand.
    function decodeOperand(operand) {
        // Extract the sign from bit 31.
        const sign = (operand.bits >>> 31) & 1;
        // Extract the eight-bit biased exponent from bits 30 through 23.
        const exponent = (operand.bits >>> 23) & 0xFF;
        // Extract the 23-bit stored fraction from the remaining bits.
        const fraction = operand.bits & 0x7FFFFF;
        // Identify the IEEE special category represented by these fields.
        const category = exponent === 0xFF
            ? (fraction === 0 ? "infinity" : "NaN")
            : exponent === 0 && fraction === 0
                ? "zero"
                : exponent === 0
                    ? "subnormal"
                    : "normal";
        // Normal values have an implicit leading 1; subnormal values have a leading 0.
        const leadingBit = exponent === 0 ? "0" : "1";
        // Convert the fraction to its fixed-width binary representation.
        const fractionBits = fraction.toString(2).padStart(23, "0");
        // Use the effective exponent needed for the multiplication explanation.
        const unbiasedExponent = exponent === 0 ? -126 : exponent - 127;

        return {
            sign,
            exponent,
            exponentBits: exponent.toString(2).padStart(8, "0"),
            fraction,
            fractionBits,
            significandBits: leadingBit + fractionBits,
            unbiasedExponent,
            category
        };
    }

    // Format an exact significand product while moving its binary point for normalization.
    function formatProductWithBinaryPoint(productInteger, normalizationShift) {
        // Keep the product at its full 48-bit width before formatting it.
        const rawProductBits = productInteger.toString(2).padStart(48, "0");
        // Remove only padding zeroes so the leading product bit is visible.
        const significantProductBits = rawProductBits.replace(/^0+(?=1)/, "");
        // Each operand contributed 23 fractional bits; normalization moves the point if needed.
        const pointPosition = significantProductBits.length - 46 - normalizationShift;

        // Place the binary point without discarding any product bits.
        if (pointPosition > 0) {
            return significantProductBits.slice(0, pointPosition) + "." + significantProductBits.slice(pointPosition);
        }
        return "0." + "0".repeat(-pointPosition) + significantProductBits;
    }

    // Multiply two 24-bit significands without losing any product bits to JavaScript Number precision.
    function multiplySignificands(firstBits, secondBits) {
        // Convert each binary significand into an exact arbitrary-size integer.
        const firstInteger = BigInt("0b" + firstBits);
        const secondInteger = BigInt("0b" + secondBits);
        // A 24-bit by 24-bit multiplication can produce up to 48 significant bits.
        const productInteger = firstInteger * secondInteger;
        // Keep leading zeroes so the raw product clearly has its full 48-bit width.
        const rawProductBits = productInteger.toString(2).padStart(48, "0");
        // Place the binary point before normalization so the raw product can be compared.
        const productWithPoint = formatProductWithBinaryPoint(productInteger, 0);

        return {
            rawProductBits,
            productWithPoint,
            productInteger
        };
    }

    // Normalize the product and determine whether its exponent is representable.
    function normalizeProduct(productInteger, combinedExponent) {
        // Find the product's actual leading bit instead of assuming both operands are normal.
        const productBitLength = productInteger.toString(2).length;
        // A 47-bit product is already in 1.x form; other lengths require a point shift.
        const normalizationShift = productBitLength - 47;
        // Increase or decrease the exponent by the amount needed to restore 1.x form.
        const normalizedExponent = combinedExponent + normalizationShift;
        // The normalized product remains exact because only the binary point moves.
        const normalizedProduct = formatProductWithBinaryPoint(productInteger, normalizationShift);
        // IEEE single precision normal exponents range from -126 through +127.
        const range = normalizedExponent > 127
            ? "overflow"
            : normalizedExponent < -126
                ? "underflow"
                : "in-range";

        return {
            normalizationShift,
            normalizedExponent,
            normalizedProduct,
            range
        };
    }

    // Round the normalized significand to the 24 bits supported by IEEE single precision.
    function roundNormalizedProduct(productInteger, normalizationShift, exponent) {
        // A right-shifted product has one additional discarded bit before the retained field.
        const discardedBitCount = 23 + normalizationShift;
        // Keep the leading bit and 23 fraction bits for the final significand.
        const retainedSignificand = discardedBitCount <= 0
            ? productInteger << BigInt(-discardedBitCount)
            : productInteger >> BigInt(discardedBitCount);
        // A left-normalized product has no discarded bits at this stage.
        if (discardedBitCount <= 0) {
            return {
                retainedSignificand,
                discardedBits: "",
                isExactHalf: false,
                greaterThanHalf: false,
                roundUp: false,
                roundedSignificand: retainedSignificand,
                roundedExponent: exponent,
                renormalizedAfterRounding: false,
                fractionBits: (retainedSignificand & 0x7FFFFFn).toString(2).padStart(23, "0")
            };
        }
        // Create a mask containing every bit that will be discarded.
        const discardedMask = (1n << BigInt(discardedBitCount)) - 1n;
        // Extract the discarded bits without converting them through an imprecise Number.
        const discardedInteger = productInteger & discardedMask;
        // Format discarded bits so the UI can show exactly what was inspected.
        const discardedBits = discardedInteger.toString(2).padStart(discardedBitCount, "0");
        // The first discarded bit identifies whether the value reaches the halfway point.
        const firstDiscardedBit = discardedBits[0] === "1";
        // Any one after the first discarded bit means the value is greater than halfway.
        const remainingDiscardedBits = /1/.test(discardedBits.slice(1));
        // The value is greater than halfway only when the first discarded bit is also one.
        const greaterThanHalf = firstDiscardedBit && remainingDiscardedBits;
        // Ties-to-even increments an exact halfway case only when the retained LSB is odd.
        const retainedLsbIsOdd = (retainedSignificand & 1n) === 1n;
        const isExactHalf = firstDiscardedBit && !remainingDiscardedBits;
        const roundUp = firstDiscardedBit && (remainingDiscardedBits || retainedLsbIsOdd);
        // Apply the selected round-to-nearest, ties-to-even decision.
        let roundedSignificand = retainedSignificand + (roundUp ? 1n : 0n);
        let roundedExponent = exponent;
        let renormalizedAfterRounding = false;

        // Rounding can turn 1.111... into 10.000..., requiring another right shift.
        if (roundedSignificand >= (1n << 24n)) {
            roundedSignificand >>= 1n;
            roundedExponent++;
            renormalizedAfterRounding = true;
        }

        return {
            retainedSignificand,
            discardedBits,
            isExactHalf,
            greaterThanHalf,
            roundUp,
            roundedSignificand,
            roundedExponent,
            renormalizedAfterRounding,
            fractionBits: (roundedSignificand & 0x7FFFFFn).toString(2).padStart(23, "0")
        };
    }

    // Apply ties-to-even when an underflow requires shifting an integer significand right.
    function roundRightShiftedInteger(value, shift) {
        // A non-positive shift only moves the binary point left and cannot discard bits.
        if (shift <= 0) {
            return { roundedValue: value << BigInt(-shift), discardedBits: "", roundUp: false };
        }

        // Keep the bits that fit in the destination fraction.
        const retainedValue = value >> BigInt(shift);
        // Extract the bits that will be discarded during the underflow shift.
        const discardedMask = (1n << BigInt(shift)) - 1n;
        const discardedValue = value & discardedMask;
        const discardedBits = discardedValue.toString(2).padStart(shift, "0");
        // Apply the same nearest-even decision used for normal results.
        const firstDiscardedBit = discardedBits[0] === "1";
        const remainingDiscardedBits = /1/.test(discardedBits.slice(1));
        const retainedLsbIsOdd = (retainedValue & 1n) === 1n;
        const roundUp = firstDiscardedBit && (remainingDiscardedBits || retainedLsbIsOdd);

        return {
            roundedValue: retainedValue + (roundUp ? 1n : 0n),
            discardedBits,
            roundUp
        };
    }

    // Return the IEEE result required by multiplication special-case rules.
    function getSpecialResult(first, second, resultSign) {
        // Any NaN input produces a quiet NaN result.
        if (first.category === "NaN" || second.category === "NaN") {
            return { category: "NaN", bits: 0x7FC00000, explanation: "NaN multiplied by any value produces NaN." };
        }
        // Zero multiplied by infinity is undefined and produces NaN.
        if ((first.category === "zero" && second.category === "infinity") || (first.category === "infinity" && second.category === "zero")) {
            return { category: "NaN", bits: 0x7FC00000, explanation: "Zero multiplied by infinity produces NaN." };
        }
        // Infinity multiplied by a nonzero finite value produces signed infinity.
        if (first.category === "infinity" || second.category === "infinity") {
            return {
                category: "infinity",
                bits: ((resultSign << 31) | 0x7F800000) >>> 0,
                explanation: "Infinity multiplied by a nonzero finite value produces signed infinity."
            };
        }
        // Zero multiplied by a finite value produces signed zero.
        if (first.category === "zero" || second.category === "zero") {
            return {
                category: "zero",
                bits: (resultSign << 31) >>> 0,
                explanation: "Zero multiplied by a finite value produces signed zero."
            };
        }

        return null;
    }

    // Write the final packed IEEE fields into the result panel.
    function displayFinalResult(bits) {
        // Extract the final fields from the packed 32-bit result.
        const sign = (bits >>> 31) & 1;
        const exponent = (bits >>> 23) & 0xFF;
        const fraction = bits & 0x7FFFFF;
        // Display fields in the same groups used by the conversion machine.
        resultSignOutput.textContent = String(sign);
        resultExponentOutput.textContent = exponent.toString(2).padStart(8, "0");
        resultMantissaOutput.textContent = fraction.toString(2).padStart(23, "0");
        resultHexOutput.textContent = bitsToHex(bits);
        resultDecimalOutput.textContent = formatNormalizedDecimal(bits);
        resultUnnormalizedDecimalOutput.textContent = formatUnnormalizedDecimal(bits);
    }

    // Clear the final result fields when a new calculation begins or the form is reset.
    function clearFinalResult() {
        resultSignOutput.textContent = "—";
        resultExponentOutput.textContent = "—";
        resultMantissaOutput.textContent = "—";
        resultHexOutput.textContent = "—";
        resultDecimalOutput.textContent = "—";
        resultUnnormalizedDecimalOutput.textContent = "—";
    }

    // Combine the three IEEE fields into one unsigned 32-bit result.
    function packResult(sign, exponent, fraction) {
        return (((sign << 31) >>> 0) | (exponent << 23) | fraction) >>> 0;
    }

    // Render the first multiplication stages as a readable calculation trace.
    function renderExponentStage(firstOperand, secondOperand) {
        // Decode both normalized operands before building the explanation.
        const first = decodeOperand(firstOperand);
        const second = decodeOperand(secondOperand);
        // Show each operand's original 32-bit fields in the output.
        const lines = [
            "Step 1: Convert each operand into IEEE 754 fields",
            "",
            "Operand 1: " + firstOperand.normalizedHex,
            "  Sign:        " + first.sign,
            "  Exponent:    " + first.exponentBits + " (biased " + first.exponent + ")",
            "  Significand: " + first.significandBits,
            "  Category:    " + first.category,
            "",
            "Operand 2: " + secondOperand.normalizedHex,
            "  Sign:        " + second.sign,
            "  Exponent:    " + second.exponentBits + " (biased " + second.exponent + ")",
            "  Significand: " + second.significandBits,
            "  Category:    " + second.category,
            ""
        ];

        // Determine the result sign before applying ordinary or special-case multiplication rules.
        const resultSign = first.sign ^ second.sign;
        lines.push("Step 2: Determine the result sign");
        lines.push("  " + first.sign + " XOR " + second.sign + " = " + resultSign);
        lines.push("  Result sign: " + (resultSign === 1 ? "negative" : "positive"));
        lines.push("");

        // Resolve NaN, infinity, and zero cases before exponent and significand arithmetic.
        const specialResult = getSpecialResult(first, second, resultSign);
        if (specialResult) {
            stepInstruction.textContent = "Special-case rule applied; ordinary exponent and significand arithmetic is not required.";
            lines.push("Step 3: Handle IEEE 754 special case");
            lines.push("  " + specialResult.explanation);
            lines.push("  Result category: " + specialResult.category);
            lines.push("");
            lines.push("Step 4: Pack the special-case result");
            lines.push("  Binary: " + bitsToBinary(specialResult.bits));
            lines.push("  Hexadecimal: " + bitsToHex(specialResult.bits));
            displayFinalResult(specialResult.bits);
            stepsOutput.textContent = lines.join("\n");
            return;
        }

        // Remaining operands are finite and nonzero, so ordinary multiplication can continue.
        {
            // Add the unbiased exponents, following the floating-point multiplication formula.
            const combinedExponent = first.unbiasedExponent + second.unbiasedExponent;
            // Convert the combined unbiased exponent back to a biased exponent for IEEE storage.
            const resultBiasedExponent = combinedExponent + 127;
            stepInstruction.textContent = "Step 2 complete: the operands were decoded and their exponents were added.";
            lines.push("Step 3: Add the unbiased exponents");
            lines.push("  " + first.unbiasedExponent + " + " + second.unbiasedExponent + " = " + combinedExponent);
            lines.push("  Result exponent before normalization: " + combinedExponent);
            lines.push("  Rebiased exponent for IEEE storage: " + combinedExponent + " + 127 = " + resultBiasedExponent);
            lines.push("");
            // Multiply the exact significand integers after the exponent calculation is complete.
            const significandProduct = multiplySignificands(first.significandBits, second.significandBits);
            const firstDisplaySignificand = first.significandBits[0] + "." + first.significandBits.slice(1);
            const secondDisplaySignificand = second.significandBits[0] + "." + second.significandBits.slice(1);
            stepInstruction.textContent = "Step 3 complete: the significands were multiplied without losing product bits.";
            lines.push("Step 4: Multiply the significands");
            lines.push("  " + firstDisplaySignificand);
            lines.push("× " + secondDisplaySignificand);
            lines.push("  Raw 48-bit product: " + significandProduct.rawProductBits);
            lines.push("  Product with binary point: " + significandProduct.productWithPoint);
            lines.push("");
            // Normalize the exact product and inspect the adjusted exponent range.
            const normalized = normalizeProduct(significandProduct.productInteger, combinedExponent);
            stepInstruction.textContent = "Step 4 complete: the product was normalized and its exponent range was checked.";
            lines.push("Step 5: Normalize the product and check exponent range");
            if (normalized.normalizationShift > 0) {
                lines.push("  Product is at least 2.0, so shift the significand right by 1 bit.");
                lines.push("  Adjust exponent: " + combinedExponent + " + " + normalized.normalizationShift + " = " + normalized.normalizedExponent);
            } else if (normalized.normalizationShift < 0) {
                lines.push("  Product is below 1.0, so shift the significand left by " + (-normalized.normalizationShift) + " bits.");
                lines.push("  Adjust exponent: " + combinedExponent + " - " + (-normalized.normalizationShift) + " = " + normalized.normalizedExponent);
            } else {
                lines.push("  Product is already in the normalized 1.x range.");
                lines.push("  Exponent remains: " + normalized.normalizedExponent);
            }
            lines.push("  Normalized product: " + normalized.normalizedProduct);
            lines.push("  Exponent status: " + normalized.range);
            if (normalized.range === "overflow") {
                lines.push("  The final result will require an infinity/overflow special case.");
            } else if (normalized.range === "underflow") {
                lines.push("  The final result will require subnormal/underflow handling.");
            } else {
                lines.push("  Exponent is representable; continue to rounding.");
            }
            lines.push("");

            // Keep the rounded details so the final packing stage can reuse them.
            let rounded = null;

            // Apply rounding only after a normal, in-range product has been established.
            if (normalized.range === "in-range") {
                rounded = roundNormalizedProduct(
                    significandProduct.productInteger,
                    normalized.normalizationShift,
                    normalized.normalizedExponent
                );
                const retainedBits = rounded.retainedSignificand.toString(2).padStart(24, "0");
                const roundedBits = rounded.roundedSignificand.toString(2).padStart(24, "0");
                stepInstruction.textContent = "Step 5 complete: the product was rounded using round-to-nearest, ties-to-even.";
                lines.push("Step 6: Round the normalized significand");
                lines.push("  Retained significand: " + retainedBits);
                lines.push("  Discarded bits:      " + rounded.discardedBits);
                if (rounded.isExactHalf) {
                    lines.push("  The discarded portion is exactly halfway.");
                    lines.push("  Retained least-significant bit is " + (rounded.retainedSignificand & 1n).toString() + ".");
                } else if (rounded.greaterThanHalf) {
                    lines.push("  The discarded portion is greater than halfway.");
                } else {
                    lines.push("  The discarded portion is less than halfway.");
                }
                lines.push("  Rounding decision: " + (rounded.roundUp ? "increment" : "keep"));
                lines.push("  Rounded significand:  " + roundedBits);
                if (rounded.renormalizedAfterRounding) {
                    lines.push("  Rounding produced 10.000..., so shift right by 1 bit.");
                    lines.push("  Increment exponent to: " + rounded.roundedExponent);
                }
                lines.push("  Final stored fraction: " + rounded.fractionBits);
                lines.push("");
                lines.push("Next: pack the sign, exponent, and fraction into the 32-bit result.");
            } else {
                lines.push("Next: handle the exponent " + normalized.range + " before rounding and packing.");
            }

            // Select the final result path after normal rounding and exponent checks.
            let finalBits;
            let finalCategory;
            if (normalized.range === "overflow" || (rounded && rounded.roundedExponent > 127)) {
                // An exponent above +127 becomes signed infinity in single precision.
                finalBits = packResult(resultSign, 0xFF, 0);
                finalCategory = "infinity";
                lines.push("Step 7: Handle overflow");
                lines.push("  The rounded exponent exceeds +127.");
                lines.push("  Result: signed infinity");
            } else if (normalized.range === "underflow") {
                // Subnormal results use exponent zero and store the shifted fraction directly.
                const subnormalPower = combinedExponent + 103;
                const subnormalShift = -subnormalPower;
                const subnormal = roundRightShiftedInteger(significandProduct.productInteger, subnormalShift);
                const minNormalSignificand = 1n << 23n;
                const subnormalFraction = subnormal.roundedValue;
                const becameNormal = subnormalFraction >= minNormalSignificand;
                const storedExponent = becameNormal ? 1 : 0;
                const storedFraction = becameNormal
                    ? 0
                    : Number(subnormalFraction & 0x7FFFFFn);
                finalBits = packResult(resultSign, storedExponent, storedFraction);
                finalCategory = becameNormal ? "normal" : subnormalFraction === 0n ? "zero" : "subnormal";
                lines.push("Step 7: Handle underflow");
                lines.push("  Shift right for subnormal representation: " + subnormalShift + " bits.");
                lines.push("  Discarded bits: " + (subnormal.discardedBits || "none"));
                lines.push("  Rounding decision: " + (subnormal.roundUp ? "increment" : "keep"));
                lines.push("  Result category: " + finalCategory);
            } else {
                // A normal rounded result stores the rebiased exponent and 23-bit fraction.
                const storedExponent = rounded.roundedExponent + 127;
                finalBits = packResult(resultSign, storedExponent, Number(BigInt("0b" + rounded.fractionBits)));
                finalCategory = "normal";
                lines.push("Step 7: Pack the normal result");
                lines.push("  Biased exponent: " + rounded.roundedExponent + " + 127 = " + storedExponent);
                lines.push("  Fraction: " + rounded.fractionBits);
            }

            // Display the completed binary, hexadecimal, decimal, and field representations.
            lines.push("");
            lines.push("Step 8: Final result");
            lines.push("  Category: " + finalCategory);
            lines.push("  Sign: " + ((finalBits >>> 31) & 1));
            lines.push("  Binary: " + bitsToBinary(finalBits));
            lines.push("  Hexadecimal: " + bitsToHex(finalBits));
            lines.push("  Decimal (normalized): " + formatNormalizedDecimal(finalBits));
            lines.push("  Decimal (unnormalized): " + formatUnnormalizedDecimal(finalBits));
            displayFinalResult(finalBits);
            stepInstruction.textContent = "Final IEEE 754 result";
        }

        stepsOutput.textContent = lines.join("\n");
    }

    // Clear the visible calculation trace when the current input state is cleared.
    function clearCalculationSteps() {
        stepInstruction.textContent = "Enter two operands and click Calculate.";
        stepsOutput.textContent = "";
    }

    // Determine whether an input should be interpreted as decimal or hexadecimal.
    function classifyInput(text) {
        // Lowercase text makes special-value comparisons case-insensitive.
        const lowerText = text.toLowerCase();

        // Special values are decimal inputs even though they are not numeric digits.
        if (SPECIAL_VALUES.has(lowerText)) {
            return "decimal";
        }

        // Decimal syntax is checked before hexadecimal letters so values like 1e38 stay decimal.
        if (DECIMAL_PATTERN.test(text)) {
            return "decimal";
        }

        // A 0x prefix or hexadecimal letter makes the remaining input hexadecimal.
        if (lowerText.startsWith("0x") || /[a-f]/i.test(text)) {
            return "hexadecimal";
        }

        return null;
    }

    // Validate one operand and return its normalized, reusable representation.
    function parseOperand(rawText, operandName) {
        // Remove only surrounding whitespace; spaces inside a value remain invalid.
        const text = rawText.trim();

        // Empty fields are rejected before format detection.
        if (text === "") {
            throw new Error(operandName + " cannot be empty.");
        }

        const type = classifyInput(text);

        // Hexadecimal input represents the raw IEEE 754 bit pattern directly.
        if (type === "hexadecimal") {
            // Reject missing digits, invalid characters, and values longer than 32 bits.
            if (!HEX_PATTERN.test(text)) {
                throw new Error(operandName + " must contain 1 to 8 hexadecimal digits.");
            }

            // Remove the optional prefix, normalize letter case, and left-pad short input.
            const digits = text.replace(/^0x/i, "").toUpperCase().padStart(8, "0");
            // Parse the normalized hexadecimal string and force an unsigned 32-bit result.
            const bits = Number.parseInt(digits, 16) >>> 0;

            // Return all forms needed by later multiplication and output stages.
            return {
                raw: text,
                type,
                normalizedHex: bitsToHex(bits),
                bits,
                binary: bitsToBinary(bits),
                value: bitsToDecimal(bits)
            };
        }

        // Decimal input is converted directly to single precision by DataView.
        if (type === "decimal") {
            // Declare the value before handling ordinary numbers and special values.
            let value;

            // Convert the accepted special names to their JavaScript equivalents.
            if (SPECIAL_VALUES.has(text.toLowerCase())) {
                // Normalize capitalization before comparing special-value names.
                const normalizedSpecial = text.toLowerCase();
                // NaN stays NaN; the remaining special values are positive or negative infinity.
                value = normalizedSpecial.includes("nan")
                    ? NaN
                    : normalizedSpecial.startsWith("-")
                        ? -Infinity
                        : Infinity;
            } else {
                // Convert the validated decimal string without decimal-digit truncation.
                value = Number(text);
            }

            // Round the decimal value to single precision and capture its exact bits.
            const bits = decimalToBits(value);

            // Return the same normalized structure used for hexadecimal input.
            return {
                raw: text,
                type,
                normalizedHex: bitsToHex(bits),
                bits,
                binary: bitsToBinary(bits),
                value: bitsToDecimal(bits)
            };
        }

        // Report any value that matched neither the decimal nor hexadecimal rules.
        throw new Error(operandName + " is not a valid decimal or IEEE hexadecimal value.");
    }

    // Clear both stored operands whenever the form is changed or invalidated.
    function clearStoredInputs() {
        window.arithmeticInputState.first = null;
        window.arithmeticInputState.second = null;
        window.arithmeticInputState.valid = false;
        clearCalculationSteps();
        clearFinalResult();
    }

    // Changing operations invalidates the current multiplication input state.
    operationSelect.addEventListener("change", () => {
        // Remove values that may have been entered for the previous operation.
        clearStoredInputs();
        // Tell the user which operation is currently available.
        status.textContent = operationSelect.value === "multiply"
            ? "Enter two operands to continue."
            : "Addition input will be implemented separately.";
    });

    // Validate and store both operands when the user presses Calculate.
    arithmeticForm.addEventListener("submit", (event) => {
        // Prevent the form from reloading the page.
        event.preventDefault();
        // Never retain a previous successful result after a new submission begins.
        clearStoredInputs();

        // Addition has a separate implementation and is not handled here.
        if (operationSelect.value !== "multiply") {
            status.textContent = "Addition input will be implemented separately.";
            return;
        }

        try {
            // Parse the first field and label errors with the correct operand name.
            const first = parseOperand(firstInput.value, "First operand");
            // Parse the second field only after the first field is valid.
            const second = parseOperand(secondInput.value, "Second operand");

            // Store both complete normalized operands for the multiplication stage.
            window.arithmeticInputState.first = first;
            window.arithmeticInputState.second = second;
            // Mark the state as ready for the next algorithmic step.
            window.arithmeticInputState.valid = true;
            // Confirm that validation succeeded without claiming multiplication is complete.
            status.textContent = "Inputs accepted and stored. Arithmetic will use round-to-nearest, ties-to-even.";
            // Show field decomposition and exponent addition for the accepted operands.
            renderExponentStage(first, second);
        } catch (error) {
            // Show the validation failure and leave the state marked invalid.
            status.textContent = "ERROR: " + error.message;
        }
    });

    // Reset the stored state whenever the user presses Clear.
    arithmeticForm.addEventListener("reset", () => {
        // Remove both operands and return the status message to its initial state.
        clearStoredInputs();
        status.textContent = "Enter two operands to continue.";
    });
})();
