import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { toast } from 'sonner';
import { CheckCircle2, AlertTriangle, Mail, RefreshCw, Send, Settings2 } from 'lucide-react';
import { http } from '../../services/http';

export interface NotificationRow {
  id: number;
  booking_id: number | null;
  event_type: string;
  channel: string;
  recipient_type: string;
  recipient: string;
  subject: string;
  message: string;
  status: string;
  provider_message_id: string;
  error_message: string;
  created_at: string;
}

interface MessagingConfig {
  dry_run: boolean;
  email_provider: 'resend' | 'smtp' | 'unconfigured';
  smtp_host: string;
  smtp_port: number;
  smtp_user: string;
  smtp_password_set: boolean;
  smtp_use_tls: boolean;
  email_from: string;
  agency_email_recipients: string;
  resend_api_key_set: boolean;
  whatsapp_configured: boolean;
  whatsapp_phone_number_id: string;
  whatsapp_agency_recipients: string;
}

function statusPillClass(status: string): string {
  if (status === 'SENT' || status === 'DELIVERED' || status === 'READ') {
    return 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30';
  }
  if (status === 'FAILED') {
    return 'bg-red-500/15 text-red-300 border-red-500/30';
  }
  if (status === 'PENDING') {
    return 'bg-amber-500/15 text-amber-300 border-amber-500/30';
  }
  return 'bg-white/10 text-[#9CA3AF] border-white/15';
}

export default function AdminNotificationsPanel({
  notifications,
  onRefresh,
}: {
  notifications: NotificationRow[];
  onRefresh: () => void;
}) {
  const { data: config, refetch: refetchConfig } = useQuery<MessagingConfig>({
    queryKey: ['adm-notif-cfg'],
    queryFn: async () => (await http.get('/admin/notifications/config')).data,
  });

  const [cfgForm, setCfgForm] = useState({
    dry_run: false,
    smtp_host: 'smtp.gmail.com',
    smtp_port: 587,
    smtp_user: 'onepieceagency95@gmail.com',
    smtp_password: '',
    smtp_use_tls: true,
    email_from: 'One Piece Agency <onepieceagency95@gmail.com>',
    agency_email_recipients: 'onepieceagency95@gmail.com',
    resend_api_key: '',
    whatsapp_access_token: '',
    whatsapp_phone_number_id: '',
    whatsapp_agency_recipients: '919581397831,917337475787',
  });
  const [savingCfg, setSavingCfg] = useState(false);
  const [testingEmail, setTestingEmail] = useState(false);
  const [testTarget, setTestTarget] = useState('onepieceagency95@gmail.com');

  const [manualChannel, setManualChannel] = useState('email');
  const [manualEmail, setManualEmail] = useState('');
  const [manualPhone, setManualPhone] = useState('');
  const [manualSubject, setManualSubject] = useState('Update from One Piece Agency');
  const [manualMsg, setManualMsg] = useState('');
  const [sendingManual, setSendingManual] = useState(false);

  useEffect(() => {
    if (!config) return;
    setCfgForm((prev) => ({
      ...prev,
      dry_run: config.dry_run,
      smtp_host: config.smtp_host || 'smtp.gmail.com',
      smtp_port: config.smtp_port || 587,
      smtp_user: config.smtp_user || 'onepieceagency95@gmail.com',
      smtp_use_tls: config.smtp_use_tls,
      email_from: config.email_from || 'One Piece Agency <onepieceagency95@gmail.com>',
      agency_email_recipients: config.agency_email_recipients || 'onepieceagency95@gmail.com',
      whatsapp_phone_number_id: config.whatsapp_phone_number_id || '',
      whatsapp_agency_recipients: config.whatsapp_agency_recipients || '919581397831,917337475787',
    }));
  }, [config]);

  async function saveConfig(e: React.FormEvent) {
    e.preventDefault();
    setSavingCfg(true);
    try {
      await http.put('/admin/notifications/config', cfgForm);
      toast.success('Mail & WhatsApp settings saved!');
      setCfgForm((prev) => ({ ...prev, smtp_password: '', resend_api_key: '', whatsapp_access_token: '' }));
      refetchConfig();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to save messaging settings');
    } finally {
      setSavingCfg(false);
    }
  }

  async function handleTestEmail() {
    setTestingEmail(true);
    try {
      const res = await http.post('/admin/notifications/test-email', { to_email: testTarget.trim() || undefined });
      const d = res.data as { status: string; recipient: string; error_message?: string };
      if (d.status === 'SENT') {
        toast.success(`Test email SENT to ${d.recipient}! Check inbox / spam.`);
      } else {
        toast.error(`${d.status}: ${d.error_message || 'Email was not sent'}`);
      }
      onRefresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Test email failed');
    } finally {
      setTestingEmail(false);
    }
  }

  async function handleSendManual(e: React.FormEvent) {
    e.preventDefault();
    setSendingManual(true);
    try {
      const res = await http.post('/admin/notifications/send', {
        channel: manualChannel,
        recipient_email: manualEmail,
        recipient_phone: manualPhone,
        subject: manualSubject,
        message: manualMsg,
      });
      const rows = (res.data || []) as { channel: string; recipient: string; status: string; error_message?: string }[];
      if (rows.length === 0) {
        toast.error('Please enter a recipient email or phone for the selected channel.');
      } else {
        rows.forEach((r) => {
          if (r.status === 'SENT') {
            toast.success(`${r.channel.toUpperCase()} sent to ${r.recipient}`);
          } else {
            toast.error(`${r.channel.toUpperCase()} ${r.status}: ${r.error_message || 'Not delivered'}`);
          }
        });
      }
      setManualMsg('');
      onRefresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to send message');
    } finally {
      setSendingManual(false);
    }
  }

  const emailReady = Boolean(config && !config.dry_run && config.email_provider !== 'unconfigured');

  return (
    <div className="space-y-5">
      {/* Live Mail & WhatsApp Setup Card */}
      <form onSubmit={saveConfig} className="gold-card rounded-2xl p-5 space-y-4 text-xs">
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#D4AF37]/20 pb-3">
          <div>
            <div className="flex items-center gap-2">
              <Settings2 className="h-4 w-4 text-[#D4AF37]" />
              <h2 className="font-display text-lg font-bold text-[#F3DA8B]">Mail &amp; WhatsApp Setup ({cfgForm.smtp_user})</h2>
            </div>
            <p className="mt-1 text-[#9CA3AF]">
              For Gmail (`onepieceagency95@gmail.com`), turn on Google 2-Step Verification and create a 16-character App Password, then paste it below and click Save + Send Test Email.
            </p>
          </div>
          <div className="flex items-center gap-2">
            {emailReady ? (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/40 bg-emerald-500/15 px-3 py-1 font-semibold text-emerald-300">
                <CheckCircle2 className="h-3.5 w-3.5" /> Email Live ({config?.email_provider.toUpperCase()})
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-500/40 bg-amber-500/15 px-3 py-1 font-semibold text-amber-300">
                <AlertTriangle className="h-3.5 w-3.5" /> {config?.dry_run ? 'Dry-Run Mode Active' : 'Needs App Password / Key'}
              </span>
            )}
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <div>
            <label className="mb-1 block text-[#F3DA8B]">Office / Sender Gmail</label>
            <input className="input-dark" value={cfgForm.smtp_user} onChange={(e) => setCfgForm({ ...cfgForm, smtp_user: e.target.value })} />
          </div>
          <div>
            <label className="mb-1 block text-[#F3DA8B]">
              Gmail App Password {config?.smtp_password_set ? <span className="text-emerald-300">(Saved ✓)</span> : <span className="text-amber-300">(Required)</span>}
            </label>
            <input
              type="password"
              placeholder={config?.smtp_password_set ? '•••••••• (leave blank to keep)' : '16-char Google App Password'}
              className="input-dark"
              value={cfgForm.smtp_password}
              onChange={(e) => setCfgForm({ ...cfgForm, smtp_password: e.target.value })}
            />
          </div>
          <div>
            <label className="mb-1 block text-[#F3DA8B]">SMTP Host &amp; Port</label>
            <div className="flex gap-2">
              <input className="input-dark flex-1" value={cfgForm.smtp_host} onChange={(e) => setCfgForm({ ...cfgForm, smtp_host: e.target.value })} />
              <input type="number" className="input-dark w-20" value={cfgForm.smtp_port} onChange={(e) => setCfgForm({ ...cfgForm, smtp_port: Number(e.target.value) })} />
            </div>
          </div>
          <div>
            <label className="mb-1 block text-[#F3DA8B]">Agency Alert Inbox(es)</label>
            <input className="input-dark" value={cfgForm.agency_email_recipients} onChange={(e) => setCfgForm({ ...cfgForm, agency_email_recipients: e.target.value })} />
          </div>
          <div>
            <label className="mb-1 block text-[#F3DA8B]">
              Resend API Key (Optional) {config?.resend_api_key_set ? <span className="text-emerald-300">(Saved ✓)</span> : ''}
            </label>
            <input
              type="password"
              placeholder={config?.resend_api_key_set ? '••••••••' : 're_... (optional if using Gmail)'}
              className="input-dark"
              value={cfgForm.resend_api_key}
              onChange={(e) => setCfgForm({ ...cfgForm, resend_api_key: e.target.value })}
            />
          </div>
          <div>
            <label className="mb-1 block text-[#F3DA8B]">
              WhatsApp Cloud Token {config?.whatsapp_configured ? <span className="text-emerald-300">(Saved ✓)</span> : '(Optional)'}
            </label>
            <input
              type="password"
              placeholder="Meta WhatsApp Access Token"
              className="input-dark"
              value={cfgForm.whatsapp_access_token}
              onChange={(e) => setCfgForm({ ...cfgForm, whatsapp_access_token: e.target.value })}
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#D4AF37]/15 pt-3">
          <label className="flex cursor-pointer items-center gap-2 text-xs text-white">
            <input
              type="checkbox"
              checked={!cfgForm.dry_run}
              onChange={(e) => setCfgForm({ ...cfgForm, dry_run: !e.target.checked })}
            />
            <span>Enable Live Email &amp; Message Delivery (disable Dry-Run)</span>
          </label>
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="email"
              placeholder="Test recipient email"
              className="input-dark w-56 text-xs"
              value={testTarget}
              onChange={(e) => setTestTarget(e.target.value)}
            />
            <button type="button" disabled={testingEmail} onClick={handleTestEmail} className="btn-outline-gold inline-flex items-center gap-1.5 px-4 py-2">
              <Mail className="h-3.5 w-3.5" /> {testingEmail ? 'Sending Test...' : 'Send Test Email'}
            </button>
            <button type="submit" disabled={savingCfg} className="btn-gold px-5 py-2">
              {savingCfg ? 'Saving...' : 'Save Settings'}
            </button>
          </div>
        </div>
      </form>

      {/* Send Manual Email / WhatsApp */}
      <form onSubmit={handleSendManual} className="gold-card space-y-3 rounded-2xl p-5 text-xs">
        <h2 className="font-display text-lg font-bold text-[#F3DA8B]">Send Manual Email / WhatsApp</h2>
        <div className="grid gap-3 sm:grid-cols-4">
          <select className="input-dark" value={manualChannel} onChange={(e) => setManualChannel(e.target.value)}>
            <option value="email">Email Only</option>
            <option value="whatsapp">WhatsApp Only</option>
            <option value="both">Email + WhatsApp</option>
          </select>
          <input placeholder="Customer Email" className="input-dark" value={manualEmail} onChange={(e) => setManualEmail(e.target.value)} />
          <input placeholder="Customer Phone (10 digits)" className="input-dark" value={manualPhone} onChange={(e) => setManualPhone(e.target.value)} />
          <input placeholder="Email Subject" className="input-dark" value={manualSubject} onChange={(e) => setManualSubject(e.target.value)} />
        </div>
        <textarea required rows={2} placeholder="Write message to send..." className="input-dark" value={manualMsg} onChange={(e) => setManualMsg(e.target.value)} />
        <button type="submit" disabled={sendingManual} className="btn-gold inline-flex items-center gap-1.5 px-4 py-2 text-xs">
          <Send className="h-3.5 w-3.5" /> {sendingManual ? 'Sending...' : 'Send Message'}
        </button>
      </form>

      {/* Delivery Log */}
      <div className="gold-card overflow-x-auto rounded-2xl p-5">
        <div className="mb-3 flex items-center justify-between">
          <h3 className="font-display text-base font-bold text-[#F3DA8B]">Delivery History ({notifications.length})</h3>
          <button type="button" onClick={onRefresh} className="btn-outline-gold inline-flex items-center gap-1 px-3 py-1 text-xs">
            <RefreshCw className="h-3.5 w-3.5" /> Refresh
          </button>
        </div>
        <table className="w-full text-left text-xs">
          <thead className="border-b border-[#D4AF37]/20 text-[#F3DA8B]">
            <tr>
              <th className="p-2.5">Event</th>
              <th className="p-2.5">Channel</th>
              <th className="p-2.5">Recipient</th>
              <th className="p-2.5">Status</th>
              <th className="p-2.5">Delivery / Error Detail</th>
              <th className="p-2.5 text-right">Action</th>
            </tr>
          </thead>
          <tbody>
            {notifications.map((n) => (
              <tr key={n.id} className="border-b border-[#D4AF37]/10 transition-colors hover:bg-[#D4AF37]/[0.05]">
                <td className="p-2.5 font-medium text-white">{n.event_type}</td>
                <td className="p-2.5 uppercase">{n.channel}</td>
                <td className="p-2.5">{n.recipient}</td>
                <td className="p-2.5">
                  <span className={`inline-block rounded-full border px-2 py-0.5 text-[10px] font-semibold ${statusPillClass(n.status)}`}>
                    {n.status}
                  </span>
                </td>
                <td className="max-w-xs truncate p-2.5 text-[#9CA3AF]" title={n.error_message || n.provider_message_id}>
                  {n.error_message || n.provider_message_id || '—'}
                </td>
                <td className="p-2.5 text-right">
                  <button
                    type="button"
                    onClick={async () => {
                      const res = await http.post(`/admin/notifications/${n.id}/retry`);
                      const d = res.data as { status: string; error_message?: string };
                      if (d.status === 'SENT') toast.success('Resent successfully!');
                      else toast.error(`${d.status}: ${d.error_message || 'Still not sent'}`);
                      onRefresh();
                    }}
                    className="btn-outline-gold px-2.5 py-1 text-[11px]"
                  >
                    Retry
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
