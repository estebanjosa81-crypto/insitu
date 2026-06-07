import { httpClient } from '../../core/HttpClient';

export interface AiModel {
  id: number;
  provider_id: number;
  model_id: string;
  es_activo: boolean;
}

export interface AiProvider {
  id: number;
  nombre: string;
  descripcion?: string | null;
  requiere_url: boolean;
  es_activo: boolean;
  modelos: AiModel[];
}

export interface AiKey {
  id: number;
  user_id?: number;
  provider_id: number;
  model_id: number | null;
  base_url?: string | null;
  es_activa: boolean;
  es_default: boolean;
  fecha_creacion?: string | null;
  fecha_actualizacion?: string | null;
  provider?: AiProvider;
  model?: AiModel;
}

export interface CreateAiKeyPayload {
  provider_id: number;
  model_id?: number | null;
  api_key: string;
  base_url?: string | null;
}

export interface UpdateAiKeyPayload {
  model_id?: number | null;
  api_key?: string;
  base_url?: string | null;
  es_activa?: boolean;
}

export interface ValidateKeyResult {
  success: boolean;
  message: string;
  latency_ms?: number;
}

function mapProvider(raw: any): AiProvider {
  return {
    id: raw.id,
    nombre: raw.nombre,
    descripcion: raw.descripcion ?? null,
    requiere_url: raw.requiere_url ?? false,
    es_activo: raw.es_activo ?? true,
    modelos: (raw.ai_model ?? raw.modelos ?? []).map((m: any): AiModel => ({
      id: m.id,
      provider_id: m.provider_id ?? raw.id,
      model_id: m.model_id,
      es_activo: m.es_activo ?? true,
    })),
  };
}

function mapKey(raw: any): AiKey {
  return {
    id: raw.id,
    user_id: raw.user_id,
    provider_id: raw.provider_id,
    model_id: raw.model_id ?? null,
    base_url: raw.base_url ?? null,
    es_activa: raw.es_activa ?? true,
    es_default: raw.es_default ?? false,
    fecha_creacion: raw.fecha_creacion ?? null,
    fecha_actualizacion: raw.fecha_actualizacion ?? null,
    provider: raw.ai_provider ? mapProvider(raw.ai_provider) : undefined,
    model: raw.ai_model
      ? { id: raw.ai_model.id, provider_id: raw.provider_id, model_id: raw.ai_model.model_id, es_activo: raw.ai_model.es_activo ?? true }
      : undefined,
  };
}

export const aiService = {
  listProviders: async (): Promise<AiProvider[]> => {
    const response = await httpClient.get<any>('/ai/providers');
    const arr = Array.isArray(response) ? response : (Array.isArray(response?.data) ? response.data : []);
    return arr.map(mapProvider);
  },

  listKeys: async (): Promise<AiKey[]> => {
    const response = await httpClient.get<any>('/ai/keys');
    const arr = Array.isArray(response) ? response : (Array.isArray(response?.data) ? response.data : []);
    return arr.map(mapKey);
  },

  createKey: async (payload: CreateAiKeyPayload): Promise<AiKey> => {
    const response = await httpClient.post<any>('/ai/keys', payload);
    return mapKey(response?.data ?? response);
  },

  updateKey: async (id: number, payload: UpdateAiKeyPayload): Promise<AiKey> => {
    const response = await httpClient.put<any>(`/ai/keys/${id}`, payload);
    return mapKey(response?.data ?? response);
  },

  deleteKey: async (id: number): Promise<void> => {
    await httpClient.delete(`/ai/keys/${id}`);
  },

  setDefault: async (id: number): Promise<void> => {
    await httpClient.patch(`/ai/keys/${id}/default`, {});
  },

  validateKey: async (id: number): Promise<ValidateKeyResult> => {
    const response = await httpClient.post<any>(`/ai/keys/${id}/validate`, {});
    const data = response?.data ?? response;
    return {
      success: data?.ok ?? data?.success ?? false,
      message: data?.message ?? '',
      latency_ms: data?.latency_ms,
    };
  },
};

export default aiService;
