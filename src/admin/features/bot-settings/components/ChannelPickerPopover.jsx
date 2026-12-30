import { Check, ChevronsUpDown, Hash, Megaphone, Search, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';

const SNOWFLAKE_RE = /^\d{17,20}$/;

export default function ChannelPickerPopover({
  value,
  channels = [],
  channelsLoaded = false,
  emptyLabel = 'Mặc định kênh Monitor',
  disabled = false,
  onChange,
  align = 'end',
}) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [manualId, setManualId] = useState('');

  const selectedChannel = useMemo(
    () => (value ? channels.find((ch) => ch.id === value) || null : null),
    [channels, value],
  );

  const filteredChannels = useMemo(() => {
    const needle = search.trim().toLowerCase();
    if (!needle) return channels;
    return channels.filter(
      (ch) =>
        ch.name.toLowerCase().includes(needle) ||
        ch.id.includes(needle),
    );
  }, [channels, search]);

  const handleSelect = (nextId) => {
    setOpen(false);
    setSearch('');
    setManualId('');
    onChange?.(nextId || null);
  };

  const trimmedManual = manualId.trim();
  const validManual = SNOWFLAKE_RE.test(trimmedManual);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={disabled}
          className="h-8 max-w-[230px] justify-between gap-2 border-zinc-700/90 bg-zinc-950/80 px-2.5 text-xs font-normal text-zinc-200 hover:bg-zinc-900"
        >
          <span className="flex min-w-0 items-center gap-1.5 truncate">
            {value ? (
              selectedChannel ? (
                <>
                  {selectedChannel.type === 5 ? (
                    <Megaphone className="h-3 w-3 shrink-0 text-violet-400" />
                  ) : (
                    <Hash className="h-3 w-3 shrink-0 text-zinc-400" />
                  )}
                  <span className="truncate font-medium">{selectedChannel.name}</span>
                </>
              ) : (
                <span className="truncate font-mono text-[11px] text-zinc-300">#{value}</span>
              )
            ) : (
              <span className="truncate text-zinc-500">{emptyLabel}</span>
            )}
          </span>
          <ChevronsUpDown className="h-3 w-3 shrink-0 text-zinc-500" />
        </Button>
      </PopoverTrigger>
      <PopoverContent align={align} className="w-72 space-y-2 p-2">
        {/* Default / clear option */}
        <button
          type="button"
          onClick={() => handleSelect(null)}
          className={`flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs transition ${
            !value
              ? 'bg-violet-600/20 font-medium text-violet-200'
              : 'text-zinc-300 hover:bg-zinc-800/80'
          }`}
        >
          <span className="flex items-center gap-1.5">
            <X className="h-3 w-3 text-zinc-400" />
            <span>{emptyLabel}</span>
          </span>
          {!value && <Check className="h-3.5 w-3.5 text-violet-400" />}
        </button>

        {/* Search channels */}
        {channelsLoaded && channels.length > 0 && (
          <>
            <div className="relative">
              <Search className="pointer-events-none absolute left-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-500" />
              <Input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Tìm #channel..."
                className="h-8 border-zinc-800 bg-zinc-950 pl-7 text-xs text-white"
              />
            </div>

            <div className="max-h-56 space-y-0.5 overflow-y-auto pr-0.5">
              {filteredChannels.length === 0 ? (
                <p className="py-3 text-center text-[11px] text-zinc-500">
                  Không tìm thấy kênh phù hợp.
                </p>
              ) : (
                filteredChannels.map((ch) => {
                  const selected = value === ch.id;
                  return (
                    <button
                      key={ch.id}
                      type="button"
                      onClick={() => handleSelect(ch.id)}
                      className={`flex w-full items-center justify-between gap-2 rounded-lg px-2 py-1.5 text-left text-xs transition ${
                        selected
                          ? 'bg-violet-600/20 text-violet-100'
                          : 'text-zinc-300 hover:bg-zinc-800/80'
                      }`}
                    >
                      <span className="flex min-w-0 items-center gap-1.5">
                        {ch.type === 5 ? (
                          <Megaphone className="h-3 w-3 shrink-0 text-violet-400" />
                        ) : (
                          <Hash className="h-3 w-3 shrink-0 text-zinc-500" />
                        )}
                        <span className="truncate font-medium">{ch.name}</span>
                      </span>
                      {selected && <Check className="h-3.5 w-3.5 shrink-0 text-violet-400" />}
                    </button>
                  );
                })
              )}
            </div>
          </>
        )}

        {/* Fallback manual Channel ID input when Discord channels cannot be fetched */}
        {(!channelsLoaded || channels.length === 0) && (
          <div className="space-y-1.5 border-t border-zinc-800 pt-2">
            <p className="text-[10px] text-zinc-400">
              Không lấy được danh sách kênh từ Discord — nhập Channel ID thủ công (17–20 số):
            </p>
            <div className="flex items-center gap-1.5">
              <Input
                type="text"
                value={manualId}
                onChange={(e) => setManualId(e.target.value)}
                placeholder="123456789012345678"
                className="h-8 border-zinc-800 bg-zinc-950 font-mono text-[11px] text-white"
              />
              <Button
                type="button"
                size="sm"
                disabled={!validManual}
                onClick={() => handleSelect(trimmedManual)}
                className="h-8 bg-violet-600 px-2.5 text-xs text-white hover:bg-violet-500 disabled:opacity-40"
              >
                Chọn
              </Button>
            </div>
          </div>
        )}

        <p className="border-t border-zinc-800 pt-1.5 text-[10px] leading-relaxed text-zinc-500">
          Hãy chắc chắn Artist Bot có quyền <span className="text-zinc-300">View Channel</span>,{' '}
          <span className="text-zinc-300">Send Messages</span>,{' '}
          <span className="text-zinc-300">Embed Links</span> (và{' '}
          <span className="text-zinc-300">Manage Messages</span> cho kênh Monitor).
        </p>
      </PopoverContent>
    </Popover>
  );
}
