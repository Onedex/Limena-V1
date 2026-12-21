export type ManuscriptGrade = 'A' | 'B' | 'C' | 'D';

export type ManuscriptStatus =
  | 'SUBMITTED'
  | 'IN_REVIEW'
  | 'GRADED_A'
  | 'GRADED_B_OFFERED'
  | 'GRADED_B_ACCEPTED'
  | 'GRADED_B_DECLINED'
  | 'REVISION_REQUESTED'
  | 'REJECTED'
  | 'PUBLISHED';

export type AuthorConsentStatus = 'NONE' | 'PENDING' | 'ACCEPTED' | 'DECLINED';

export type ServiceRequestStatus =
  | 'REQUESTED'
  | 'UNDER_REVIEW'
  | 'QUOTED'
  | 'QUOTATION_APPROVED'
  | 'QUOTATION_REJECTED'
  | 'CONTRACTED'
  | 'INVOICED'
  | 'PAID'
  | 'IN_PROGRESS'
  | 'COMPLETED';

export type ProductionStage =
  | 'EDITING'
  | 'LAYOUT_TYPESETTING'
  | 'COVER_DESIGN'
  | 'ISBN_ADMIN'
  | 'PRINTING'
  | 'DISTRIBUTION_READY';

export const PRODUCTION_STAGES: readonly ProductionStage[] = [
  'EDITING',
  'LAYOUT_TYPESETTING',
  'COVER_DESIGN',
  'ISBN_ADMIN',
  'PRINTING',
  'DISTRIBUTION_READY',
];

const PRODUCTION_PROGRESS_MAP: Record<ProductionStage, number> = {
  EDITING: 15,
  LAYOUT_TYPESETTING: 35,
  COVER_DESIGN: 55,
  ISBN_ADMIN: 75,
  PRINTING: 90,
  DISTRIBUTION_READY: 100,
};

export function evaluateManuscriptTransition(grade: ManuscriptGrade): {
  status: ManuscriptStatus;
  authorConsentStatus: AuthorConsentStatus;
  autoCreateKaryaOrder: boolean;
} {
  switch (grade) {
    case 'A':
      return {
        status: 'GRADED_A',
        authorConsentStatus: 'NONE',
        autoCreateKaryaOrder: false,
      };
    case 'B':
      return {
        status: 'GRADED_B_OFFERED',
        authorConsentStatus: 'PENDING',
        // Grade B NEVER automatically converts into a paid Limena Karya customer.
        autoCreateKaryaOrder: false,
      };
    case 'C':
      return {
        status: 'REVISION_REQUESTED',
        authorConsentStatus: 'NONE',
        autoCreateKaryaOrder: false,
      };
    case 'D':
      return {
        status: 'REJECTED',
        authorConsentStatus: 'NONE',
        autoCreateKaryaOrder: false,
      };
  }
}

export function resolveGradeBConsent(
  currentStatus: string,
  currentConsent: string,
  decision: 'ACCEPT' | 'DECLINE',
): {
  allowed: boolean;
  nextStatus: string;
  nextConsent: AuthorConsentStatus;
  shouldCreateKaryaRequest: boolean;
  reason?: string;
} {
  const isOffered =
    currentStatus === 'GRADED_B_OFFERED' ||
    currentStatus === 'OFFERED_LIMENA_KARYA';
  if (!isOffered || currentConsent !== 'PENDING') {
    return {
      allowed: false,
      nextStatus: currentStatus,
      nextConsent: currentConsent as AuthorConsentStatus,
      shouldCreateKaryaRequest: false,
      reason: 'Naskah tidak berada pada status penawaran Grade B yang menunggu persetujuan.',
    };
  }

  if (decision === 'ACCEPT') {
    return {
      allowed: true,
      nextStatus:
        currentStatus === 'OFFERED_LIMENA_KARYA'
          ? 'CONTRACT_PROCESS'
          : 'GRADED_B_ACCEPTED',
      nextConsent: 'ACCEPTED',
      shouldCreateKaryaRequest: true,
    };
  }

  return {
    allowed: true,
    nextStatus:
      currentStatus === 'OFFERED_LIMENA_KARYA'
        ? 'REJECTED'
        : 'GRADED_B_DECLINED',
    nextConsent: 'DECLINED',
    shouldCreateKaryaRequest: false,
  };
}

export function canStartKaryaProduction(
  requestStatus: string,
  invoiceStatus: string | null | undefined,
): boolean {
  return requestStatus === 'PAID' || invoiceStatus === 'PAID';
}

export function getNextServiceRequestStatusOnAction(
  currentStatus: ServiceRequestStatus,
  action:
    | 'START_REVIEW'
    | 'SEND_QUOTATION'
    | 'APPROVE_QUOTATION'
    | 'REJECT_QUOTATION'
    | 'ISSUE_CONTRACT_AND_INVOICE'
    | 'VERIFY_PAYMENT'
    | 'START_WORK'
    | 'COMPLETE_WORK',
): { valid: boolean; nextStatus?: ServiceRequestStatus; error?: string } {
  const transitions: Record<
    string,
    { expected: ServiceRequestStatus[]; next: ServiceRequestStatus }
  > = {
    START_REVIEW: { expected: ['REQUESTED'], next: 'UNDER_REVIEW' },
    SEND_QUOTATION: {
      expected: ['REQUESTED', 'UNDER_REVIEW'],
      next: 'QUOTED',
    },
    APPROVE_QUOTATION: {
      expected: ['QUOTED'],
      next: 'QUOTATION_APPROVED',
    },
    REJECT_QUOTATION: {
      expected: ['QUOTED'],
      next: 'QUOTATION_REJECTED',
    },
    ISSUE_CONTRACT_AND_INVOICE: {
      expected: ['QUOTATION_APPROVED'],
      next: 'INVOICED',
    },
    VERIFY_PAYMENT: {
      expected: ['INVOICED', 'CONTRACTED'],
      next: 'PAID',
    },
    START_WORK: {
      expected: ['PAID'],
      next: 'IN_PROGRESS',
    },
    COMPLETE_WORK: {
      expected: ['IN_PROGRESS'],
      next: 'COMPLETED',
    },
  };

  const rule = transitions[action];
  if (!rule) {
    return { valid: false, error: 'Aksi tidak dikenali.' };
  }
  if (!rule.expected.includes(currentStatus)) {
    return {
      valid: false,
      error: `Transisi tidak diizinkan dari status ${currentStatus}.`,
    };
  }
  return { valid: true, nextStatus: rule.next };
}

export function getProductionProgress(stage: ProductionStage): number {
  return PRODUCTION_PROGRESS_MAP[stage] ?? 15;
}

export function calculateOrderSubtotal(
  items: Array<{ unitPriceIdr: number; quantity: number }>,
): number {
  return items.reduce((sum, item) => {
    const qty = Math.max(0, Math.floor(item.quantity));
    const price = Math.max(0, Math.floor(item.unitPriceIdr));
    return sum + qty * price;
  }, 0);
}

export function calculateRoyaltyAmount(
  grossRevenueIdr: number,
  royaltyPct: number,
): number {
  if (grossRevenueIdr <= 0 || royaltyPct <= 0) return 0;
  return Math.round((grossRevenueIdr * royaltyPct) / 100);
}

export function formatIdr(amount: number): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(amount);
}
