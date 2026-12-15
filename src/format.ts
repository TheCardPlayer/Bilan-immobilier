const euroFmt = new Intl.NumberFormat('fr-FR', {
  style: 'currency',
  currency: 'EUR',
  maximumFractionDigits: 0,
});

export function fmtEuro(v: number): string {
  return euroFmt.format(Math.round(v));
}

export function fmtNombre(v: number, decimales = 1): string {
  return new Intl.NumberFormat('fr-FR', { maximumFractionDigits: decimales }).format(v);
}

export function fmtPct(v: number, decimales = 1): string {
  return `${new Intl.NumberFormat('fr-FR', { maximumFractionDigits: decimales }).format(v)} %`;
}

export function parseNombre(s: string): number {
  const cleaned = s.replace(/\s|\u00A0|\u202F/g, '').replace(',', '.');
  const v = parseFloat(cleaned);
  return isFinite(v) ? v : 0;
}
