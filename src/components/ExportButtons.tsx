import { Copy, Download } from 'lucide-react';
import { copyForGoogleSheets, downloadCsv, type ExportTableData } from '../lib/export';

interface ExportButtonsProps {
  getData: () => ExportTableData;
  notify: (msg: string) => void;
  compact?: boolean;
}

export function ExportButtons({ getData, notify, compact = false }: ExportButtonsProps) {
  function handleCsv() {
    const data = getData();
    downloadCsv(data);
    notify(`Scaricato "${data.filename}" (${data.rows.length} righe).`);
  }

  async function handleCopySheets() {
    try {
      const data = getData();
      await copyForGoogleSheets(data);
      notify(`Copiate ${data.rows.length} righe! Incolla (Ctrl+V) direttamente in Google Sheets.`);
    } catch {
      notify('Impossibile accedere agli appunti: usa il download CSV.');
    }
  }

  if (compact) {
    return (
      <div className="inline-flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          onClick={handleCsv}
          className="inline-flex items-center gap-1.5 rounded-xl bg-white px-3 py-2 text-xs font-bold text-slate-700 ring-1 ring-slate-200 transition hover:bg-slate-50 cursor-pointer"
          title="Scarica file CSV (apribile in Excel o Google Sheets)"
        >
          <Download className="h-3.5 w-3.5" aria-hidden="true" />
          CSV
        </button>
        <button
          type="button"
          onClick={() => void handleCopySheets()}
          className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-50 px-3 py-2 text-xs font-bold text-emerald-900 ring-1 ring-emerald-200 transition hover:bg-emerald-100 cursor-pointer"
          title="Copia in formato tabella per incollare direttamente in Google Sheets"
        >
          <Copy className="h-3.5 w-3.5" aria-hidden="true" />
          Copia per Sheets
        </button>
      </div>
    );
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <button
        type="button"
        onClick={handleCsv}
        className="inline-flex items-center gap-1.5 rounded-xl bg-white px-3.5 py-2 text-xs font-bold text-slate-800 ring-1 ring-slate-200 transition hover:bg-slate-50 cursor-pointer"
      >
        <Download className="h-3.5 w-3.5" aria-hidden="true" />
        Scarica CSV
      </button>
      <button
        type="button"
        onClick={() => void handleCopySheets()}
        className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-50 px-3.5 py-2 text-xs font-bold text-emerald-900 ring-1 ring-emerald-200 transition hover:bg-emerald-100 cursor-pointer"
      >
        <Copy className="h-3.5 w-3.5" aria-hidden="true" />
        Copia per Google Sheets
      </button>
    </div>
  );
}
