import { useState, type FormEvent } from 'react';
import { RotateCcw, Send, Trash2 } from 'lucide-react';
import type { GroupMessage, Lang, UserRole } from '../types.ts';
import { formatCategoryLabel, formatRoleLabel, t } from '../i18n/translations.ts';

interface GroupChatProps {
  routeLabel: string;
  messages: GroupMessage[];
  lang: Lang;
  userRole: UserRole;
  currentUserName?: string;
  onSend: (category: string, message: string) => Promise<void>;
  onDelete?: (messageId: number) => Promise<void>;
  onRestore?: (messageId: number) => Promise<void>;
  emptyHint?: string;
}

const OPERATIONAL_CATEGORIES = [
  'announcement',
  'delay',
  'arriving',
  'breakdown',
  'replacement',
  'route_change',
  'update',
];
const PASSENGER_CATEGORIES = ['question', 'update'];

export function GroupChat({
  routeLabel,
  messages,
  lang,
  userRole,
  currentUserName,
  onSend,
  onDelete,
  onRestore,
  emptyHint,
}: GroupChatProps) {
  const isStaff = userRole === 'driver' || userRole === 'admin';
  const categories = isStaff ? OPERATIONAL_CATEGORIES : PASSENGER_CATEGORIES;
  const [category, setCategory] = useState(categories[0]);
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!text.trim()) return;
    setError('');
    setSending(true);
    try {
      await onSend(category, text.trim());
      setText('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to send message.');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="rounded-lg border border-slate-200 bg-white overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-5 py-3.5 bg-slate-900 text-white">
        <div>
          <h3 className="text-sm font-semibold">
            {t(lang, 'busGroup')} · {routeLabel}
          </h3>
          <p className="text-xs text-slate-300">
            {lang === 'hi'
              ? 'व्हाट्सएप जैसा बस/रूट ग्रुप — घोषणाएं, देरी, खराबी और यात्रा अपडेट।'
              : 'Bus/Route group chat for announcements, delays, breakdowns, and passenger updates.'}
          </p>
        </div>
        <span className="text-xs font-mono text-slate-300 tabular-nums">
          {messages.filter((m) => !m.isDeleted).length} {lang === 'hi' ? 'संदेश' : 'messages'}
        </span>
      </div>

      {/* WhatsApp-style bubble feed */}
      <div className="max-h-96 overflow-y-auto bg-[#F0F4F8] p-4 space-y-3">
        {messages.length === 0 ? (
          <div className="py-10 text-center text-sm text-slate-500">
            {emptyHint ||
              (lang === 'hi'
                ? 'इस ग्रुप में अभी कोई संदेश नहीं है।'
                : 'No messages in this route group yet.')}
          </div>
        ) : (
          messages.map((msg) => {
            const isMine =
              (currentUserName && msg.senderName === currentUserName && msg.senderRole === userRole) ||
              (userRole === 'admin' && msg.senderRole === 'admin');
            const isAlert = ['delay', 'breakdown', 'replacement', 'route_change', 'announcement'].includes(
              msg.category,
            );

            if (msg.isDeleted) {
              if (userRole !== 'admin') return null;
              return (
                <div
                  key={msg.id}
                  className="mx-auto max-w-md rounded-md border border-dashed border-slate-300 bg-white/70 px-3 py-2 flex items-center justify-between gap-2 text-xs text-slate-500"
                >
                  <span>Message removed by Admin</span>
                  {onRestore && (
                    <button
                      type="button"
                      onClick={() => onRestore(msg.id)}
                      className="inline-flex items-center gap-1 text-blue-700 font-medium hover:underline"
                    >
                      <RotateCcw className="w-3 h-3" />
                      Undo
                    </button>
                  )}
                </div>
              );
            }

            return (
              <div key={msg.id} className={`flex ${isMine ? 'justify-end' : 'justify-start'}`}>
                <div
                  className={`max-w-[82%] rounded-xl px-4 py-2.5 border ${
                    isMine
                      ? 'bg-blue-700 text-white border-blue-800'
                      : isAlert
                        ? 'bg-amber-50 text-slate-900 border-amber-200'
                        : 'bg-white text-slate-900 border-slate-200'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-3 text-[11px] mb-1">
                    <span className={isMine ? 'font-semibold text-blue-100' : 'font-semibold text-slate-800'}>
                      {msg.senderName} · {formatRoleLabel(msg.senderRole, lang)}
                    </span>
                    <span className={isMine ? 'text-blue-200' : 'text-slate-500'}>
                      {msg.category === 'announcement'
                        ? lang === 'hi'
                          ? 'घोषणा'
                          : 'Announcement'
                        : formatCategoryLabel(msg.category, lang)}
                    </span>
                  </div>
                  <p className="text-sm leading-relaxed whitespace-pre-wrap">{msg.message}</p>
                  <div
                    className={`mt-1 flex items-center justify-end gap-2 text-[10px] font-mono tabular-nums ${
                      isMine ? 'text-blue-200' : 'text-slate-400'
                    }`}
                  >
                    <span>
                      {new Date(msg.createdAt).toLocaleString([], {
                        month: 'short',
                        day: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </span>
                    {userRole === 'admin' && onDelete && (
                      <button
                        type="button"
                        onClick={() => onDelete(msg.id)}
                        title="Delete message"
                        className="hover:text-red-300"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      <form onSubmit={handleSubmit} className="border-t border-slate-200 bg-white p-3.5 space-y-2.5">
        {error && (
          <div className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800">
            {error}
          </div>
        )}
        <div className="flex flex-col sm:flex-row gap-2">
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            aria-label="Message category"
            className="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none sm:w-48"
          >
            {categories.map((cat) => (
              <option key={cat} value={cat}>
                {cat === 'announcement'
                  ? lang === 'hi'
                    ? 'घोषणा (Announcement)'
                    : 'Announcement'
                  : formatCategoryLabel(cat, lang)}
              </option>
            ))}
          </select>
          <input
            type="text"
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={
              isStaff
                ? lang === 'hi'
                  ? 'उदाहरण: आज बस 15 मिनट देरी से चल रही है।'
                  : 'Type an announcement or update for this route group...'
                : lang === 'hi'
                  ? 'बस या स्टॉप से जुड़ा संदेश लिखें...'
                  : 'Type a message to your bus group...'
            }
            className="flex-1 rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
          />
          <button
            type="submit"
            disabled={sending || !text.trim()}
            className="inline-flex items-center justify-center gap-2 rounded-md bg-blue-700 px-4 py-2 text-sm font-medium text-white hover:bg-blue-800 disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            <Send className="w-4 h-4" />
            {t(lang, 'sendMessage')}
          </button>
        </div>
      </form>
    </div>
  );
}
