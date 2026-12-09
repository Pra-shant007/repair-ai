export class ApiError extends Error {
  constructor(message: string, public readonly status: number) {
    super(message);
  }
}

export type User = { id: string; fullName: string; email: string };
export type RepairSession = {
  _id: string;
  scenarioId: string;
  deviceName: string;
  deviceType: string;
  status: 'in_progress' | 'completed' | 'failed';
  currentStep: number;
  totalSteps: number;
  updatedAt: string;
  steps: { stepIndex: number; stepTitle: string; safetyRisk: 'safe' | 'medium' | 'high'; isCompleted: boolean }[];
};

export async function api<T>(path: string, method = 'GET', body?: object, signal?: AbortSignal): Promise<T> {
  const response = await fetch('/api' + path, {
    method,
    signal,
    ...(body && { body: JSON.stringify(body), headers: { 'Content-Type': 'application/json' } }),
  });
  if (response.status === 204) return undefined as T;
  const data = await response.json().catch(() => null);
  if (!response.ok) {
    throw new ApiError(data?.message || 'The repair service is unavailable. Try again shortly.', response.status);
  }
  return data as T;
}

export function errorMessage(error: unknown) {
  return error instanceof ApiError ? error.message : 'Connection failed. Please try again.';
}
