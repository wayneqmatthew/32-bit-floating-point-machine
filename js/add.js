// keep the addition controls and helpers local to this script
(function () {
  // use the radices supported by the input and result fields
  const BINARY = 2;
  // use hexadecimal only for raw ieee 754 words
  const HEXADECIMAL = 16;
  // a binary32 exponent occupies eight stored bits
  const EXPONENT_BITS = 8;
  // a binary32 fraction occupies twenty-three stored bits
  const FRACTION_BITS = 23;
  // include the leading bit when working with the significand
  const SIGNIFICAND_BITS = FRACTION_BITS + 1;
  // include the sign bit in the packed word
  const WORD_BITS = EXPONENT_BITS + SIGNIFICAND_BITS;
  // use eight hexadecimal digits to display the whole word
  const HEX_DIGITS = WORD_BITS / 4;
  // add the bias only when storing a normal exponent
  const EXPONENT_BIAS = 127;
  // subnormal numbers share the smallest normal effective exponent
  const MIN_EXPONENT = 1 - EXPONENT_BIAS;
  // the largest normal exponent is still below the special field
  const MAX_EXPONENT = EXPONENT_BIAS;
  // an all-ones exponent field means infinity or nan
  const SPECIAL_EXPONENT = 255;
  // keep enough decimal input bits to reach the smallest round bit
  const BINARY_FRACTION_LIMIT = FRACTION_BITS - MIN_EXPONENT + 2;
  // bound the exact decimal conversion before building its integers
  const DIGIT_LIMIT = 10000;
  // use one quiet nan word for invalid arithmetic
  const QUIET_NAN = '01111111110000000000000000000000';
  // allow a sign, decimal point, and scientific exponent
  const DECIMAL_LITERAL = /^([+-]?)(\d*)(?:\.(\d*))?(?:e([+-]?\d+))?$/i;

  // find the shared form and its operation selector
  const form = document.getElementById('arithmetic-form');
  // read the operation before handling a submission
  const operation = document.getElementById('arithmetic-operation');
  // skip setup if the arithmetic form is unavailable
  if (!form || !operation) return;

  // read the first operand from the form
  const firstInput = document.getElementById('arithmetic-first-operand');
  // read the second operand from the form
  const secondInput = document.getElementById('arithmetic-second-operand');
  // report validation messages in the existing status field
  const status = document.getElementById('arithmetic-input-status');
  // use the instruction above the walkthrough for the current state
  const instruction = document.getElementById('arithmetic-step-instruction');
  // show each calculation step on its own line
  const stepOutput = document.getElementById('arithmetic-steps');
  // pair the displayed result fields with their values
  const resultFields = {
    sign: document.getElementById('arithmetic-result-sign'),
    exponent: document.getElementById('arithmetic-result-exponent'),
    fraction: document.getElementById('arithmetic-result-mantissa'),
    hexadecimal: document.getElementById('arithmetic-result-hex'),
    normalizedDecimal: document.getElementById('arithmetic-result-decimal'),
    decimal: document.getElementById('arithmetic-result-decimal-unnormalized')
  };

  // restore the addition prompt when switching back to addition
  operation.addEventListener('change', () => {
    // the shared handler has already cleared the previous result
    if (operation.value === 'add') status.textContent = 'Enter two operands to continue.';
  });

  // handle addition before the shared form's submit handler
  form.addEventListener('submit', submitAddition, { capture: true });

  // validate both operands and display the sum on the page
  function submitAddition(event) {
    // leave other operations to their own handler
    if (operation.value !== 'add') return;

    // keep this submission on the current page
    event.preventDefault();
    // stop the old addition placeholder from overwriting this result
    event.stopImmediatePropagation();
    // clear any result before validating a new submission
    clearResult();

    // check the first operand and report its error in place
    const first = readOperand(firstInput.value, 'First operand');
    // stop here if the first operand is invalid
    if (first.error) {
      // use the same inline error style as the other tabs
      status.textContent = 'ERROR: ' + first.error;
      // wait for a corrected input
      return;
    }

    // check the second operand after the first passes
    const second = readOperand(secondInput.value, 'Second operand');
    // stop here if the second operand is invalid
    if (second.error) {
      // tell the user which value needs correction
      status.textContent = 'ERROR: ' + second.error;
      // wait for a corrected input
      return;
    }

    // add the two binary32 words and collect the walkthrough
    const result = addFloat32(first.word, second.word);
    // write each value to its matching result field
    for (const name of Object.keys(resultFields)) {
      // display text directly so operand text cannot become markup
      resultFields[name].textContent = result[name];
    }
    // keep the calculation lines in their original order
    stepOutput.textContent = result.steps.join('\n');
    // mark the walkthrough complete
    instruction.textContent = 'Final IEEE 754 result';
    // replace any previous error with the rounding rule used
    status.textContent = 'Inputs accepted. Addition uses round-to-nearest, ties-to-even.';
  }

  // clear the displayed sum and walkthrough before a new calculation
  function clearResult() {
    // restore the placeholder in every result field
    for (const field of Object.values(resultFields)) {
      // the dash means there is no result yet
      field.textContent = '—';
    }
    // remove the previous calculation lines
    stepOutput.textContent = '';
    // restore the original walkthrough prompt
    instruction.textContent = 'Enter two operands and click Calculate.';
  }

  // convert each input to a binary32 word or return a message for the form
  function readOperand(input, label) {
    // ignore whitespace around the operand
    const text = input.trim();
    // an empty field has no number to convert
    if (!text) return { error: label + ' cannot be empty.' };

    // keep the sign on infinity and use the canonical word for nan
    const sign = text.startsWith('-') ? '1' : '0';
    // handle special names before checking for hexadecimal letters
    if (/^[+-]?nan$/i.test(text)) return { word: QUIET_NAN };
    // infinity stores an all-ones exponent and a zero fraction
    if (/^[+-]?(?:inf|infinity)$/i.test(text)) return { word: packWord(sign, SPECIAL_EXPONENT) };

    // try decimal first so inputs like 1e3 keep their decimal meaning
    const decimal = text.match(DECIMAL_LITERAL);
    // a decimal needs at least one digit on either side of the point
    if (decimal && (decimal[2] || decimal[3])) {
      // separate the whole digits, fractional digits, and exponent
      const [, , whole, fraction = '', exponent = '0'] = decimal;
      // combine the digits into an integer coefficient
      const digits = (whole + fraction).replace(/^0+/, '') || '0';
      // account for the fractional digits when placing the decimal point
      const scale = Number(exponent) - fraction.length;

      // reject unsupported input sizes with an inline message
      if (digits.length > DIGIT_LIMIT || !Number.isSafeInteger(scale) || Math.abs(scale) > DIGIT_LIMIT) {
        // keep the message tied to the field that needs correction
        return { error: label + ' exceeds the supported 10,000-digit/exponent limit.' };
      }

      // convert the decimal digits to binary before adding
      return { word: decimalToWord(digits, scale, sign) };
    }

    // accept either a hexadecimal prefix or unprefixed hexadecimal letters
    if (/^0x/i.test(text) || /^[0-9a-f]+$/i.test(text)) {
      // drop the optional prefix so only the digits remain
      const hex = text.replace(/^0x/i, '');
      // require one to eight hexadecimal digits for a binary32 word
      if (hex.length > HEX_DIGITS || !/^[0-9a-f]+$/i.test(hex)) {
        // describe the accepted width next to the operand
        return { error: label + ' must contain 1 to 8 hexadecimal digits.' };
      }

      // keep the exact stored bits, including any leading zeros
      return { word: Number.parseInt(hex, HEXADECIMAL).toString(BINARY).padStart(WORD_BITS, '0') };
    }

    // return a validation message when neither format matches
    return { error: label + ' is not a valid decimal or IEEE hexadecimal value.' };
  }

  // write the whole part in binary and double the remainder to get each fraction bit
  function decimalToWord(digits, scale, sign) {
    // put positive powers of ten in the numerator
    const numerator = BigInt(digits + '0'.repeat(Math.max(0, scale)));
    // put negative powers of ten in the denominator
    const divisor = 10n ** BigInt(Math.max(0, -scale));
    // integer division gives the whole part
    const integerBits = (numerator / divisor).toString(BINARY);
    // keep the remainder for the fractional part
    let remainder = numerator % divisor;
    // start with no fractional bits
    let fractionBits = '';

    // continue until the fraction ends or only sticky bits remain
    while (remainder && fractionBits.length < BINARY_FRACTION_LIMIT) {
      // doubling moves the next binary digit above the point
      remainder *= 2n;
      // the whole part after doubling is the next bit
      fractionBits += String(remainder / divisor);
      // keep only the fraction for the next pass
      remainder %= divisor;
    }

    // round the converted input once, keeping any remaining tail as sticky
    return roundAndPack(integerBits + fractionBits, integerBits.length - 1, sign, [], remainder !== 0n);
  }

  // read the fields of both operands before aligning their significands
  function addFloat32(firstWord, secondWord) {
    // recover the first operand's sign, exponent, and significand
    const first = unpackWord(firstWord);
    // recover the second operand's sign, exponent, and significand
    const second = unpackWord(secondWord);
    // start with the normalized binary representation of each operand
    const steps = [
      'Step 1: Convert to binary32 and read the significands',
      `  operand 1: ${showOperand(first)}`,
      `  operand 2: ${showOperand(second)}`
    ];

    // check special values before the ordinary addition steps
    const specialWord = getSpecialSum(first, second, steps);
    // use the special result if one applies, otherwise align and add
    const word = specialWord ?? addSignificands(first, second, steps);
    // turn the packed word into the values shown in the result panel
    const result = describeWord(word);
    // finish the walkthrough with the stored result
    steps.push(`Pack the result: ${result.sign} ${result.exponent} ${result.fraction} = ${result.hexadecimal} = ${result.decimal}.`);
    // return the display values along with the walkthrough
    return { ...result, steps };
  }

  // handle nan and infinity before comparing exponents
  function getSpecialSum(first, second, steps) {
    // any nan operand produces a quiet nan
    if (first.category.endsWith('NaN') || second.category.endsWith('NaN')) {
      // show why alignment is skipped
      steps.push('A NaN operand produces a quiet NaN.');
      // use the canonical quiet nan result
      return QUIET_NAN;
    }

    // identify an infinite first operand
    const firstIsInfinite = first.category === 'infinity';
    // identify an infinite second operand
    const secondIsInfinite = second.category === 'infinity';
    // ordinary finite operands continue to exponent alignment
    if (!firstIsInfinite && !secondIsInfinite) return null;

    // opposite infinities have no defined sum
    if (firstIsInfinite && secondIsInfinite && first.sign !== second.sign) {
      // explain why the result is nan
      steps.push('Opposite infinities produce a quiet NaN.');
      // use the canonical quiet nan result
      return QUIET_NAN;
    }

    // all other sums involving infinity keep that infinity
    steps.push('The sum keeps the sign of the infinite operand.');
    // return the infinite operand unchanged
    return firstIsInfinite ? first.word : second.word;
  }

  // place the larger exponent in a so only b needs a right shift
  function addSignificands(first, second, steps) {
    // keep the inputs in their original order when their exponents match
    const [operandA, operandB] = first.exponent >= second.exponent ? [first, second] : [second, first];
    // subtract the smaller exponent from the larger exponent
    const difference = operandA.exponent - operandB.exponent;
    // shift b right by putting zeros before its first bit
    const alignedB = '0'.repeat(difference) + operandB.digits;
    // pad a on the right so both bit strings use the same place values
    const alignedA = operandA.digits.padEnd(alignedB.length, '0');

    // show how far b moved and where the two binary points now line up
    steps.push(`Step 2: Align exponents. Difference = ${operandA.exponent} - (${operandB.exponent}) = ${difference}.`);
    // show a with the common exponent
    steps.push(`  a: ${showSign(operandA.sign)}${putPoint(alignedA, 1)} × 2^${operandA.exponent}`);
    // show b after the right shift
    steps.push(`  b: ${showSign(operandB.sign)}${putPoint(alignedB, 1)} × 2^${operandA.exponent} (shifted right ${difference} bit(s))`);

    // opposite signs call for subtracting the magnitudes
    const subtract = operandA.sign !== operandB.sign;
    // equal-width bit strings can be compared directly
    const bIsLarger = subtract && alignedB > alignedA;
    // put the larger magnitude first when subtracting
    const [left, right] = bIsLarger ? [alignedB, alignedA] : [alignedA, alignedB];
    // add or subtract one binary column at a time
    const sum = combineBits(left, right, subtract);
    // give an extra carry bit the next higher place value
    const carryPlaces = sum.length - alignedA.length;
    // an exact cancellation gives positive zero with nearest rounding
    const cancels = subtract && alignedA === alignedB;
    // otherwise use the sign of the larger magnitude or the common sign
    const sign = cancels ? '0' : bIsLarger ? operandB.sign : operandA.sign;

    // explain which arithmetic the signs called for
    steps.push(subtract ? 'Step 3: Subtract the aligned magnitudes.' : 'Step 3: Add the aligned significands.');
    // show the exact result before moving its point
    steps.push(`  sum: ${showSign(sign)}${putPoint(sum, 1 + carryPlaces)} × 2^${operandA.exponent}`);
    // normalize the sum, round its discarded bits, and store it
    return roundAndPack(sum, operandA.exponent + carryPlaces, sign, steps);
  }

  // walk the bit strings from right to left with a carry or borrow
  function combineBits(left, right, subtract) {
    // start with no carry or borrow
    let carry = 0;
    // build the result from the rightmost bit
    let result = '';
    // move to the next column on the left each time
    for (let index = left.length - 1; index >= 0; index--) {
      // read the right operand's bit for this column
      const rightBit = Number(right[index]);
      // include the carry or borrow from the previous column
      const column = Number(left[index]) + (subtract ? -rightBit : rightBit) + carry;
      // a negative carry represents borrowing from the next column
      carry = Math.floor(column / BINARY);
      // keep the bit left over in this column
      result = String(column - carry * BINARY) + result;
    }
    // keep a carry out of the leftmost column
    return carry === 1 ? '1' + result : result;
  }

  // normalize, round with guard/round/sticky bits, and pack the result
  function roundAndPack(digits, topExponent, sign, steps, extraSticky = false) {
    // find the first one so the point can move immediately after it
    const leadingOne = digits.indexOf('1');
    // zero has no leading one to normalize
    if (leadingOne < 0 && !extraSticky) {
      // explain the zero result in the walkthrough
      steps.push('Step 4: The sum is zero.');
      // keep the sign of zero
      return packWord(sign, 0);
    }

    // adjust the exponent to match the new point
    const normalizedExponent = leadingOne < 0 ? MIN_EXPONENT : topExponent - leadingOne;
    // check for overflow as soon as the sum is normalized
    if (normalizedExponent > MAX_EXPONENT) return packInfinity(sign, steps);

    // stop at the smallest effective exponent for subnormal values
    let exponent = Math.max(MIN_EXPONENT, normalizedExponent);
    // keep leading zeros as needed to represent a subnormal significand
    const normalized = leadingOne < 0 ? '' : '0'.repeat(exponent - normalizedExponent) + digits.slice(leadingOne);
    // keep twenty-four bits, including the hidden bit of a normal value
    let kept = normalized.slice(0, SIGNIFICAND_BITS).padEnd(SIGNIFICAND_BITS, '0');

    // show the adjusted exponent before cutting off any bits
    steps.push(`Step 4: Normalize at exponent ${exponent}${normalizedExponent < MIN_EXPONENT ? ' (subnormal range)' : ''}.`);
    // show the normalized bits with the exact tail still attached
    steps.push(`  ${putPoint(kept + normalized.slice(SIGNIFICAND_BITS), 1)} × 2^${exponent}`);

    // guard is the first discarded bit
    const guard = normalized[SIGNIFICAND_BITS] ?? '0';
    // round is the second discarded bit
    const roundBit = normalized[SIGNIFICAND_BITS + 1] ?? '0';
    // sticky is set if anything beyond the round bit is nonzero
    const sticky = extraSticky || normalized.slice(SIGNIFICAND_BITS + 2).includes('1') ? '1' : '0';
    // a halfway value rounds up only when the last kept bit is odd
    const increment = guard === '1' && (roundBit === '1' || sticky === '1' || kept[SIGNIFICAND_BITS - 1] === '1');

    // show the rounding bits and the decision they produce
    steps.push(`Step 5: Round to nearest, ties to even. G=${guard}, R=${roundBit}, S=${sticky}; ${increment ? 'increment' : 'keep'} the significand.`);
    // add one to the kept bits only when rounding calls for it
    if (increment) kept = incrementBits(kept);

    // a rounding carry can add one more leading bit
    if (kept.length > SIGNIFICAND_BITS) {
      // move the point right and drop the extra trailing zero
      kept = kept.slice(0, SIGNIFICAND_BITS);
      // increase the exponent to match the shift
      exponent++;
      // record the second normalization
      steps.push(`Renormalize after the rounding carry: exponent ${exponent}.`);
    }

    // check again in case rounding pushed the result into overflow
    if (exponent > MAX_EXPONENT) return packInfinity(sign, steps);
    // only normal values store a biased exponent
    const exponentField = kept[0] === '1' ? exponent + EXPONENT_BIAS : 0;
    // store the fraction without its leading bit
    return packWord(sign, exponentField, kept.slice(1));
  }

  // ripple a rounding carry through the final run of ones
  function incrementBits(bits) {
    // the last zero is where the carry stops
    const lastZero = bits.lastIndexOf('0');
    // bits passed by the carry become zeros
    const zeros = '0'.repeat(bits.length - lastZero - 1);
    // flip the last zero or add a leading one when all bits were ones
    return lastZero < 0 ? '1' + zeros : bits.slice(0, lastZero) + '1' + zeros;
  }

  // overflow under nearest rounding produces signed infinity
  function packInfinity(sign, steps) {
    // put the overflow rule in the walkthrough
    steps.push(`Overflow: the exponent exceeds +${MAX_EXPONENT}.`);
    // use the all-ones exponent and a zero fraction
    return packWord(sign, SPECIAL_EXPONENT);
  }

  // join the three fields of a binary32 word
  function packWord(sign, exponentField, fraction = '') {
    // pad the exponent and fraction to their stored widths
    return sign + exponentField.toString(BINARY).padStart(EXPONENT_BITS, '0') + fraction.padEnd(FRACTION_BITS, '0');
  }

  // split a word and restore the leading bit for normal values
  function unpackWord(word) {
    // the first bit gives the sign
    const sign = word[0];
    // keep the original exponent bits for the result panel
    const exponentBits = word.slice(1, 1 + EXPONENT_BITS);
    // read the exponent field as a number to remove the bias
    const exponentField = Number.parseInt(exponentBits, BINARY);
    // read the stored fraction at the end of the word
    const fraction = word.slice(-FRACTION_BITS);
    // a nonzero fraction distinguishes subnormal values and nans
    const hasFraction = fraction.includes('1');
    // distinguish the ieee 754 categories before restoring the leading bit
    const category = exponentField === SPECIAL_EXPONENT
      ? (hasFraction ? (fraction[0] === '1' ? 'qNaN' : 'sNaN') : 'infinity')
      : exponentField === 0 ? (hasFraction ? 'subnormal' : 'zero') : 'normal';
    // a stored exponent of zero uses the subnormal effective exponent
    const exponent = exponentField === 0 ? MIN_EXPONENT : exponentField - EXPONENT_BIAS;
    // only normal values have an implicit leading one
    const digits = (category === 'normal' ? '1' : '0') + fraction;

    // keep both the original fields and the decoded significand
    return { word, sign, exponentBits, fraction, category, exponent, digits };
  }

  // place the radix point at the requested bit or digit position
  function putPoint(digits, position) {
    // a point to the left needs leading fractional zeros
    if (position <= 0) return '0.' + '0'.repeat(-position) + digits;
    // a point to the right needs trailing integer zeros
    if (position >= digits.length) return digits.padEnd(position, '0');
    // split the string at the point for all other positions
    return digits.slice(0, position) + '.' + digits.slice(position);
  }

  // turn the sign bit into a printable prefix
  function showSign(sign) {
    // only negative values need a minus sign
    return sign === '1' ? '-' : '';
  }

  // show the stored bits and the effective binary value of a finite operand
  function showOperand(operand) {
    // display the original packed fields side by side
    const fields = `${operand.sign} ${operand.exponentBits} ${operand.fraction} (${operand.category})`;
    // special values have no ordinary significand to display
    if (operand.category === 'infinity' || operand.category.endsWith('NaN')) return fields;
    // show the point after the leading significand bit
    return `${fields} = ${showSign(operand.sign)}${putPoint(operand.digits, 1)} × 2^${operand.exponent}`;
  }

  // format the final fields for the shared result panel
  function describeWord(word) {
    // unpack the result so every display comes from the same bits
    const { sign, exponentBits, fraction, category, exponent, digits } = unpackWord(word);
    // format the raw word as eight hexadecimal digits
    const hexadecimal = '0x' + Number.parseInt(word, BINARY).toString(HEXADECIMAL).toUpperCase().padStart(HEX_DIGITS, '0');
    // keep special values readable and format finite values exactly
    const decimal = category.endsWith('NaN') ? 'NaN' : category === 'infinity' ? showSign(sign) + 'Infinity'
      : getExactDecimal(digits, exponent - FRACTION_BITS, sign);

    // return the fields by the names used in the form
    return { sign, exponent: exponentBits, fraction, hexadecimal, decimal, normalizedDecimal: showScientificDecimal(decimal) };
  }

  // convert a finite binary value to exact decimal text for display
  function getExactDecimal(digits, scale, sign) {
    // read the binary digits as one integer
    const coefficient = BigInt('0b' + digits);
    // keep the sign even when the magnitude is zero
    if (!coefficient) return showSign(sign) + '0';
    // a nonnegative scale gives a whole number
    if (scale >= 0) return showSign(sign) + (coefficient << BigInt(scale)).toString();

    // multiply by a power of five to express the fraction in base ten
    const decimalDigits = (coefficient * 5n ** BigInt(-scale)).toString();
    // place the decimal point and remove trailing fractional zeros
    const decimal = putPoint(decimalDigits, decimalDigits.length + scale).replace(/0+$/, '').replace(/\.$/, '');
    // restore the sign on the finished decimal string
    return showSign(sign) + decimal;
  }

  // put one significant decimal digit before the point
  function showScientificDecimal(decimal) {
    // zeros and named special values can be displayed as they are
    if (!/^-?\d/.test(decimal) || /^-?0$/.test(decimal)) return decimal;

    // save the sign before moving the point
    const negative = decimal.startsWith('-');
    // keep the old point position by separating the two parts
    const [whole, fraction = ''] = (negative ? decimal.slice(1) : decimal).split('.');
    // join the parts to locate the first significant digit
    const digits = whole + fraction;
    // skip any leading zeros
    const firstNonzero = digits.search(/[1-9]/);
    // keep the significant digits without trailing zeros
    const significant = digits.slice(firstNonzero).replace(/0+$/, '');
    // use the old and new point positions to get the decimal exponent
    return `${negative ? '-' : ''}${putPoint(significant, 1)} × 10^${whole.length - firstNonzero - 1}`;
  }
})();
