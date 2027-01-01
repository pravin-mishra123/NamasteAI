const units =
  "zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen".split(
    " ",
  );
const tens = [
  "",
  "",
  "twenty",
  "thirty",
  "forty",
  "fifty",
  "sixty",
  "seventy",
  "eighty",
  "ninety",
];
const scales = [
  [1000000000000, "lakh crore"],
  [10000000, "crore"],
  [100000, "lakh"],
  [1000, "thousand"],
  [100, "hundred"],
] as const;

export function numberInWords(value: number | bigint): string {
  const n = BigInt(value);
  if (n < BigInt(20)) return units[Number(n)];
  for (const [size, label] of scales) {
    const divisor = BigInt(size);
    if (n < divisor) continue;
    const remainder = n % divisor;
    return (
      numberInWords(n / divisor) +
      " " +
      label +
      (remainder ? " " + numberInWords(remainder) : "")
    );
  }
  const small = Number(n);
  return (
    tens[Math.floor(small / 10)] + (small % 10 ? " " + units[small % 10] : "")
  );
}

export function amountInWords(paise: string | number) {
  const total = BigInt(paise);
  const whole = total / BigInt(100);
  const fraction = Number(total % BigInt(100));
  const parts = [];
  if (whole || !fraction)
    parts.push(
      numberInWords(whole) + (whole === BigInt(1) ? " rupee" : " rupees"),
    );
  if (fraction)
    parts.push(
      numberInWords(fraction) + (fraction === 1 ? " paisa" : " paise"),
    );
  return parts.join(" and ");
}
