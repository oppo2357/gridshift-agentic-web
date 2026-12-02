/**
 * Shared physics-grounded carbon intensity, workload cost, Pareto frontier,
 * sly_data privacy filter, and SHA-256 seal engine.
 * Runs identically in Node.js (server/MCP/tests) and modern browsers (UI/bridge).
 */

export const METHODOLOGY_VERSION = "gridshift-ipcc-ar6-openmeteo-v1.0";

export const CLOUD_REGIONS = [
  {
    id: "us-central1",
    name: "Iowa (Council Bluffs)",
    country: "US",
    provider: "GCP / Multi-Cloud",
    lat: 41.2619,
    lon: -95.8608,
    pue: 1.10,
    baseZeroCarbonShare: 0.10,
    windCapacityShare: 0.58,
    solarCapacityShare: 0.16,
    marginalFossilGco2: 640,
    computePriceIndex: 1.00,
    offPeakDiscount: 0.08,
    gridOperator: "MISO",
  },
  {
    id: "us-west1",
    name: "Oregon (The Dalles)",
    country: "US",
    provider: "GCP / Multi-Cloud",
    lat: 45.5946,
    lon: -121.1787,
    pue: 1.09,
    baseZeroCarbonShare: 0.62,
    windCapacityShare: 0.24,
    solarCapacityShare: 0.16,
    marginalFossilGco2: 420,
    computePriceIndex: 1.00,
    offPeakDiscount: 0.07,
    gridOperator: "BPA / WECC",
  },
  {
    id: "us-east4",
    name: "Northern Virginia (Ashburn)",
    country: "US",
    provider: "GCP / AWS us-east-1",
    lat: 39.0438,
    lon: -77.4874,
    pue: 1.15,
    baseZeroCarbonShare: 0.32,
    windCapacityShare: 0.12,
    solarCapacityShare: 0.24,
    marginalFossilGco2: 460,
    computePriceIndex: 1.06,
    offPeakDiscount: 0.06,
    gridOperator: "PJM",
  },
  {
    id: "northamerica-northeast1",
    name: "Montreal (Quebec)",
    country: "CA",
    provider: "GCP / AWS ca-central-1",
    lat: 45.5017,
    lon: -73.5673,
    pue: 1.10,
    baseZeroCarbonShare: 0.94,
    windCapacityShare: 0.05,
    solarCapacityShare: 0.03,
    marginalFossilGco2: 350,
    computePriceIndex: 1.08,
    offPeakDiscount: 0.05,
    gridOperator: "Hydro-Quebec",
  },
  {
    id: "europe-north1",
    name: "Hamina (Finland)",
    country: "FI",
    provider: "GCP / Nordic",
    lat: 60.5693,
    lon: 27.1979,
    pue: 1.09,
    baseZeroCarbonShare: 0.78,
    windCapacityShare: 0.20,
    solarCapacityShare: 0.08,
    marginalFossilGco2: 360,
    computePriceIndex: 1.08,
    offPeakDiscount: 0.07,
    gridOperator: "Fingrid",
  },
  {
    id: "europe-west1",
    name: "St. Ghislain (Belgium)",
    country: "BE",
    provider: "GCP / EU-West",
    lat: 50.4481,
    lon: 3.8189,
    pue: 1.09,
    baseZeroCarbonShare: 0.48,
    windCapacityShare: 0.34,
    solarCapacityShare: 0.24,
    marginalFossilGco2: 380,
    computePriceIndex: 1.09,
    offPeakDiscount: 0.08,
    gridOperator: "Elia",
  },
  {
    id: "europe-west9",
    name: "Paris (France)",
    country: "FR",
    provider: "GCP / AWS eu-west-3",
    lat: 48.8566,
    lon: 2.3522,
    pue: 1.12,
    baseZeroCarbonShare: 0.85,
    windCapacityShare: 0.12,
    solarCapacityShare: 0.16,
    marginalFossilGco2: 350,
    computePriceIndex: 1.12,
    offPeakDiscount: 0.06,
    gridOperator: "RTE",
  },
  {
    id: "europe-west3",
    name: "Frankfurt (Germany)",
    country: "DE",
    provider: "GCP / AWS eu-central-1",
    lat: 50.1109,
    lon: 8.6821,
    pue: 1.14,
    baseZeroCarbonShare: 0.18,
    windCapacityShare: 0.42,
    solarCapacityShare: 0.34,
    marginalFossilGco2: 620,
    computePriceIndex: 1.18,
    offPeakDiscount: 0.10,
    gridOperator: "50Hertz / Amprion",
  },
  {
    id: "asia-northeast1",
    name: "Tokyo (Japan)",
    country: "JP",
    provider: "GCP / AWS ap-northeast-1",
    lat: 35.6762,
    lon: 139.6503,
    pue: 1.15,
    baseZeroCarbonShare: 0.20,
    windCapacityShare: 0.08,
    solarCapacityShare: 0.30,
    marginalFossilGco2: 510,
    computePriceIndex: 1.24,
    offPeakDiscount: 0.07,
    gridOperator: "TEPCO / OCCTO",
  },
  {
    id: "asia-southeast1",
    name: "Jurong West (Singapore)",
    country: "SG",
    provider: "GCP / AWS ap-southeast-1",
    lat: 1.3404,
    lon: 103.7090,
    pue: 1.18,
    baseZeroCarbonShare: 0.02,
    windCapacityShare: 0.01,
    solarCapacityShare: 0.14,
    marginalFossilGco2: 410,
    computePriceIndex: 1.22,
    offPeakDiscount: 0.05,
    gridOperator: "EMA Singapore",
  },
  {
    id: "australia-southeast1",
    name: "Sydney (NSW)",
    country: "AU",
    provider: "GCP / AWS ap-southeast-2",
    lat: -33.8688,
    lon: 151.2093,
    pue: 1.16,
    baseZeroCarbonShare: 0.08,
    windCapacityShare: 0.28,
    solarCapacityShare: 0.46,
    marginalFossilGco2: 780,
    computePriceIndex: 1.26,
    offPeakDiscount: 0.11,
    gridOperator: "AEMO NEM",
  },
  {
    id: "southamerica-east1",
    name: "Sao Paulo (Brazil)",
    country: "BR",
    provider: "GCP / AWS sa-east-1",
    lat: -23.5505,
    lon: -46.6333,
    pue: 1.13,
    baseZeroCarbonShare: 0.76,
    windCapacityShare: 0.18,
    solarCapacityShare: 0.16,
    marginalFossilGco2: 380,
    computePriceIndex: 1.32,
    offPeakDiscount: 0.06,
    gridOperator: "ONS Brazil",
  },
];

export const WORKLOAD_PRESETS = [
  {
    id: "8x_h100_sxm",
    label: "8x NVIDIA H100 SXM (LLM Fine-Tuning)",
    itPowerKw: 10.2,
    baseHourlyUsd: 32.0,
    defaultDurationHours: 6,
    defaultDeadlineHours: 24,
  },
  {
    id: "4x_a100_80gb",
    label: "4x NVIDIA A100 80GB (Batch Training)",
    itPowerKw: 3.2,
    baseHourlyUsd: 14.8,
    defaultDurationHours: 8,
    defaultDeadlineHours: 30,
  },
  {
    id: "16x_l4_infer",
    label: "16x NVIDIA L4 (Offline Embedding & Eval)",
    itPowerKw: 1.9,
    baseHourlyUsd: 11.2,
    defaultDurationHours: 4,
    defaultDeadlineHours: 24,
  },
  {
    id: "64_vcpu_etl",
    label: "64-vCPU Compute Fleet (Nightly Analytics ETL)",
    itPowerKw: 0.65,
    baseHourlyUsd: 3.1,
    defaultDurationHours: 3,
    defaultDeadlineHours: 18,
  },
];

export function getRegionById(regionId) {
  return CLOUD_REGIONS.find((r) => r.id === regionId) || null;
}

export function getPresetById(presetId) {
  return WORKLOAD_PRESETS.find((p) => p.id === presetId) || WORKLOAD_PRESETS[0];
}

/**
 * Solar PV capacity factor with thermal derating above 25 C.
 */
export function solarCapacityFactor(shortwaveWm2, tempC = 20) {
  const irr = Math.max(0, Number(shortwaveWm2) || 0);
  const temp = Number.isFinite(Number(tempC)) ? Number(tempC) : 20;
  const thermalFactor = Math.max(0.75, 1 - 0.004 * Math.max(0, temp - 25));
  return Math.min(1, (irr / 850) * thermalFactor);
}

/**
 * Cubic 100m wind turbine power curve (cut-in 3 m/s, rated 12 m/s, cut-out 25 m/s).
 */
export function windCapacityFactor(windKmh) {
  const vMs = Math.max(0, Number(windKmh) || 0) / 3.6;
  if (vMs < 3.0 || vMs > 25.0) return 0;
  if (vMs >= 12.0) return 1.0;
  const norm = (vMs - 3.0) / 9.0;
  return norm * norm * norm;
}

/**
 * Convert Open-Meteo hourly arrays into physics-grounded hourly grid carbon intensity series.
 */
export function computeHourlySeries(region, hourlyData) {
  const times = Array.isArray(hourlyData?.time) ? hourlyData.time : [];
  const solar = Array.isArray(hourlyData?.shortwave_radiation) ? hourlyData.shortwave_radiation : [];
  const wind = Array.isArray(hourlyData?.wind_speed_100m) ? hourlyData.wind_speed_100m : [];
  const temps = Array.isArray(hourlyData?.temperature_2m) ? hourlyData.temperature_2m : [];

  const series = [];
  const lifecycleCleanGco2 = 18;
  for (let i = 0; i < times.length; i += 1) {
    const cfSolar = solarCapacityFactor(solar[i], temps[i]);
    const cfWind = windCapacityFactor(wind[i]);
    const solarShare = region.solarCapacityShare * cfSolar;
    const windShare = region.windCapacityShare * cfWind;
    const cleanShare = Math.min(0.985, region.baseZeroCarbonShare + solarShare + windShare);
    const gco2PerKwh = Math.round((1 - cleanShare) * region.marginalFossilGco2 + cleanShare * lifecycleCleanGco2);
    series.push({
      hourOffset: i,
      timeUtc: times[i],
      shortwaveWm2: Math.round((Number(solar[i]) || 0) * 10) / 10,
      windKmh100m: Math.round((Number(wind[i]) || 0) * 10) / 10,
      tempC: Math.round((Number(temps[i]) || 0) * 10) / 10,
      solarCfPct: Math.round(cfSolar * 1000) / 10,
      windCfPct: Math.round(cfWind * 1000) / 10,
      cleanEnergyPct: Math.round(cleanShare * 1000) / 10,
      gco2PerKwh,
    });
  }
  return series;
}

/**
 * Exact O(N) sliding-window optimizer for cleanest contiguous execution window within deadline.
 */
export function findOptimalWindow(series, durationHours, deadlineHours = 48) {
  if (!Array.isArray(series) || series.length === 0) {
    throw new Error("Empty hourly forecast series.");
  }
  const dur = Math.max(1, Math.min(Math.floor(Number(durationHours) || 1), series.length));
  const horizon = Math.max(dur, Math.min(Math.floor(Number(deadlineHours) || series.length), series.length));

  const prefix = new Array(horizon + 1).fill(0);
  const cleanPrefix = new Array(horizon + 1).fill(0);
  for (let i = 0; i < horizon; i += 1) {
    prefix[i + 1] = prefix[i] + series[i].gco2PerKwh;
    cleanPrefix[i + 1] = cleanPrefix[i] + series[i].cleanEnergyPct;
  }

  let bestStart = 0;
  let bestSum = Infinity;
  let worstStart = 0;
  let worstSum = -Infinity;

  for (let s = 0; s <= horizon - dur; s += 1) {
    const windowSum = prefix[s + dur] - prefix[s];
    if (windowSum < bestSum) {
      bestSum = windowSum;
      bestStart = s;
    }
    if (windowSum > worstSum) {
      worstSum = windowSum;
      worstStart = s;
    }
  }

  const immediateAvg = Math.round((prefix[dur] - prefix[0]) / dur);
  const bestAvg = Math.round(bestSum / dur);
  const worstAvg = Math.round(worstSum / dur);
  const bestCleanPct = Math.round(((cleanPrefix[bestStart + dur] - cleanPrefix[bestStart]) / dur) * 10) / 10;
  const reductionVsImmediatePct =
    immediateAvg > 0 ? Math.round(((immediateAvg - bestAvg) / immediateAvg) * 1000) / 10 : 0;

  return {
    durationHours: dur,
    deadlineHours: horizon,
    immediateStartUtc: series[0].timeUtc,
    immediateAvgGco2: immediateAvg,
    bestStartOffsetHours: bestStart,
    bestStartUtc: series[bestStart].timeUtc,
    bestEndUtc: series[Math.min(bestStart + dur - 1, series.length - 1)].timeUtc,
    bestAvgGco2: bestAvg,
    bestCleanEnergyPct: bestCleanPct,
    worstStartOffsetHours: worstStart,
    worstAvgGco2: worstAvg,
    reductionVsImmediatePct,
  };
}

/**
 * Evaluate workload cost, energy, Scope 2 emissions, and exact 2D Pareto frontier across regions.
 */
export function evaluateWorkloadAcrossRegions(workload, regionForecasts) {
  const itPowerKw = Math.max(0.05, Number(workload.itPowerKw) || 1.0);
  const baseHourlyUsd = Math.max(0.1, Number(workload.baseHourlyUsd) || 10.0);
  const durationHours = Math.max(1, Math.min(24, Math.floor(Number(workload.durationHours) || 4)));
  const deadlineHours = Math.max(durationHours, Math.min(48, Math.floor(Number(workload.deadlineHours) || 24)));

  const rows = regionForecasts.map((rf) => {
    const region = rf.region || getRegionById(rf.regionId);
    const win = findOptimalWindow(rf.series, durationHours, deadlineHours);
    const totalEnergyKwh = Math.round(itPowerKw * region.pue * durationHours * 100) / 100;
    const immediateKgCo2e = Math.round((totalEnergyKwh * win.immediateAvgGco2) / 10) / 100;
    const optimalKgCo2e = Math.round((totalEnergyKwh * win.bestAvgGco2) / 10) / 100;
    const savedKgCo2e = Math.round((immediateKgCo2e - optimalKgCo2e) * 100) / 100;

    const rawCostUsd = baseHourlyUsd * region.computePriceIndex * durationHours;
    const flexDiscount = win.bestStartOffsetHours >= 2 ? region.offPeakDiscount : 0;
    const totalCostUsd = Math.round(rawCostUsd * (1 - flexDiscount) * 100) / 100;
    const immediateCostUsd = Math.round(rawCostUsd * 100) / 100;

    return {
      regionId: region.id,
      regionName: region.name,
      country: region.country,
      gridOperator: region.gridOperator,
      pue: region.pue,
      totalEnergyKwh,
      immediateAvgGco2: win.immediateAvgGco2,
      bestAvgGco2: win.bestAvgGco2,
      bestCleanEnergyPct: win.bestCleanEnergyPct,
      bestStartOffsetHours: win.bestStartOffsetHours,
      bestStartUtc: win.bestStartUtc,
      bestEndUtc: win.bestEndUtc,
      reductionVsImmediatePct: win.reductionVsImmediatePct,
      immediateKgCo2e,
      optimalKgCo2e,
      savedKgCo2e,
      immediateCostUsd,
      totalCostUsd,
      flexDiscountPct: Math.round(flexDiscount * 100),
      isParetoOptimal: false,
    };
  });

  // Compute exact 2D Pareto frontier (minimize totalCostUsd AND optimalKgCo2e)
  for (let i = 0; i < rows.length; i += 1) {
    let dominated = false;
    for (let j = 0; j < rows.length; j += 1) {
      if (i === j) continue;
      const leCost = rows[j].totalCostUsd <= rows[i].totalCostUsd;
      const leCo2 = rows[j].optimalKgCo2e <= rows[i].optimalKgCo2e;
      const strict =
        rows[j].totalCostUsd < rows[i].totalCostUsd || rows[j].optimalKgCo2e < rows[i].optimalKgCo2e;
      if (leCost && leCo2 && strict) {
        dominated = true;
        break;
      }
    }
    rows[i].isParetoOptimal = !dominated;
  }

  // Sort by carbon ascending, then cost ascending
  rows.sort((a, b) => a.optimalKgCo2e - b.optimalKgCo2e || a.totalCostUsd - b.totalCostUsd);
  return rows;
}

/**
 * Enforce deny-by-default sly_data boundary before contacting external peer origin.
 */
export function sanitizePeerRequest(rawWorkload) {
  const allowedKeys = ["regionIds", "regionId", "durationHours", "deadlineHours"];
  const outbound = {};
  const redactedFields = [];

  for (const [k, v] of Object.entries(rawWorkload || {})) {
    if (allowedKeys.includes(k)) {
      outbound[k] = v;
    } else if (v !== undefined && v !== null && String(v).trim() !== "") {
      redactedFields.push(k);
    }
  }

  return {
    outbound,
    redactedFields: redactedFields.sort(),
    policy: "deny-by-default sly_data (MVP Profile 0.3 Sec 5)",
  };
}

/**
 * Deterministic canonical JSON string (recursively sorted keys) for SHA-256 sealing.
 */
export function canonicalJson(value) {
  if (value === null || typeof value !== "object") {
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) {
    return "[" + value.map((v) => canonicalJson(v)).join(",") + "]";
  }
  const keys = Object.keys(value).sort();
  return "{" + keys.map((k) => JSON.stringify(k) + ":" + canonicalJson(value[k])).join(",") + "}";
}

/**
 * Compute hex SHA-256 digest via Web Crypto API (works in browsers & Node 20+).
 */
export async function computeSha256Hex(inputString) {
  const bytes = new TextEncoder().encode(inputString);
  const digest = await globalThis.crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

/**
 * Issue a verifiable Scope 2 Carbon Seal over a live forecast snapshot + optimal window.
 */
export async function issueCarbonSeal({ region, windowSummary, forecastTimestampUtc, sourceUrl }) {
  const payload = {
    methodology: METHODOLOGY_VERSION,
    issuedAtUtc: forecastTimestampUtc || new Date().toISOString().slice(0, 19) + "Z",
    source: sourceUrl || "https://api.open-meteo.com/v1/forecast",
    regionId: region.id,
    coordinates: { lat: region.lat, lon: region.lon },
    gridOperator: region.gridOperator,
    pue: region.pue,
    durationHours: windowSummary.durationHours,
    deadlineHours: windowSummary.deadlineHours,
    bestStartUtc: windowSummary.bestStartUtc,
    bestEndUtc: windowSummary.bestEndUtc,
    bestAvgGco2PerKwh: windowSummary.bestAvgGco2,
    immediateAvgGco2PerKwh: windowSummary.immediateAvgGco2,
    reductionVsImmediatePct: windowSummary.reductionVsImmediatePct,
    bestCleanEnergyPct: windowSummary.bestCleanEnergyPct,
  };
  const canonical = canonicalJson(payload);
  const sha256 = await computeSha256Hex(canonical);
  return {
    sealId: `CPSEAL-${sha256.slice(0, 12).toUpperCase()}`,
    algorithm: "SHA-256",
    sha256,
    canonicalPayload: canonical,
    payload,
  };
}

/**
 * Verify a Carbon Seal independently in any browser or Node process.
 */
export async function verifyCarbonSeal(seal) {
  if (!seal || typeof seal !== "object" || !seal.payload || !seal.sha256) {
    return { valid: false, reason: "Missing seal payload or sha256 digest." };
  }
  const expected = await computeSha256Hex(canonicalJson(seal.payload));
  const valid = expected === seal.sha256;
  return {
    valid,
    expectedSha256: expected,
    providedSha256: seal.sha256,
    reason: valid ? "Digest matches canonical Scope 2 payload." : "Tampering detected: digest mismatch.",
  };
}
