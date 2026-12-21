import React, { useEffect, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { SlidersHorizontal } from 'lucide-react';
import { authFetch } from '../../lib/firebase';
import {
  validateGradeThresholds,
  type GradeThresholds,
} from '../../lib/editorialDomain';
import { Button } from '../ui/button';
import { Input, Label } from '../ui/primitives';

export function EditorialThresholdsCard({
  thresholds,
  canManage,
}: {
  thresholds: GradeThresholds;
  canManage: boolean;
}) {
  const queryClient = useQueryClient();
  const [expanded, setExpanded] = useState(false);
  const [minA, setMinA] = useState(String(thresholds.minA));
  const [minB, setMinB] = useState(String(thresholds.minB));
  const [minC, setMinC] = useState(String(thresholds.minC));

  useEffect(() => {
    setMinA(String(thresholds.minA));
    setMinB(String(thresholds.minB));
    setMinC(String(thresholds.minC));
  }, [thresholds.minA, thresholds.minB, thresholds.minC]);

  const saveMutation = useMutation({
    mutationFn: async () => {
      const payload = {
        minA: Number(minA),
        minB: Number(minB),
        minC: Number(minC),
      };
      const check = validateGradeThresholds(payload);
      if (!check.valid) {
        throw new Error(check.error || 'Ambang batas tidak valid.');
      }
      const res = await authFetch('/api/admin/editorial/thresholds', {
        method: 'PUT',
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || 'Gagal menyimpan ambang batas grade.');
      }
      return data;
    },
    onSuccess: () => {
      toast.success('Ambang batas grade kurasi berhasil diperbarui.');
      setExpanded(false);
      queryClient.invalidateQueries({ queryKey: ['admin-editorial'] });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  return (
    <div className="rounded-none border border-[#D8D2C8] bg-[#FFFFFF] p-4 sm:p-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-[#141414]">
            <SlidersHorizontal className="h-4 w-4 text-[#6B1D2A]" />
            <h3 className="text-sm font-semibold">
              Ambang Batas Skor Evaluasi Internal
            </h3>
          </div>
          <p className="text-xs text-[#5C5855] tabular-nums font-mono">
            Scouting Pustaka ≥ {thresholds.minA} · Tawaran Karya ≥ {thresholds.minB} · Revisi ≥{' '}
            {thresholds.minC} · Belum Terpilih &lt; {thresholds.minC}
          </p>
        </div>
        {canManage && (
          <Button
            size="sm"
            variant="outline"
            onClick={() => setExpanded((prev) => !prev)}
            className="self-start sm:self-auto"
          >
            {expanded ? 'Tutup Pengaturan' : 'Atur Ambang Batas'}
          </Button>
        )}
      </div>

      {expanded && canManage && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            saveMutation.mutate();
          }}
          className="mt-4 pt-4 border-t border-[#D8D2C8] space-y-4"
        >
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <Label htmlFor="th-min-a">Minimal Scouting (Limena Pustaka)</Label>
              <Input
                id="th-min-a"
                type="number"
                min={1}
                max={100}
                value={minA}
                onChange={(e) => setMinA(e.target.value)}
                className="font-mono tabular-nums"
              />
            </div>
            <div>
              <Label htmlFor="th-min-b">Minimal Tawaran (Limena Karya)</Label>
              <Input
                id="th-min-b"
                type="number"
                min={1}
                max={99}
                value={minB}
                onChange={(e) => setMinB(e.target.value)}
                className="font-mono tabular-nums"
              />
            </div>
            <div>
              <Label htmlFor="th-min-c">Minimal Revisi</Label>
              <Input
                id="th-min-c"
                type="number"
                min={0}
                max={98}
                value={minC}
                onChange={(e) => setMinC(e.target.value)}
                className="font-mono tabular-nums"
              />
            </div>
          </div>
          <p className="text-[11px] text-[#5C5855]">
            Aturan wajib: Ambang Pustaka &gt; Ambang Karya &gt; Ambang Revisi. Perubahan ambang batas tercatat otomatis di jejak audit editorial. Keputusan akhir tetap berada di tangan editor berwenang.
          </p>
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => setExpanded(false)}
            >
              Batal
            </Button>
            <Button
              type="submit"
              size="sm"
              variant="default"
              disabled={saveMutation.isPending}
            >
              {saveMutation.isPending ? 'Menyimpan...' : 'Simpan Ambang Batas'}
            </Button>
          </div>
        </form>
      )}
    </div>
  );
}
