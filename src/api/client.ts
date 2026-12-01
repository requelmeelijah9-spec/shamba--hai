import {
  AgronomyAdvisory,
  ChainVerificationReport,
  FieldObservation,
  Plot,
  UserProfile,
} from '../types';

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

async function requestJson<T>(
  path: string,
  options: RequestInit = {},
  token?: string | null
): Promise<T> {
  const headers = new Headers(options.headers);
  if (!headers.has('Content-Type') && options.body) {
    headers.set('Content-Type', 'application/json');
  }
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  const res = await fetch(path, {
    ...options,
    headers,
  });

  let payload: Record<string, unknown> = {};
  try {
    payload = (await res.json()) as Record<string, unknown>;
  } catch {
    payload = {};
  }

  if (!res.ok) {
    const msg = typeof payload.error === 'string' ? payload.error : `Request failed (${res.status})`;
    throw new ApiError(res.status, msg);
  }

  return payload as T;
}

export function registerAccount(data: {
  full_name: string;
  identifier: string;
  region: string;
  password: string;
}) {
  return requestJson<{ token: string; user: UserProfile }>('/api/auth/register', {
    method: 'POST',
    body: JSON.stringify(data),
  });
}

export function loginAccount(data: { identifier: string; password: string }) {
  return requestJson<{ token: string; user: UserProfile }>('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify(data),
  });
}

export function fetchPlots(token: string) {
  return requestJson<{ plots: Plot[] }>('/api/plots', { method: 'GET' }, token);
}

export function createPlot(
  token: string,
  data: {
    name: string;
    crop_type: string;
    soil_type: string;
    acreage: number;
    region: string;
    planting_date: string;
  }
) {
  return requestJson<{ plot: Plot }>(
    '/api/plots',
    {
      method: 'POST',
      body: JSON.stringify(data),
    },
    token
  );
}

export function fetchObservations(token: string, plotId: number) {
  return requestJson<{ observations: FieldObservation[] }>(
    `/api/plots/${plotId}/observations`,
    { method: 'GET' },
    token
  );
}

export function createObservation(
  token: string,
  plotId: number,
  data: {
    growth_stage: string;
    soil_moisture_pct: number;
    rainfall_mm: number;
    input_applied: string;
    notes: string;
    latitude: number | null;
    longitude: number | null;
    image_base64: string;
  }
) {
  return requestJson<{ observation: FieldObservation }>(
    `/api/plots/${plotId}/observations`,
    {
      method: 'POST',
      body: JSON.stringify(data),
    },
    token
  );
}

export function verifyPlotChain(token: string, plotId: number) {
  return requestJson<ChainVerificationReport>(
    `/api/plots/${plotId}/verify-chain`,
    { method: 'GET' },
    token
  );
}

export function fetchAdvisories(token: string, plotId: number) {
  return requestJson<{ advisories: AgronomyAdvisory[] }>(
    `/api/plots/${plotId}/advisories`,
    { method: 'GET' },
    token
  );
}

export function requestAdvisory(
  token: string,
  plotId: number,
  data: {
    question: string;
    image_base64?: string;
    image_mime?: string;
  }
) {
  return requestJson<{ advisory: AgronomyAdvisory }>(
    `/api/plots/${plotId}/advisory`,
    {
      method: 'POST',
      body: JSON.stringify(data),
    },
    token
  );
}
