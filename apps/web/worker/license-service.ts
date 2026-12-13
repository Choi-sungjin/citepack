import type { LicenseStatus } from "@citepack/engine";
import type { Env } from "./env.js";

interface PolarValidateResponse {
  license_key?: {
    id?: string;
    status?: string;
    benefit_id?: string;
    display_key?: string;
    expires_at?: string | null;
  };
  detail?: string;
}

export async function validatePolarLicense(
  rawKey: string,
  env: Env,
  fetchImpl: typeof fetch = fetch
): Promise<LicenseStatus> {
  const key = rawKey.trim();
  if (!key) {
    return {
      valid: false,
      tier: "free",
      maxPages: 1,
      whiteLabel: false,
      message: "License key is required."
    };
  }

  // Strictly gated local development demo keys (disabled in wrangler.toml production defaults)
  if (env.ENABLE_DEV_DEMO === "true") {
    if (key === "DEMO-MAKER-LOCAL") {
      return {
        valid: true,
        tier: "maker",
        maxPages: 50,
        whiteLabel: false,
        demo: true,
        displayKey: "DEMO-MAKER",
        message: "Local Maker demo license active (up to 50 pages)."
      };
    }
    if (key === "DEMO-AGENCY-LOCAL") {
      return {
        valid: true,
        tier: "agency",
        maxPages: 200,
        whiteLabel: true,
        demo: true,
        displayKey: "DEMO-AGENCY",
        message: "Local Agency demo license active (up to 200 pages + White-Label PDF)."
      };
    }
  }

  if (!env.POLAR_ORG_ID) {
    return {
      valid: false,
      tier: "free",
      maxPages: 1,
      whiteLabel: false,
      message:
        "Polar.sh organization ID is not configured yet. Configure POLAR_ORG_ID or use local demo keys in dev mode."
    };
  }

  const base = (env.POLAR_API_BASE || "https://api.polar.sh").replace(/\/+$/, "");
  const endpoint = `${base}/v1/customer-portal/license-keys/validate`;

  let res: Response;
  try {
    res = await fetchImpl(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json"
      },
      body: JSON.stringify({
        key,
        organization_id: env.POLAR_ORG_ID
      })
    });
  } catch {
    return {
      valid: false,
      tier: "free",
      maxPages: 1,
      whiteLabel: false,
      message: "Unable to reach Polar.sh license validation service."
    };
  }

  if (!res.ok) {
    return {
      valid: false,
      tier: "free",
      maxPages: 1,
      whiteLabel: false,
      message:
        res.status === 404 || res.status === 422
          ? "Invalid or revoked Polar.sh license key."
          : `License validation error (HTTP ${res.status}).`
    };
  }

  let data: PolarValidateResponse;
  try {
    data = (await res.json()) as PolarValidateResponse;
  } catch {
    return {
      valid: false,
      tier: "free",
      maxPages: 1,
      whiteLabel: false,
      message: "Unexpected response from Polar.sh license API."
    };
  }

  const lk = data.license_key;
  if (!lk || lk.status !== "granted") {
    return {
      valid: false,
      tier: "free",
      maxPages: 1,
      whiteLabel: false,
      message: `License key status is "${lk?.status ?? "unknown"}".`
    };
  }

  if (lk.expires_at && new Date(lk.expires_at).getTime() < Date.now()) {
    return {
      valid: false,
      tier: "free",
      maxPages: 1,
      whiteLabel: false,
      message: "License key has expired."
    };
  }

  const isAgency =
    Boolean(env.POLAR_AGENCY_BENEFIT_ID) &&
    lk.benefit_id === env.POLAR_AGENCY_BENEFIT_ID;

  if (
    !isAgency &&
    env.POLAR_MAKER_BENEFIT_ID &&
    lk.benefit_id &&
    lk.benefit_id !== env.POLAR_MAKER_BENEFIT_ID
  ) {
    return {
      valid: false,
      tier: "free",
      maxPages: 1,
      whiteLabel: false,
      message: "License key does not belong to a CitePack product benefit."
    };
  }

  return {
    valid: true,
    tier: isAgency ? "agency" : "maker",
    maxPages: isAgency ? 200 : 50,
    whiteLabel: isAgency,
    displayKey: lk.display_key ?? "****",
    message: isAgency
      ? "Agency Lifetime Pass active (up to 200 pages + White-Label reports)."
      : "Maker Lifetime Pass active (up to 50 pages + Fix Pack ZIP)."
  };
}
