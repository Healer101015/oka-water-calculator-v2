/** Advanced/analyst mode: all input panels beside the full results dashboard. */
import { CommunityPanel } from '../panels/CommunityPanel';
import { ClassesPanel } from '../panels/ClassesPanel';
import { FinancialPanel } from '../panels/FinancialPanel';
import { PlanningPanel } from '../panels/PlanningPanel';
import { CurrentRatesPanel, WhatIfRatesPanel } from '../panels/RatesPanel';
import { ResultsTabs } from '../results/ResultsTabs';

export function AdvancedPage() {
  return (
    <div className="row g-3">
      <div className="col-xl-4" style={{ maxHeight: 'calc(100vh - 7rem)', overflowY: 'auto' }}>
        <CommunityPanel />
        <ClassesPanel />
        <FinancialPanel />
        <PlanningPanel />
        <CurrentRatesPanel />
        <WhatIfRatesPanel />
      </div>
      <div className="col-xl-8">
        <ResultsTabs />
      </div>
    </div>
  );
}
