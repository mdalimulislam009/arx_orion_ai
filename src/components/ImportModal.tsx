import {Upload, X} from 'lucide-react';
import {type ChangeEvent, useState} from 'react';
import {parseDrawPayload} from '../lib/wingoEngine';
import type {DrawRecord} from '../types/wingo';

interface ImportModalProps {
  isOpen: boolean;
  onClose: () => void;
  onImport: (records: DrawRecord[]) => void;
}

export function ImportModal({isOpen, onClose, onImport}: ImportModalProps) {
  const [rawJson, setRawJson] = useState('');
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const processText = (text: string) => {
    try {
      const parsed = JSON.parse(text);
      const records = parseDrawPayload(parsed);
      if (records.length === 0) {
        setError(
          'No valid draw records found. Expected WinGo GetHistoryIssuePage JSON containing data.list with issueNumber and number fields.',
        );
        return;
      }
      onImport(records);
      setRawJson('');
      setError(null);
      onClose();
    } catch {
      setError('Invalid JSON format. Please check the pasted text and try again.');
    }
  };

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setRawJson(reader.result);
        setError(null);
      }
    };
    reader.readAsText(file);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="import-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-md p-4">
      <div className="w-full max-w-xl glass-panel-gold rounded-3xl overflow-hidden">
        <div className="px-6 py-4 border-b border-white/[0.1] flex items-center justify-between">
          <h2
            id="import-modal-title"
            className="text-base font-semibold text-white"
            style={{fontFamily: 'var(--font-display)'}}>
            Import WinGo History JSON
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="h-8 w-8 rounded-md flex items-center justify-center text-slate-400 hover:text-white hover:bg-white/[0.06] cursor-pointer">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-6 space-y-4">
          <p className="text-xs leading-relaxed text-slate-400">
            Paste the JSON response from <span className="font-mono text-slate-300">GetHistoryIssuePage.json</span> or upload a saved file. Records are merged cleanly (up to 1,000 draws).
          </p>

          <label className="inline-flex items-center gap-2 px-3 py-2 rounded-lg border border-white/[0.12] bg-[#081012] hover:bg-[#141A28] text-xs font-medium text-slate-200 cursor-pointer">
            <Upload className="h-3.5 w-3.5" />
            <span>Choose .json file</span>
            <input
              type="file"
              accept=".json,application/json"
              onChange={handleFileChange}
              className="hidden"
            />
          </label>

          <textarea
            value={rawJson}
            onChange={(e) => {
              setRawJson(e.target.value);
              if (error) setError(null);
            }}
            rows={8}
            placeholder='{"data":{"list":[{"issueNumber":"20261219100051234","number":"7","colour":"green"}]}}'
            className="w-full rounded-lg bg-[#081012] border border-white/[0.12] p-3 text-xs font-mono text-slate-200 placeholder:text-slate-600 focus:outline-none focus:border-[#2EE6B8] resize-none"
          />

          {error && <p className="text-xs text-[#FF4D6A]">{error}</p>}

          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg border border-white/[0.12] text-xs font-medium text-slate-300 hover:text-white cursor-pointer">
              Cancel
            </button>
            <button
              type="button"
              onClick={() => processText(rawJson)}
              disabled={!rawJson.trim()}
              className="px-4 py-2 rounded-lg btn-mint-red disabled:opacity-50 text-xs font-semibold cursor-pointer">
              Import Draws
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
