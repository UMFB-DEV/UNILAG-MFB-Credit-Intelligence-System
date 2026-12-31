import { pyRound } from "./scoring";

export function formatNaira(value: number): string {
  const safe = Number.isFinite(value) ? value : 0;
  return `₦${new Intl.NumberFormat("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(safe)}`;
}

export function formatWholeNumber(value: number): string {
  return String(pyRound(value, 0));
}

export function formatOneDecimal(value: number): string {
  return pyRound(value, 1).toFixed(1);
}
