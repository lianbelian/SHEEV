import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Wrench } from 'lucide-react';

interface ModulePlaceholderPageProps {
  title: string;
  stage: string;
  description: string;
}

export const ModulePlaceholderPage: React.FC<ModulePlaceholderPageProps> = ({
  title,
  stage,
  description,
}) => {
  return (
    <div className="bg-white rounded-3xl border border-slate-200/80 p-8 sm:p-10 text-center max-w-2xl mx-auto mt-4 shadow-xs">
      <div className="w-14 h-14 rounded-2xl bg-[#10B981]/12 text-[#065F46] flex items-center justify-center mx-auto mb-4">
        <Wrench className="w-7 h-7" />
      </div>
      <span className="inline-block px-3 py-1 rounded-full bg-emerald-50 text-[#065F46] text-xs font-semibold mb-3">
        Dijadwalkan pada {stage}
      </span>
      <h1 className="text-2xl font-bold text-[#111827]">{title}</h1>
      <p className="text-sm text-[#64748B] mt-2 leading-relaxed">{description}</p>
      <div className="mt-6">
        <Link
          to="/dashboard"
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#10B981] hover:bg-[#059669] text-white text-sm font-semibold transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Kembali ke Dashboard</span>
        </Link>
      </div>
    </div>
  );
};
