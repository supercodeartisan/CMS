import { formatDateTime } from "../../utils/format";

export type ChargeDischargeRow = {
  id: string;
  date: string;
  type: "charge" | "discharge";
  description: string;
  amount: number;
  /** Optional: user or profile context */
  context?: string;
};

type ChargeDischargeTableProps = {
  transactions: ChargeDischargeRow[];
};

export function ChargeDischargeTable({ transactions }: ChargeDischargeTableProps) {
  const displayList = transactions.slice(0, 15);

  return (
    <div className="rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden print:shadow-none">
      <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100">
        <h3 className="text-base font-semibold text-slate-800">Charge &amp; Discharge</h3>
      </div>

      <div className="overflow-x-auto">
        <table className="min-w-full">
          <thead>
            <tr className="border-b border-slate-200">
              <th className="px-5 py-3 text-left text-xs font-semibold text-slate-600 uppercase tracking-wider">Date</th>
              <th className="px-5 py-3 text-left text-xs font-semibold text-slate-600 uppercase tracking-wider">Type</th>
              <th className="px-5 py-3 text-left text-xs font-semibold text-slate-600 uppercase tracking-wider">Description</th>
              <th className="px-5 py-3 text-right text-xs font-semibold text-slate-600 uppercase tracking-wider">Amount</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {displayList.length === 0 ? (
              <tr>
                <td colSpan={4} className="px-5 py-8 text-center text-slate-500 text-sm">
                  No transactions yet.
                </td>
              </tr>
            ) : (
              displayList.map((t) => (
                <tr key={t.id} className="hover:bg-slate-50/50">
                  <td className="px-5 py-3 text-sm text-slate-600">{formatDateTime(t.date)}</td>
                  <td className="px-5 py-3">
                    <span
                      className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium ${
                        t.type === "charge"
                          ? "bg-emerald-100 text-emerald-700"
                          : "bg-amber-100 text-amber-700"
                      }`}
                    >
                      {t.type === "charge" ? "Charge" : "Discharge"}
                    </span>
                  </td>
                  <td className="px-5 py-3 text-sm text-slate-700">{t.description}</td>
                  <td className="px-5 py-3 text-sm text-right font-medium">
                    <span className={t.type === "charge" ? "text-emerald-600" : "text-amber-600"}>
                      {t.type === "charge" ? "+" : "-"}
                      {Math.abs(t.amount).toLocaleString()} credits
                    </span>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
