'use client';

import { Button } from '@/components/ui/button';
import { Printer } from 'lucide-react';
import type { DisputeExportData } from '@/lib/api';

interface DisputeExportProps {
  data: DisputeExportData;
  onClose: () => void;
}

export function DisputeExport({ data, onClose }: DisputeExportProps) {
  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/40 flex items-start justify-center overflow-auto py-8">
      <div className="bg-white max-w-3xl w-full rounded-xl shadow-2xl">
        {/* Action bar — hidden when printing */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 print:hidden">
          <h2 className="text-lg font-bold text-slate-900">Dispute Export</h2>
          <div className="flex items-center gap-3">
            <Button variant="outline" size="sm" onClick={onClose}>
              Close
            </Button>
            <Button size="sm" onClick={handlePrint}>
              <Printer className="h-4 w-4 mr-2" />
              Print / Save as PDF
            </Button>
          </div>
        </div>

        {/* Printable letter */}
        <div className="p-8 print:p-0" id="dispute-letter">
          <div className="space-y-6 text-sm text-slate-800 leading-relaxed">
            {/* Header */}
            <div>
              <p className="text-lg font-bold">{data.agencyName}</p>
              {data.agencyNpn && (
                <p className="text-slate-500">NPN: {data.agencyNpn}</p>
              )}
              <p className="text-slate-500">
                Generated: {new Date(data.generatedDate).toLocaleDateString()}
              </p>
            </div>

            {/* Subject */}
            <div className="border-t border-b border-slate-200 py-3">
              <p className="font-semibold text-base">
                RE: Commission Dispute — {data.carrierName}
              </p>
            </div>

            {/* Greeting */}
            <p>
              Dear {data.carrierContactName || 'Commissions Department'},
            </p>

            <p>
              We are writing to dispute a missing commission payment for the
              following policy:
            </p>

            {/* Policy details */}
            <div className="bg-slate-50 rounded-lg p-4 border border-slate-200">
              <table className="w-full text-sm">
                <tbody>
                  <tr>
                    <td className="py-1 pr-4 font-medium text-slate-600 w-40">
                      Policy Number:
                    </td>
                    <td className="py-1">{data.policy.policyNumber}</td>
                  </tr>
                  <tr>
                    <td className="py-1 pr-4 font-medium text-slate-600">
                      Insured:
                    </td>
                    <td className="py-1">{data.policy.insuredName}</td>
                  </tr>
                  <tr>
                    <td className="py-1 pr-4 font-medium text-slate-600">
                      Product:
                    </td>
                    <td className="py-1">{data.policy.productType}</td>
                  </tr>
                  <tr>
                    <td className="py-1 pr-4 font-medium text-slate-600">
                      Effective:
                    </td>
                    <td className="py-1">
                      {new Date(data.policy.effectiveDate).toLocaleDateString()}
                    </td>
                  </tr>
                  <tr>
                    <td className="py-1 pr-4 font-medium text-slate-600">
                      Annual Premium:
                    </td>
                    <td className="py-1">
                      ${data.policy.annualPremium.toLocaleString('en-US', {
                        minimumFractionDigits: 2,
                      })}
                    </td>
                  </tr>
                  {data.policy.producerName && (
                    <tr>
                      <td className="py-1 pr-4 font-medium text-slate-600">
                        Producer:
                      </td>
                      <td className="py-1">{data.policy.producerName}</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            {/* Variance */}
            <p>
              For the period <strong>{data.period}</strong>, we expected to
              receive{' '}
              <strong>
                $
                {data.expectedAmount.toLocaleString('en-US', {
                  minimumFractionDigits: 2,
                })}
              </strong>
              {data.commissionSchedule && (
                <>
                  {' '}
                  based on our commission schedule (
                  {data.commissionSchedule.rateType}:{' '}
                  {data.commissionSchedule.rateType === 'PERCENTAGE'
                    ? `${data.commissionSchedule.rateValue}%`
                    : `$${data.commissionSchedule.rateValue}`}
                  )
                </>
              )}
              , but received{' '}
              <strong>
                $
                {data.actualAmount.toLocaleString('en-US', {
                  minimumFractionDigits: 2,
                })}
              </strong>
              .
            </p>

            <div className="bg-red-50 border border-red-200 rounded-lg px-4 py-3">
              <p className="font-semibold text-red-700">
                Outstanding variance: $
                {data.variance.toLocaleString('en-US', {
                  minimumFractionDigits: 2,
                })}
              </p>
            </div>

            {/* Transaction History */}
            {data.transactionHistory.length > 0 && (
              <div>
                <p className="font-semibold mb-2">
                  Payment History for This Policy:
                </p>
                <div className="border border-slate-200 rounded-lg overflow-hidden">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="bg-slate-50 border-b border-slate-200">
                        <th className="px-4 py-2 text-left font-semibold text-slate-600">
                          Period
                        </th>
                        <th className="px-4 py-2 text-left font-semibold text-slate-600">
                          Amount
                        </th>
                        <th className="px-4 py-2 text-left font-semibold text-slate-600">
                          Type
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.transactionHistory.map((tx, i) => (
                        <tr
                          key={i}
                          className="border-b border-slate-100 last:border-0"
                        >
                          <td className="px-4 py-2">{tx.period}</td>
                          <td className="px-4 py-2">
                            $
                            {tx.amount.toLocaleString('en-US', {
                              minimumFractionDigits: 2,
                            })}
                          </td>
                          <td className="px-4 py-2">
                            {tx.paymentType.replace(/_/g, ' ')}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* Closing */}
            <p>
              Please remit the outstanding balance or contact us to discuss.
            </p>

            <div className="pt-4">
              <p>Sincerely,</p>
              <p className="font-semibold">{data.agencyName}</p>
              {data.carrierContactEmail && (
                <p className="text-slate-500 text-xs mt-4">
                  Carrier contact: {data.carrierContactName}{' '}
                  ({data.carrierContactEmail})
                </p>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
