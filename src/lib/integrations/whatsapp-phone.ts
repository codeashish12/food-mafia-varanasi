export function normalizeIndianWhatsAppPhone(value: string): string | null {
  const digits = value.replace(/\D/g, "");
  const mobile =
    digits.length === 10
      ? digits
      : digits.length === 11 && digits.startsWith("0")
      ? digits.slice(1)
      : digits.length === 12 && digits.startsWith("91")
      ? digits.slice(2)
      : null;

  if (!mobile || !/^[6-9]\d{9}$/.test(mobile)) return null;
  return `91${mobile}`;
}
