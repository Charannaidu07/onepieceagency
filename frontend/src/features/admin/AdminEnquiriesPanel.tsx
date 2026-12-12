import { useState } from 'react';
import { toast } from 'sonner';
import { RefreshCw, Send } from 'lucide-react';
import { http } from '../../services/http';
import { formatIST } from '../../utils/format';

export interface EnquiryRow {
  id: number;
  name: string;
  phone: string;
  email: string;
  subject: string;
  message: string;
  status: string;
  created_at: string;
}

export default function AdminEnquiriesPanel({
  enquiries,
  onRefresh,
}: {
  enquiries: EnquiryRow[];
  onRefresh: () => void;
}) {
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'OPEN' | 'IN_PROGRESS' | 'RESOLVED'>('ALL');
  const [replyDrafts, setReplyDrafts] = useState<Record<number, string>>({});
  const [savingId, setSavingId] = useState<number | null>(null);

  const visible = enquiries.filter((eq) => statusFilter === 'ALL' || eq.status === statusFilter);

  async function updateEnquiry(eqId: number, status: string, replyMessage = '') {
    setSavingId(eqId);
    try {
      await http.patch(`/admin/enquiries/${eqId}`, { status, reply_message: replyMessage });
      toast.success(replyMessage.trim() ? `Reply queued & marked ${status}` : `Marked as ${status}`);
      if (replyMessage.trim()) {
        setReplyDrafts((prev) => ({ ...prev, [eqId]: '' }));
      }
      onRefresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to update enquiry');
    } finally {
      setSavingId(null);
    }
  }

  return (
    <div className="gold-card rounded-2xl p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-lg font-bold text-[#F2D58A]">Help &amp; Contact Enquiries ({visible.length})</h2>
          <p className="text-xs text-[#9CA3AF]">Submissions from the Help / Contact form appear here immediately.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select className="input-dark text-xs" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value as typeof statusFilter)}>
            <option value="ALL">All Statuses</option>
            <option value="OPEN">Open</option>
            <option value="IN_PROGRESS">In Progress</option>
            <option value="RESOLVED">Resolved</option>
          </select>
          <button type="button" onClick={onRefresh} className="btn-outline-gold inline-flex items-center gap-1 px-3 py-1.5 text-xs">
            <RefreshCw className="h-3.5 w-3.5" /> Refresh
          </button>
        </div>
      </div>

      {visible.length === 0 ? (
        <div className="rounded-xl border border-[#D4AF37]/20 bg-[#08111D] p-6 text-center text-xs text-[#9CA3AF]">
          No enquiries matching this filter.
        </div>
      ) : (
        <div className="space-y-3">
          {visible.map((eq) => (
            <div key={eq.id} className="rounded-xl border border-[#D4AF37]/20 bg-[#08111D] p-4 text-xs space-y-2.5">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-bold text-[#F2D58A]">#HELP-{eq.id}</span>
                    <strong className="text-sm text-white">{eq.subject}</strong>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                        eq.status === 'RESOLVED'
                          ? 'bg-emerald-500/20 text-emerald-300'
                          : eq.status === 'IN_PROGRESS'
                            ? 'bg-amber-500/20 text-amber-300'
                            : 'bg-red-500/20 text-red-300'
                      }`}
                    >
                      {eq.status}
                    </span>
                  </div>
                  <div className="mt-1 text-[#9CA3AF]">
                    {eq.name} •{' '}
                    <a href={`tel:${eq.phone}`} className="text-[#F2D58A] hover:underline">{eq.phone}</a> •{' '}
                    <a href={`mailto:${eq.email}`} className="text-[#F2D58A] hover:underline">{eq.email}</a> •{' '}
                    {formatIST(eq.created_at)}
                  </div>
                </div>
                <select
                  disabled={savingId === eq.id}
                  className="input-dark w-auto text-xs"
                  value={eq.status}
                  onChange={(e) => updateEnquiry(eq.id, e.target.value)}
                >
                  <option value="OPEN">OPEN</option>
                  <option value="IN_PROGRESS">IN_PROGRESS</option>
                  <option value="RESOLVED">RESOLVED</option>
                </select>
              </div>

              <p className="whitespace-pre-wrap rounded-lg bg-[#111827] p-3 text-white">{eq.message}</p>

              <div className="flex flex-col gap-2 sm:flex-row">
                <input
                  placeholder="Write an email reply to customer (marks RESOLVED)..."
                  className="input-dark flex-1"
                  value={replyDrafts[eq.id] || ''}
                  onChange={(e) => setReplyDrafts((prev) => ({ ...prev, [eq.id]: e.target.value }))}
                />
                <button
                  type="button"
                  disabled={savingId === eq.id || !(replyDrafts[eq.id] || '').trim()}
                  onClick={() => updateEnquiry(eq.id, 'RESOLVED', replyDrafts[eq.id] || '')}
                  className="btn-gold inline-flex items-center justify-center gap-1 px-3.5 py-1.5"
                >
                  <Send className="h-3.5 w-3.5" /> Reply &amp; Resolve
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
