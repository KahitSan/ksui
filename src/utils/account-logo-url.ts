// Build the <img src> for a financial account logo. Uploaded logos are stored
// in private object storage and streamed through the authenticated plugin route
// `/api/financial-accounts/:id/logo/raw` instead of loading raw s3_link URLs.

export function buildLogoSrc(s3Link: string | null | undefined): string {
  if (!s3Link) return "";
  const trimmed = s3Link.trim();
  if (!trimmed) return "";
  if (trimmed.startsWith("/") && !trimmed.startsWith("//")) return trimmed;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "http:" || parsed.protocol === "https:" ? trimmed : "";
  } catch {
    return "";
  }
}

export interface AccountLogoTarget {
  id?: number | string | null;
  hasLogo?: boolean;
  s3_link?: string | null;
}

export function buildAccountLogoSrc(account: AccountLogoTarget): string {
  if (account.hasLogo === false) return "";
  const id = account.id;
  if (id == null) return "";
  const trimmedId = String(id).trim();
  if (!/^[1-9]\d*$/.test(trimmedId)) return "";
  if (account.hasLogo === true) {
    return `/api/financial-accounts/${encodeURIComponent(trimmedId)}/logo/raw`;
  }
  // Older servers omit hasLogo; fall back to /logo/raw when s3_link is present.
  if (typeof account.s3_link === "string" && account.s3_link.trim() !== "") {
    return `/api/financial-accounts/${encodeURIComponent(trimmedId)}/logo/raw`;
  }
  return "";
}
