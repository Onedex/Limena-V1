import React from 'react';
import { CheckCircle2, ShieldAlert } from 'lucide-react';
import {
  KARYA_WORKFLOW_STAGES,
  mapRequestStatusToWorkflowStage,
  type ServiceContractClauses,
} from '../../lib/karyaDomain';

export function KaryaWorkflowStepper({ status }: { status: string }) {
  const currentStage = mapRequestStatusToWorkflowStage(status);
  const currentOrder =
    KARYA_WORKFLOW_STAGES.find((s) => s.id === currentStage)?.order ?? 1;

  return (
    <ol
      aria-label="Tahapan alur layanan Limena Karya"
      className="grid grid-cols-2 sm:grid-cols-4 gap-px bg-[#D8D2C8] border border-[#D8D2C8]"
    >
      {KARYA_WORKFLOW_STAGES.map((step) => {
        const isDone =
          step.order < currentOrder || status === 'COMPLETED';
        const isActive = step.order === currentOrder && status !== 'COMPLETED';
        return (
          <li
            key={step.id}
            className={`px-3 py-2 text-[10px] font-medium transition-colors ${
              isDone
                ? 'bg-[#1E4D3B]/10 text-[#1E4D3B]'
                : isActive
                  ? 'bg-[#141414] text-[#F7F5F0]'
                  : 'bg-[#FFFFFF] text-[#5C5855]'
            }`}
          >
            <div className="flex items-center gap-1.5 min-w-0">
              {isDone && <CheckCircle2 className="h-3 w-3 shrink-0" />}
              <span className="font-mono shrink-0">{step.order}.</span>
              <span className="truncate">{step.label}</span>
            </div>
          </li>
        );
      })}
    </ol>
  );
}

export function DigitalContractViewer({
  contract,
}: {
  contract: {
    code: string;
    title: string;
    isGhostwriting?: boolean;
    copyrightTransferAgreed?: boolean;
    customerSignedName?: string | null;
    customerSignedAt?: string | null;
    contractClauses?: ServiceContractClauses | null;
    termsSummary?: string;
  };
}) {
  const clauses = contract.contractClauses;
  const standardSections = clauses
    ? [
        { label: '1. Lingkup Pekerjaan', text: clauses.scope },
        { label: '2. Hak dan Kewajiban', text: clauses.rightsAndObligations },
        { label: '3. Timeline Pengerjaan', text: clauses.timeline },
        { label: '4. Biaya Layanan', text: clauses.fees },
        { label: '5. Ketentuan Pembayaran', text: clauses.paymentTerms },
        { label: '6. Ketentuan Revisi', text: clauses.revisionTerms },
        { label: '7. Kerahasiaan', text: clauses.confidentiality },
        { label: '8. Pengakhiran Kontrak', text: clauses.termination },
      ]
    : [{ label: 'Ringkasan Ketentuan', text: contract.termsSummary || '-' }];

  const gw = clauses?.ghostwriting;

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-px bg-[#D8D2C8] border border-[#D8D2C8]">
        {standardSections.map((sec) => (
          <div key={sec.label} className="bg-[#FFFFFF] p-4 space-y-1.5">
            <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.1em] text-[#141414]">
              {sec.label}
            </p>
            <p className="text-xs text-[#5C5855] leading-relaxed whitespace-pre-line">
              {sec.text}
            </p>
          </div>
        ))}
      </div>

      {contract.isGhostwriting && gw && (
        <div className="border border-[#141414] border-t-2 border-t-[#6B1D2A] bg-[#F7F5F0] p-5 space-y-3">
          <div className="flex items-start gap-2.5 text-[#141414]">
            <ShieldAlert className="h-4 w-4 text-[#6B1D2A] shrink-0 mt-0.5" />
            <div>
              <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.12em] text-[#6B1D2A]">
                Klausul Wajib Khusus Ghostwriting
              </p>
              <p className="text-xs text-[#5C5855] mt-0.5">
                Hak cipta tidak otomatis berpindah tanpa kesepakatan tertulis
                yang disetujui oleh kedua belah pihak.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-px bg-[#D8D2C8] border border-[#D8D2C8]">
            {[
              { label: 'Hak Cipta', text: gw.copyrightHolder },
              { label: 'Kepemilikan Naskah', text: gw.manuscriptOwnership },
              { label: 'Kredit / Nama Penulis', text: gw.authorCredit },
              { label: 'Kerahasiaan (NDA)', text: gw.confidentialityDetail },
              { label: 'Penggunaan Materi Pelanggan', text: gw.clientMaterialUsage },
              { label: 'Batas Revisi', text: gw.revisionLimit },
              { label: 'Jadwal Pembayaran', text: gw.paymentSchedule },
              { label: 'Pengakhiran Kerja Sama', text: gw.terminationTerms },
            ].map((item) => (
              <div key={item.label} className="bg-[#FFFFFF] p-3 space-y-1">
                <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.08em] text-[#141414]">
                  {item.label}
                </p>
                <p className="text-xs text-[#5C5855] leading-relaxed whitespace-pre-line">
                  {item.text}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}

      {contract.customerSignedName && (
        <div className="border border-[#1E4D3B]/40 bg-[#1E4D3B]/5 p-3.5 text-xs text-[#1E4D3B]">
          Ditandatangani secara digital oleh{' '}
          <strong>{contract.customerSignedName}</strong>
          {contract.customerSignedAt
            ? ` pada ${new Date(contract.customerSignedAt).toLocaleString('id-ID')}`
            : ''}
          {contract.isGhostwriting
            ? contract.copyrightTransferAgreed
              ? ' · Kesepakatan hak cipta tertulis: Disetujui.'
              : ' · Menunggu kesepakatan hak cipta tertulis.'
            : ''}
        </div>
      )}
    </div>
  );
}
