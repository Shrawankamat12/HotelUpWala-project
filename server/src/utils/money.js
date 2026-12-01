// All money is handled in rupees as JS numbers rounded to 2 decimals; gateway amounts use integer paise.
export const round2 = (n) => Math.round((Number(n) + Number.EPSILON) * 100) / 100;
export const toPaise = (rupees) => Math.round(round2(rupees) * 100);
export const fromPaise = (paise) => round2(paise / 100);
