import { apiClient } from './client.ts';
import type { Schema } from '../contracts/api.generated.ts';

/** P08 client-side deadline budget for recommendation calls before REST fallback. */
export const AI_RECOMMENDATION_TIMEOUT_MS = 800;

export type AiEventType = 'view' | 'watch';
export type EventAccepted = Schema<'EventAccepted'>;
export type RecommendationItem = Schema<'RecommendationItem'>;
export type ForMeRecommendationResponse = Schema<'ForMeRecommendationResponse'>;
export type SimilarRecommendationResponse = Schema<'SimilarRecommendationResponse'>;
export type FraudCaseStatus = Schema<'FraudCaseStatus'>;
export type FraudCaseStats = Schema<'FraudCaseStats'>;

export interface FraudCaseSummary extends Schema<'FraudCaseSummary'> {
  reasons?: string[];
  flaggedAt?: string;
  reviewedAt?: string | null;
}

export interface FraudCaseDetail extends Schema<'FraudCaseDetail'> {
  flaggedAt?: string;
  threshold?: number | null;
  mode?: 'rules' | 'model' | null;
}

export interface FraudCasePage {
  items: FraudCaseSummary[];
  page: number;
  pageSize: number;
  total: number;
}

export interface FraudCaseListParams {
  status?: FraudCaseStatus;
  page?: number;
  pageSize?: number;
}

export interface TrackAiEventInput {
  auctionId: string;
  type: AiEventType;
  occurredAt: string;
}

export interface ReviewFraudCaseInput {
  status: 'CONFIRMED' | 'DISMISSED';
  note: string;
}

export const aiApi = {
  /**
   * Fetch personalized auction recommendations for the authenticated USER.
   * Calls GET /api/recommendations/for-me with an 800 ms deadline (P08).
   */
  async getForMeRecommendations(
    limit = 4,
    signal?: AbortSignal
  ): Promise<ForMeRecommendationResponse> {
    const res = await apiClient.get<ForMeRecommendationResponse>(
      '/api/recommendations/for-me',
      {
        params: { limit },
        timeout: AI_RECOMMENDATION_TIMEOUT_MS,
        signal,
      }
    );
    return res.data;
  },

  /**
   * Fetch similar auctions for a given source auction (USER role).
   * Calls GET /api/auctions/{id}/similar with an 800 ms deadline (P08).
   */
  async getSimilarAuctions(
    auctionId: string,
    limit = 4,
    signal?: AbortSignal
  ): Promise<SimilarRecommendationResponse> {
    const res = await apiClient.get<SimilarRecommendationResponse>(
      `/api/auctions/${encodeURIComponent(auctionId)}/similar`,
      {
        params: { limit },
        timeout: AI_RECOMMENDATION_TIMEOUT_MS,
        signal,
      }
    );
    return res.data;
  },

  /**
   * Record a USER interaction event (`view` or `watch`) with Idempotency-Key.
   * Calls POST /api/events.
   */
  async trackEvent(
    payload: TrackAiEventInput,
    idempotencyKey: string
  ): Promise<EventAccepted> {
    const res = await apiClient.post<EventAccepted>('/api/events', payload, {
      headers: {
        'Idempotency-Key': idempotencyKey,
      },
    });
    return res.data;
  },

  /**
   * Admin: list fraud cases with pagination and optional status filter.
   * Calls GET /api/admin/fraud/cases.
   */
  async getAdminFraudCases(
    params?: FraudCaseListParams
  ): Promise<FraudCasePage> {
    const res = await apiClient.get<FraudCasePage>('/api/admin/fraud/cases', {
      params,
    });
    return res.data;
  },

  /**
   * Admin: aggregate fraud case counts ({ pending, confirmed, dismissed }).
   * Calls GET /api/admin/fraud/cases/stats.
   */
  async getAdminFraudStats(): Promise<FraudCaseStats> {
    const res = await apiClient.get<FraudCaseStats>(
      '/api/admin/fraud/cases/stats'
    );
    return res.data;
  },

  /**
   * Admin: fetch detailed fraud case with features, SHAP reasons, threshold & review info.
   * Calls GET /api/admin/fraud/cases/{id}.
   */
  async getAdminFraudCaseDetail(caseId: string): Promise<FraudCaseDetail> {
    const res = await apiClient.get<FraudCaseDetail>(
      `/api/admin/fraud/cases/${encodeURIComponent(caseId)}`
    );
    return res.data;
  },

  /**
   * Admin: atomically review a PENDING fraud case as CONFIRMED or DISMISSED.
   * Calls PATCH /api/admin/fraud/cases/{id}.
   */
  async reviewAdminFraudCase(
    caseId: string,
    body: ReviewFraudCaseInput
  ): Promise<FraudCaseDetail> {
    const res = await apiClient.patch<FraudCaseDetail>(
      `/api/admin/fraud/cases/${encodeURIComponent(caseId)}`,
      body
    );
    return res.data;
  },
};
