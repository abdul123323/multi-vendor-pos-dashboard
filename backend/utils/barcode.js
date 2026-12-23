export const ean13CheckDigit = (code12) => {
  const d = String(code12).replace(/\D/g, '').slice(0, 12).split('').map(Number);
  return (10 - (d.reduce((a, x, i) => a + x * (i % 2 === 0 ? 1 : 3), 0) % 10)) % 10;
};
export function generateEan13(prefix = '200') {
  let body = String(prefix).replace(/\D/g, '').slice(0, 12);
  while (body.length < 12) body += Math.floor(Math.random() * 10);
  return `${body}${ean13CheckDigit(body)}`;
}
