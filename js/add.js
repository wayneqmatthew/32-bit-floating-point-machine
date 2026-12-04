const op1 = 6.5;
const op2 = 3.25;

// convert both operands to binary

function convert_to_binary(value) {
  if (!Number.isFinite(value)) return String(value);

  // work with positive value first and add the sign at the end.
  const magnitude = Math.abs(value);
  let integer = Math.floor(magnitude);
  let fraction = magnitude - integer;
  let binary = "";
  let fraction_bits = "";

  // each remainder goes at the front of the whole-number bits.
  while (integer > 0) {
    binary = (integer % 2) + binary;
    integer = Math.floor(integer / 2);
  }

  // double the fraction, add its whole part as the next bit, and keep what's left.
  while (fraction > 0) {
    fraction *= 2;
    const bit = Math.floor(fraction);
    fraction_bits += bit;
    fraction -= bit;
  }

  binary = (value < 0 ? "-" : "") + (binary || "0");

  // only add the point if there are bits after it.
  return fraction_bits ? binary + "." + fraction_bits : binary;
}

console.log(convert_to_binary(op2));
